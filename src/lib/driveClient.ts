import type { LibrarySnapshot, Track } from '../types';
import { generateSleeveGradient } from './format';

interface RawDriveTrackPayload {
  id: string;
  fileName: string;
  title: string;
  artist: string;
  album: string;
  trackNumber?: number;
  format: string;
  sizeBytes?: number;
  year?: number;
  genre?: string;
  bitrate?: number;
  sampleRate?: number;
  lossless?: boolean;
  duration?: number;
  lyrics?: string;
  metaLoaded?: boolean;
  modifiedTime?: string;
  mimeType: string;
  streamUrl: string;
  artUrl?: string;
  metaUrl: string;
  lrcUrl?: string;
  downloadUrl: string;
  folderId?: string;
  folderPath?: string;
}

interface LibraryApiResponse {
  sourceId: string;
  sourceKind: 'folder' | 'file';
  folderName: string;
  tracks: RawDriveTrackPayload[];
  subfoldersScanned: number;
  fetchedAt: number;
  warnings: string[];
}

export interface DriveMetaResponse {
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

function mapTracks(rawTracks: RawDriveTrackPayload[], folderName: string): Track[] {
  return rawTracks.map((t, i) => ({
    id: `drive:${t.id}`,
    title: t.title,
    artist: t.artist,
    album: t.album || folderName,
    trackNumber: t.trackNumber,
    duration: t.duration || 0,
    format: t.format,
    sizeBytes: t.sizeBytes,
    bitrate: t.bitrate,
    sampleRate: t.sampleRate,
    lossless: t.lossless,
    year: t.year,
    genre: t.genre,
    lyrics: t.lyrics,
    folderPath: t.folderPath || folderName,
    fileName: t.fileName,
    streamUrl: t.streamUrl,
    artUrl: t.artUrl,
    artGradient: generateSleeveGradient(`${t.album}-${t.artist}-${t.title}`),
    metaUrl: t.metaUrl,
    lrcUrl: t.lrcUrl,
    downloadUrl: t.downloadUrl,
    addedAt: Date.now() - i,
    metaLoaded: Boolean(t.metaLoaded),
  }));
}

export async function fetchPermanentLibrary(): Promise<LibrarySnapshot> {
  const res = await fetch('/api/library');
  const data = (await res.json().catch(() => ({}))) as Partial<LibraryApiResponse> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `Could not load library (HTTP ${res.status}).`);
  }
  const folderName = data.folderName || 'Music';
  return {
    folderName,
    tracks: mapTracks(data.tracks || [], folderName),
    lastSyncedAt: data.fetchedAt || Date.now(),
  };
}

export async function refreshPermanentLibrary(): Promise<LibrarySnapshot> {
  const res = await fetch('/api/library/refresh', { method: 'POST' });
  const data = (await res.json().catch(() => ({}))) as Partial<LibraryApiResponse> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `Could not refresh library (HTTP ${res.status}).`);
  }
  const folderName = data.folderName || 'Music';
  return {
    folderName,
    tracks: mapTracks(data.tracks || [], folderName),
    lastSyncedAt: data.fetchedAt || Date.now(),
  };
}

export async function fetchDriveTrackMeta(track: Track): Promise<DriveMetaResponse | null> {
  if (!track.metaUrl) return null;
  try {
    const res = await fetch(track.metaUrl);
    if (!res.ok) return null;
    return (await res.json()) as DriveMetaResponse;
  } catch {
    return null;
  }
}

export interface LyricsApiResponse {
  id: string;
  synced: boolean;
  lyrics: string;
  source: 'lrc-file' | 'embedded' | 'lrclib' | 'lyrics.ovh' | 'none';
  matchedTitle?: string;
  matchedArtist?: string;
}

export async function fetchTrackLyrics(
  track: Track,
  duration?: number
): Promise<LyricsApiResponse | null> {
  const rawId = track.id.replace(/^drive:/, '');
  if (!rawId) return null;
  try {
    const params = new URLSearchParams();
    if (track.title) params.set('title', track.title);
    if (track.artist) params.set('artist', track.artist);
    if (track.album) params.set('album', track.album);
    const dur = duration && duration > 10 ? duration : track.duration;
    if (dur && dur > 10) params.set('duration', String(Math.round(dur)));
    const res = await fetch(`/api/drive/lyrics/${encodeURIComponent(rawId)}?${params.toString()}`);
    if (!res.ok) return null;
    return (await res.json()) as LyricsApiResponse;
  } catch {
    return null;
  }
}

export async function fetchDriveLyrics(lrcUrl: string): Promise<string | null> {
  try {
    const res = await fetch(lrcUrl);
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}
