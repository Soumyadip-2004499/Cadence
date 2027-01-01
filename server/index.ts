import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import compression from 'compression';
import {
  LIBRARY_CACHE_TTL_MS,
  PERMANENT_DRIVE_ID,
  PERMANENT_DRIVE_URL,
} from './config.js';
import {
  DriveError,
  type DriveResolveResult,
  type RawDriveTrack,
  isValidDriveId,
  proxyDriveImage,
  proxyDriveText,
  resolveDriveLink,
  streamDriveAudio,
} from './drive.js';
import { getCachedMetadata, getTrackMetadata } from './metadata.js';
import { getTrackLyrics } from './lyrics.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: '256kb' }));

// Apply compression only to JSON/HTML/text — never buffer audio streams
app.use(
  compression({
    filter: (req, res) => {
      if (req.path.startsWith('/api/drive/stream/')) return false;
      return compression.filter(req, res);
    },
  })
);

const SERVER_API_KEY = process.env.GOOGLE_DRIVE_API_KEY?.trim() || undefined;

let libraryCache: DriveResolveResult | null = null;
let allowedFileIds = new Set<string>();
let inflightLoad: Promise<DriveResolveResult> | null = null;
let warmingMetadata = false;

function extractIdFromPath(urlPath: string | undefined): string | null {
  if (!urlPath) return null;
  const match = urlPath.match(/\/([a-zA-Z0-9_-]{10,80})(?:\?|$)/);
  return match ? match[1] : null;
}

type EnrichedTrack = RawDriveTrack & {
  year?: number;
  genre?: string;
  bitrate?: number;
  sampleRate?: number;
  lossless?: boolean;
  duration?: number;
  lyrics?: string;
  metaLoaded?: boolean;
};

function mergeCachedMetadata(result: DriveResolveResult): DriveResolveResult & { tracks: EnrichedTrack[] } {
  const enriched: EnrichedTrack[] = result.tracks.map((t) => {
    const cached = getCachedMetadata(t.id);
    if (cached === undefined) return t;
    if (cached === null) return { ...t, metaLoaded: true };
    const m = cached.meta;
    return {
      ...t,
      title: m.title || t.title,
      artist: m.artist || t.artist,
      album: m.album || t.album,
      year: m.year,
      genre: m.genre,
      trackNumber: m.trackNumber ?? t.trackNumber,
      duration: m.duration,
      bitrate: m.bitrate,
      sampleRate: m.sampleRate,
      lossless: m.lossless,
      lyrics: m.lyrics,
      artUrl: m.hasArt ? `/api/drive/art/${t.id}` : t.artUrl,
      metaLoaded: true,
    };
  });
  return { ...result, tracks: enriched };
}

function warmLibraryMetadata(tracks: RawDriveTrack[]) {
  if (warmingMetadata) return;
  warmingMetadata = true;
  void (async () => {
    try {
      // Process 2 at a time so we never overwhelm Drive connections
      for (let i = 0; i < tracks.length; i += 2) {
        const batch = tracks.slice(i, i + 2);
        await Promise.all(
          batch.map((t) =>
            getCachedMetadata(t.id) === undefined
              ? getTrackMetadata(t.id, t.fileName, SERVER_API_KEY)
              : Promise.resolve(null)
          )
        );
      }
      console.log(`Metadata warm-up complete for ${tracks.length} tracks.`);
    } finally {
      warmingMetadata = false;
    }
  })();
}

async function loadPermanentLibrary(force = false): Promise<DriveResolveResult> {
  if (
    !force &&
    libraryCache &&
    Date.now() - libraryCache.fetchedAt < LIBRARY_CACHE_TTL_MS
  ) {
    return mergeCachedMetadata(libraryCache);
  }

  if (inflightLoad) return inflightLoad;

  inflightLoad = resolveDriveLink(PERMANENT_DRIVE_URL, SERVER_API_KEY)
    .then((result) => {
      libraryCache = result;
      const nextAllowed = new Set<string>();
      for (const t of result.tracks) {
        nextAllowed.add(t.id);
        const imgId = extractIdFromPath(t.artUrl);
        if (imgId) nextAllowed.add(imgId);
        const lrcId = extractIdFromPath(t.lrcUrl);
        if (lrcId) nextAllowed.add(lrcId);
      }
      allowedFileIds = nextAllowed;
      warmLibraryMetadata(result.tracks);
      return mergeCachedMetadata(result);
    })
    .finally(() => {
      inflightLoad = null;
    });

  return inflightLoad;
}

async function ensureAllowedId(id: string): Promise<boolean> {
  if (!isValidDriveId(id)) return false;
  if (allowedFileIds.has(id)) return true;
  try {
    await loadPermanentLibrary(false);
    return allowedFileIds.has(id);
  } catch {
    return false;
  }
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'cadence-api',
    lockedFolderId: PERMANENT_DRIVE_ID,
    cachedTracks: libraryCache?.tracks.length ?? 0,
    timestamp: Date.now(),
  });
});

// Permanent locked music library (read-only; custom links are rejected)
app.get('/api/library', async (_req, res) => {
  try {
    const result = await loadPermanentLibrary(false);
    res.json(result);
  } catch (err) {
    if (err instanceof DriveError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    const msg = err instanceof Error ? err.message : 'Unable to load music library.';
    res.status(502).json({ error: msg, code: 'LIBRARY_LOAD_FAILED' });
  }
});

app.post('/api/library/refresh', async (_req, res) => {
  try {
    const result = await loadPermanentLibrary(true);
    res.json(result);
  } catch (err) {
    if (err instanceof DriveError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    const msg = err instanceof Error ? err.message : 'Unable to refresh music library.';
    res.status(502).json({ error: msg, code: 'LIBRARY_REFRESH_FAILED' });
  }
});

// Explicitly block arbitrary Drive URL resolution
app.all('/api/drive/resolve', (_req, res) => {
  res.status(403).json({
    error: 'This player is locked to the configured music library. Custom Google Drive links are disabled.',
    code: 'CUSTOM_LINKS_DISABLED',
  });
});

app.get('/api/drive/stream/:id', async (req, res) => {
  const id = req.params.id;
  if (!(await ensureAllowedId(id))) {
    res.status(403).json({ error: 'Track is not part of the configured music library.' });
    return;
  }
  const fileNameHint = typeof req.query.name === 'string' ? req.query.name : undefined;
  await streamDriveAudio(id, req, res, fileNameHint, SERVER_API_KEY);
});

app.get('/api/drive/meta/:id', async (req, res) => {
  const id = req.params.id;
  if (!(await ensureAllowedId(id))) {
    res.status(403).json({ error: 'Track is not part of the configured music library.' });
    return;
  }
  const fileNameHint = typeof req.query.name === 'string' ? req.query.name : undefined;
  const entry = await getTrackMetadata(id, fileNameHint, SERVER_API_KEY);
  if (!entry) {
    res.status(200).json({ id, hasArt: false });
    return;
  }
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.json(entry.meta);
});

app.get('/api/drive/art/:id', async (req, res) => {
  const id = req.params.id;
  if (!(await ensureAllowedId(id))) {
    res.status(403).end();
    return;
  }
  const entry = await getTrackMetadata(id, undefined, SERVER_API_KEY);
  if (!entry?.art) {
    res.status(404).end();
    return;
  }
  res.setHeader('Content-Type', entry.art.mime);
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.send(entry.art.data);
});

app.get('/api/drive/image/:id', async (req, res) => {
  const id = req.params.id;
  if (!(await ensureAllowedId(id))) {
    res.status(403).end();
    return;
  }
  await proxyDriveImage(id, res, SERVER_API_KEY);
});

app.get('/api/drive/text/:id', async (req, res) => {
  const id = req.params.id;
  if (!(await ensureAllowedId(id))) {
    res.status(403).end();
    return;
  }
  await proxyDriveText(id, res, SERVER_API_KEY);
});

app.get('/api/drive/lyrics/:id', async (req, res) => {
  const id = req.params.id;
  if (!(await ensureAllowedId(id))) {
    res.status(403).json({ error: 'Track is not part of the configured music library.' });
    return;
  }
  const cachedTrack = libraryCache?.tracks.find((t) => t.id === id);
  const lrcFileId = cachedTrack?.lrcUrl ? extractIdFromPath(cachedTrack.lrcUrl) || undefined : undefined;
  const durationParam = req.query.duration ? Number(req.query.duration) : undefined;

  const result = await getTrackLyrics({
    fileId: id,
    title: (typeof req.query.title === 'string' && req.query.title) || cachedTrack?.title,
    artist: (typeof req.query.artist === 'string' && req.query.artist) || cachedTrack?.artist,
    album: (typeof req.query.album === 'string' && req.query.album) || cachedTrack?.album,
    fileName: cachedTrack?.fileName,
    duration: durationParam && Number.isFinite(durationParam) ? durationParam : undefined,
    lrcFileId,
    apiKey: SERVER_API_KEY,
  });

  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.json(result);
});

// Serve built frontend in production (single-port deployment)
// Keep index.html uncached so rebuilds always ship immediately; cache hashed assets long-term.
const distDir = path.resolve(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(
    '/assets',
    express.static(path.join(distDir, 'assets'), { maxAge: '365d', immutable: true })
  );
  app.use(
    express.static(distDir, {
      index: false,
      maxAge: '1h',
    })
  );
  app.get('/{*splat}', (req, res) => {
    if (req.path.startsWith('/api/')) {
      res.status(404).json({ error: 'API route not found.' });
      return;
    }
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile('index.html', { root: distDir });
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Cadence API listening on http://localhost:${PORT} (locked to ${PERMANENT_DRIVE_ID})`);
  // Warm library cache + metadata immediately on startup
  loadPermanentLibrary(false).catch((err) => {
    console.warn('Initial library warm-up failed:', err instanceof Error ? err.message : err);
  });
});
