import { parseBuffer } from 'music-metadata';
import { fetchDriveBinary, getExtension, isValidDriveId } from './drive.js';

export interface ExtractedMeta {
  id: string;
  title?: string;
  artist?: string;
  album?: string;
  year?: number;
  genre?: string;
  trackNumber?: number;
  duration?: number;
  bitrate?: number;
  sampleRate?: number;
  lossless?: boolean;
  codec?: string;
  lyrics?: string;
  hasArt: boolean;
}

export interface CacheEntry {
  meta: ExtractedMeta;
  art?: { data: Buffer; mime: string };
  cachedAt: number;
}

const MAX_CACHE_ITEMS = 200;
const TTL_MS = 1000 * 60 * 60 * 4; // 4 hours
const NEGATIVE_TTL_MS = 1000 * 60 * 10; // 10 min for failed fetches
const MAX_HEADER_BYTES = 1024 * 1024 * 2; // 2 MB header window for ID3/APIC/covr

const cache = new Map<string, CacheEntry | null>();
const cacheTime = new Map<string, number>();
const inflight = new Map<string, Promise<CacheEntry | null>>();

function pruneCache() {
  if (cache.size <= MAX_CACHE_ITEMS) return;
  const oldestKey = cache.keys().next().value;
  if (oldestKey) {
    cache.delete(oldestKey);
    cacheTime.delete(oldestKey);
  }
}

const MIME_MAP: Record<string, string> = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  flac: 'audio/flac',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  opus: 'audio/opus',
  webm: 'audio/webm',
};

export function getCachedMetadata(fileId: string): CacheEntry | null | undefined {
  if (!cache.has(fileId)) return undefined;
  const ts = cacheTime.get(fileId) || 0;
  const val = cache.get(fileId) ?? null;
  const maxAge = val === null ? NEGATIVE_TTL_MS : TTL_MS;
  if (Date.now() - ts > maxAge) {
    cache.delete(fileId);
    cacheTime.delete(fileId);
    return undefined;
  }
  return val;
}

async function fetchAndParse(
  fileId: string,
  fileNameHint?: string,
  apiKey?: string
): Promise<CacheEntry | null> {
  const res = await fetchDriveBinary(fileId, {
    range: `bytes=0-${MAX_HEADER_BYTES - 1}`,
    apiKey,
    signal: AbortSignal.timeout(30000),
  });

  if (!res.ok && res.status !== 206) {
    return null;
  }

  const isPartial = res.status === 206;
  const arrBuf = await res.arrayBuffer();
  const buf = Buffer.from(arrBuf);
  if (buf.length < 32) return null;

  const ext = fileNameHint ? getExtension(fileNameHint) : '';
  const mimeType =
    MIME_MAP[ext] ||
    (res.headers.get('content-type')?.startsWith('audio/')
      ? res.headers.get('content-type')!
      : 'audio/mpeg');

  const parsed = await parseBuffer(
    buf,
    { mimeType },
    { duration: !isPartial, skipPostHeaders: true }
  );

  const common = parsed.common;
  const format = parsed.format;

  // Never trust duration computed from a truncated 206 chunk; HTMLAudioElement supplies exact duration
  const reliableDuration =
    !isPartial && format.duration && Number.isFinite(format.duration)
      ? format.duration
      : undefined;

  let art: { data: Buffer; mime: string } | undefined;
  if (common.picture && common.picture.length > 0) {
    const pic = common.picture[0];
    if (pic.data && pic.data.length > 0 && pic.data.length < 6 * 1024 * 1024) {
      art = {
        data: Buffer.from(pic.data),
        mime: pic.format || 'image/jpeg',
      };
    }
  }

  let lyricsText: string | undefined;
  if (common.lyrics && common.lyrics.length > 0) {
    const first = common.lyrics[0];
    if (typeof first === 'string') {
      lyricsText = first;
    } else if (first && typeof first === 'object' && 'text' in first) {
      const lObj = first as { text?: string };
      lyricsText = lObj.text;
    }
  }

  return {
    meta: {
      id: fileId,
      title: common.title?.trim() || undefined,
      artist: common.artist?.trim() || common.albumartist?.trim() || undefined,
      album: common.album?.trim() || undefined,
      year: common.year || undefined,
      genre: common.genre?.[0] || undefined,
      trackNumber: common.track?.no || undefined,
      duration: reliableDuration,
      bitrate: format.bitrate ? Math.round(format.bitrate / 1000) : undefined,
      sampleRate: format.sampleRate || undefined,
      lossless: Boolean(format.lossless),
      codec: format.codec || undefined,
      lyrics: lyricsText,
      hasArt: Boolean(art),
    },
    art,
    cachedAt: Date.now(),
  };
}

export async function getTrackMetadata(
  fileId: string,
  fileNameHint?: string,
  apiKey?: string
): Promise<CacheEntry | null> {
  if (!isValidDriveId(fileId)) return null;

  const cached = getCachedMetadata(fileId);
  if (cached !== undefined) return cached;

  const pending = inflight.get(fileId);
  if (pending) return pending;

  const promise = (async () => {
    let result: CacheEntry | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        result = await fetchAndParse(fileId, fileNameHint, apiKey);
        break;
      } catch (err) {
        if (attempt === 1) {
          console.warn(`Metadata fetch failed for ${fileId}:`, err instanceof Error ? err.message : err);
        }
      }
    }
    cache.set(fileId, result);
    cacheTime.set(fileId, Date.now());
    pruneCache();
    return result;
  })().finally(() => {
    inflight.delete(fileId);
  });

  inflight.set(fileId, promise);
  return promise;
}
