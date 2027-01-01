import { getTrackMetadata } from './metadata.js';
import { fetchDriveBinary, stripExtension } from './drive.js';

export interface LyricsResult {
  id: string;
  synced: boolean;
  lyrics: string;
  source: 'lrc-file' | 'embedded' | 'lrclib' | 'lyrics.ovh' | 'none';
  matchedTitle?: string;
  matchedArtist?: string;
}

interface LrcLibItem {
  id?: number;
  trackName?: string;
  artistName?: string;
  albumName?: string;
  duration?: number;
  instrumental?: boolean;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
}

const POSITIVE_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours
const NEGATIVE_TTL_MS = 1000 * 60 * 15; // 15 minutes
const USER_AGENT = 'CadenceDesktopPlayer/1.0 (https://github.com/cadence-player)';

const cache = new Map<string, { data: LyricsResult; cachedAt: number }>();
const inflight = new Map<string, Promise<LyricsResult>>();

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/\b(feat|ft|featuring|with)\b.*$/i, '')
    .replace(/[([]\s*(official|music|video|audio|lyric|visualizer|hd|hq|remaster|live|slowed|reverb|clean|explicit).*?[)\]]/gi, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function cleanQueryPart(s: string): string {
  return s
    .replace(/_/g, ' ')
    .replace(/[([]\s*(feat|ft|featuring)\b[^)\]]*[)\]]/gi, '')
    .replace(/[([]\s*(official|music|video|audio|lyric|visualizer|hd|hq|320\s*kbps|flac|wav|mp3).*?[)\]]/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(s: string): Set<string> {
  return new Set(
    normalizeText(s)
      .split(' ')
      .filter((tok) => tok.length > 1)
  );
}

function overlapRatio(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let hits = 0;
  for (const t of a) if (b.has(t)) hits++;
  return hits / Math.max(a.size, b.size);
}

function scoreCandidate(
  item: LrcLibItem,
  targetTitle: string,
  targetArtist: string,
  rawQuery: string,
  targetDuration?: number
): number {
  if (item.instrumental || (!item.syncedLyrics && !item.plainLyrics)) return -1;

  const itemTitle = item.trackName || '';
  const itemArtist = item.artistName || '';
  const combinedItem = tokenize(`${itemArtist} ${itemTitle}`);
  const combinedQuery = tokenize(rawQuery);
  const combinedOverlap = overlapRatio(combinedItem, combinedQuery);

  let score = combinedOverlap * 60;

  if (targetTitle) {
    const titleScore = overlapRatio(tokenize(itemTitle), tokenize(targetTitle));
    score += titleScore * 35;
    if (normalizeText(itemTitle) === normalizeText(targetTitle)) score += 18;
  }

  if (targetArtist && targetArtist.toLowerCase() !== 'unknown artist') {
    const artistScore = overlapRatio(tokenize(itemArtist), tokenize(targetArtist));
    score += artistScore * 30;
    if (normalizeText(itemArtist) === normalizeText(targetArtist)) score += 14;
  }

  // Strongly prefer timestamped synced lyrics
  if (item.syncedLyrics && item.syncedLyrics.trim().length > 20) {
    score += 22;
  }

  // Duration closeness bonus (prevents picking covers/remixes/short clips)
  if (targetDuration && targetDuration > 20 && item.duration && item.duration > 20) {
    const diff = Math.abs(item.duration - targetDuration);
    if (diff <= 3) score += 28;
    else if (diff <= 8) score += 18;
    else if (diff <= 15) score += 6;
    else if (diff > 45) score -= 24;
  }

  return score;
}

async function fetchLrcLibExact(
  artist: string,
  title: string,
  album?: string,
  duration?: number
): Promise<LrcLibItem | null> {
  try {
    const url = new URL('https://lrclib.net/api/get');
    url.searchParams.set('artist_name', artist);
    url.searchParams.set('track_name', title);
    if (album && album.toLowerCase() !== 'music') url.searchParams.set('album_name', album);
    if (duration && duration > 10) url.searchParams.set('duration', String(Math.round(duration)));

    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const item = (await res.json()) as LrcLibItem;
    if (item && (item.syncedLyrics || item.plainLyrics)) return item;
    return null;
  } catch {
    return null;
  }
}

async function searchLrcLib(query: string): Promise<LrcLibItem[]> {
  try {
    const url = new URL('https://lrclib.net/api/search');
    url.searchParams.set('q', query);
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? (data as LrcLibItem[]) : [];
  } catch {
    return [];
  }
}

async function fetchLyricsOvh(artist: string, title: string): Promise<string | null> {
  if (!artist || artist.toLowerCase() === 'unknown artist' || !title) return null;
  try {
    const url = `https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { lyrics?: string };
    if (json.lyrics && json.lyrics.trim().length > 20) {
      return json.lyrics.trim();
    }
    return null;
  } catch {
    return null;
  }
}

function buildSearchQueries(
  title: string,
  artist: string,
  fileName?: string
): string[] {
  const queries: string[] = [];
  const push = (q: string) => {
    const clean = q.replace(/\s+/g, ' ').trim();
    if (clean.length >= 2 && !queries.includes(clean)) queries.push(clean);
  };

  const cleanTitle = cleanQueryPart(title);
  const hasArtist = artist && artist.toLowerCase() !== 'unknown artist';
  const cleanArtist = hasArtist ? cleanQueryPart(artist) : '';

  // 1. Best combo: artist + title
  if (cleanArtist && cleanTitle) {
    push(`${cleanArtist} ${cleanTitle}`);
  }
  // 2. Clean title alone (crucial for unknown-artist slugs or inverted filenames)
  if (cleanTitle) {
    push(cleanTitle);
  }
  // 3. Raw filename stripped of extension & separators
  if (fileName) {
    const rawClean = cleanQueryPart(stripExtension(fileName).replace(/-/g, ' '));
    push(rawClean);
    // Split on spaced dash in case filename was "Title - Artist"
    const parts = stripExtension(fileName).split(/\s+[-–—]\s+/);
    if (parts.length === 2) {
      push(`${cleanQueryPart(parts[1])} ${cleanQueryPart(parts[0])}`);
      push(cleanQueryPart(parts[0]));
      push(cleanQueryPart(parts[1]));
    }
  }

  return queries.slice(0, 4);
}

export interface LyricsLookupParams {
  fileId: string;
  title?: string;
  artist?: string;
  album?: string;
  fileName?: string;
  duration?: number;
  lrcFileId?: string;
  apiKey?: string;
}

export async function getTrackLyrics(params: LyricsLookupParams): Promise<LyricsResult> {
  const { fileId } = params;
  const existing = cache.get(fileId);
  if (existing) {
    const maxAge = existing.data.source === 'none' ? NEGATIVE_TTL_MS : POSITIVE_TTL_MS;
    if (Date.now() - existing.cachedAt < maxAge) {
      return existing.data;
    }
    cache.delete(fileId);
  }

  const running = inflight.get(fileId);
  if (running) return running;

  const task = (async (): Promise<LyricsResult> => {
    // 1. Sidecar .lrc file right next to the audio inside Google Drive
    if (params.lrcFileId) {
      try {
        const res = await fetchDriveBinary(params.lrcFileId, {
          apiKey: params.apiKey,
          signal: AbortSignal.timeout(8000),
        });
        if (res.ok) {
          const text = await res.text();
          if (text.trim().length > 10) {
            return {
              id: fileId,
              synced: /\[\d{1,2}:\d{2}/.test(text),
              lyrics: text.trim(),
              source: 'lrc-file',
            };
          }
        }
      } catch {
        // continue to embedded/online sources
      }
    }

    // 2. Embedded lyrics from cached/parsed ID3/MP4 tags
    const metaEntry = await getTrackMetadata(fileId, params.fileName, params.apiKey);
    const meta = metaEntry?.meta;
    if (meta?.lyrics && meta.lyrics.trim().length > 15) {
      return {
        id: fileId,
        synced: /\[\d{1,2}:\d{2}/.test(meta.lyrics),
        lyrics: meta.lyrics.trim(),
        source: 'embedded',
        matchedTitle: meta.title,
        matchedArtist: meta.artist,
      };
    }

    const title = (meta?.title || params.title || '').trim();
    const artist = (meta?.artist || params.artist || '').trim();
    const album = (meta?.album || params.album || '').trim();
    const duration =
      params.duration && params.duration > 10 ? params.duration : meta?.duration;
    const hasArtist = Boolean(artist && artist.toLowerCase() !== 'unknown artist');

    // 3. LRCLIB exact match (when we know both artist and title)
    if (hasArtist && title) {
      const exact = await fetchLrcLibExact(
        cleanQueryPart(artist),
        cleanQueryPart(title),
        album,
        duration
      );
      if (exact && (exact.syncedLyrics || exact.plainLyrics)) {
        const synced = Boolean(exact.syncedLyrics && exact.syncedLyrics.trim().length > 20);
        return {
          id: fileId,
          synced,
          lyrics: (synced ? exact.syncedLyrics! : exact.plainLyrics!).trim(),
          source: 'lrclib',
          matchedTitle: exact.trackName,
          matchedArtist: exact.artistName,
        };
      }
    }

    // 4. LRCLIB smart fuzzy search (handles slugs, inverted Title-Artist, missing artist)
    const queries = buildSearchQueries(title, artist, params.fileName);
    const rawCombined = cleanQueryPart(
      hasArtist
        ? `${artist} ${title}`
        : params.fileName
          ? stripExtension(params.fileName).replace(/-/g, ' ')
          : title
    );

    const seenItems = new Map<string, LrcLibItem>();
    for (const q of queries) {
      const items = await searchLrcLib(q);
      for (const item of items) {
        const key = item.id ? String(item.id) : `${item.artistName}|${item.trackName}|${item.duration}`;
        if (!seenItems.has(key)) seenItems.set(key, item);
      }
      // Early exit if we already found a rock-solid synced match
      let bestNow = -1;
      for (const item of seenItems.values()) {
        const sc = scoreCandidate(item, cleanQueryPart(title), hasArtist ? cleanQueryPart(artist) : '', rawCombined, duration);
        if (sc > bestNow) bestNow = sc;
      }
      if (bestNow >= 95) break;
    }

    let bestItem: LrcLibItem | null = null;
    let bestScore = -1;
    for (const item of seenItems.values()) {
      const sc = scoreCandidate(item, cleanQueryPart(title), hasArtist ? cleanQueryPart(artist) : '', rawCombined, duration);
      if (sc > bestScore) {
        bestScore = sc;
        bestItem = item;
      }
    }

    // Threshold avoids returning completely wrong songs
    if (bestItem && bestScore >= 36) {
      const synced = Boolean(bestItem.syncedLyrics && bestItem.syncedLyrics.trim().length > 20);
      return {
        id: fileId,
        synced,
        lyrics: (synced ? bestItem.syncedLyrics! : bestItem.plainLyrics!).trim(),
        source: 'lrclib',
        matchedTitle: bestItem.trackName,
        matchedArtist: bestItem.artistName,
      };
    }

    // 5. lyrics.ovh plain-lyrics fallback
    if (hasArtist && title) {
      const ovh = await fetchLyricsOvh(cleanQueryPart(artist), cleanQueryPart(title));
      if (ovh) {
        return {
          id: fileId,
          synced: false,
          lyrics: ovh,
          source: 'lyrics.ovh',
          matchedTitle: title,
          matchedArtist: artist,
        };
      }
    }

    return {
      id: fileId,
      synced: false,
      lyrics: '',
      source: 'none',
    };
  })()
    .then((result) => {
      cache.set(fileId, { data: result, cachedAt: Date.now() });
      return result;
    })
    .finally(() => {
      inflight.delete(fileId);
    });

  inflight.set(fileId, task);
  return task;
}
