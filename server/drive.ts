import { Readable } from 'node:stream';
import type { Request, Response } from 'express';

export const DRIVE_ID_RE = /^[a-zA-Z0-9_-]{10,80}$/;

const AUDIO_EXTENSIONS = new Set([
  'mp3',
  'm4a',
  'aac',
  'flac',
  'wav',
  'ogg',
  'opus',
  'webm',
  'aiff',
  'aif',
  'alac',
]);

const COVER_NAMES = new Set([
  'cover',
  'folder',
  'album',
  'front',
  'artwork',
  'art',
  'poster',
]);

const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp']);

const MIME_BY_EXT: Record<string, string> = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  aac: 'audio/aac',
  flac: 'audio/flac',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  opus: 'audio/opus',
  webm: 'audio/webm',
  aiff: 'audio/aiff',
  aif: 'audio/aiff',
  alac: 'audio/mp4',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  lrc: 'text/plain; charset=utf-8',
};

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export interface ParsedDriveLink {
  id: string;
  kind: 'folder' | 'file' | 'unknown';
}

export interface RawDriveTrack {
  id: string;
  fileName: string;
  title: string;
  artist: string;
  album: string;
  trackNumber?: number;
  format: string;
  sizeBytes?: number;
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

export interface DriveResolveResult {
  sourceId: string;
  sourceKind: 'folder' | 'file';
  folderName: string;
  tracks: RawDriveTrack[];
  subfoldersScanned: number;
  fetchedAt: number;
  usedApiKey: boolean;
  warnings: string[];
}

export class DriveError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 400, code = 'DRIVE_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function isValidDriveId(id: string): boolean {
  return DRIVE_ID_RE.test(id);
}

export function getExtension(filename: string): string {
  const clean = filename.split('?')[0].split('#')[0];
  const dot = clean.lastIndexOf('.');
  if (dot < 0 || dot === clean.length - 1) return '';
  return clean.slice(dot + 1).toLowerCase();
}

export function stripExtension(filename: string): string {
  const dot = filename.lastIndexOf('.');
  return dot > 0 ? filename.slice(0, dot) : filename;
}

export function isAudioFile(filename: string, mimeType?: string): boolean {
  const ext = getExtension(filename);
  if (AUDIO_EXTENSIONS.has(ext)) return true;
  if (mimeType && mimeType.startsWith('audio/')) return true;
  return false;
}

export function isImageFile(filename: string, mimeType?: string): boolean {
  const ext = getExtension(filename);
  if (IMAGE_EXTENSIONS.has(ext)) return true;
  if (mimeType && mimeType.startsWith('image/')) return true;
  return false;
}

export function isLrcFile(filename: string): boolean {
  return getExtension(filename) === 'lrc';
}

export function normalizeBaseName(name: string): string {
  return stripExtension(name)
    .toLowerCase()
    .replace(/^\d+[\s._-]+/, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function parseTrackFilename(filename: string, fallbackAlbum: string) {
  let base = stripExtension(filename).replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  let trackNumber: number | undefined;

  // Strip leading track numbers like "01 - ", "01. ", "1 "
  const numMatch = base.match(/^(\d{1,3})\s*(?:[.\-–—)]|\s)\s*(.+)$/);
  if (numMatch && parseInt(numMatch[1], 10) > 0 && parseInt(numMatch[1], 10) < 200) {
    trackNumber = parseInt(numMatch[1], 10);
    base = numMatch[2].trim();
  }

  // Strip common bitrate/source noise in brackets like [320kbps], (Official Audio), (FLAC)
  let cleaned = base
    .replace(/\s*[([]\s*(official\s*(music\s*)?(video|audio|lyric\s*video|visualizer)|hd|hq|4k|320\s*kbps|256\s*kbps|flac|wav|mp3|lossless|remastered\s*\d*|lyrics?)\s*[)\]]/gi, '')
    .trim();

  let artist = 'Unknown Artist';
  let title = cleaned || base;

  const sepMatch = (cleaned || base).split(/\s+[-–—]\s+/);
  if (sepMatch.length >= 2) {
    artist = sepMatch[0].trim();
    title = sepMatch.slice(1).join(' – ').trim();
  } else if (!title.includes(' ') && (title.match(/-/g) || []).length >= 2) {
    // Clean hyphenated slugs like "Charlie-puth-we-dont-talk-anymore"
    title = title
      .replace(/-+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
  }

  // Convert ALL-CAPS single-title filenames like "JUST A BOY" to readable title case
  if (title.length > 4 && title === title.toUpperCase() && /[A-Z]/.test(title)) {
    title = title.toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase());
  }

  return {
    title: title || stripExtension(filename),
    artist,
    album: fallbackAlbum || 'Music',
    trackNumber,
  };
}

export function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(parseInt(num, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

export function parseDriveUrl(rawInput: string): ParsedDriveLink {
  const input = rawInput.trim();
  if (!input) {
    throw new DriveError('Please paste a Google Drive folder or file link.', 400, 'EMPTY_URL');
  }

  // Raw ID directly pasted
  if (isValidDriveId(input) && !input.includes('/') && !input.includes('.')) {
    return { id: input, kind: 'unknown' };
  }

  let url: URL;
  try {
    url = new URL(input.startsWith('http') ? input : `https://${input}`);
  } catch {
    throw new DriveError('That does not look like a valid Google Drive URL or ID.', 400, 'INVALID_URL');
  }

  const host = url.hostname.toLowerCase();
  if (!host.includes('google.com')) {
    throw new DriveError('Only Google Drive links (drive.google.com) are supported here.', 400, 'INVALID_HOST');
  }

  const path = url.pathname;

  // Folder URL patterns
  const folderMatch = path.match(/\/folders\/([a-zA-Z0-9_-]{10,80})/);
  if (folderMatch) return { id: folderMatch[1], kind: 'folder' };

  if (path.includes('folderview') && url.searchParams.get('id')) {
    const id = url.searchParams.get('id')!;
    if (isValidDriveId(id)) return { id, kind: 'folder' };
  }

  // File URL patterns
  const fileMatch = path.match(/\/file\/d\/([a-zA-Z0-9_-]{10,80})/);
  if (fileMatch) return { id: fileMatch[1], kind: 'file' };

  const dMatch = path.match(/\/d\/([a-zA-Z0-9_-]{10,80})/);
  if (dMatch) return { id: dMatch[1], kind: 'file' };

  // Query ?id=...
  const idParam = url.searchParams.get('id');
  if (idParam && isValidDriveId(idParam)) {
    return { id: idParam, kind: path.includes('uc') || path.includes('download') ? 'file' : 'unknown' };
  }

  throw new DriveError(
    'Could not find a Google Drive file or folder ID in that link. Copy the sharing URL directly from Google Drive.',
    400,
    'ID_NOT_FOUND'
  );
}

interface RawFolderEntry {
  id: string;
  name: string;
  mimeType?: string;
  sizeBytes?: number;
  modifiedTime?: string;
  isFolder: boolean;
}

async function listFolderViaApi(
  folderId: string,
  apiKey: string
): Promise<{ folderName: string; entries: RawFolderEntry[] }> {
  const metaUrl = new URL(`https://www.googleapis.com/drive/v3/files/${folderId}`);
  metaUrl.searchParams.set('fields', 'id,name,mimeType');
  metaUrl.searchParams.set('supportsAllDrives', 'true');
  metaUrl.searchParams.set('key', apiKey);

  const metaRes = await fetch(metaUrl, { signal: AbortSignal.timeout(12000) });
  if (!metaRes.ok) {
    if (metaRes.status === 404) {
      throw new DriveError('Google Drive folder not found. Check the link and sharing settings.', 404, 'NOT_FOUND');
    }
    if (metaRes.status === 403 || metaRes.status === 401) {
      throw new DriveError(
        'Access denied by Google Drive API. Verify the API key and make sure the folder is shared as "Anyone with the link".',
        403,
        'FORBIDDEN'
      );
    }
    throw new DriveError(`Google Drive API returned HTTP ${metaRes.status}.`, metaRes.status, 'API_ERROR');
  }
  const metaJson = (await metaRes.json()) as { name?: string };
  const folderName = metaJson.name || 'Google Drive Folder';

  const entries: RawFolderEntry[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < 5; page++) {
    const listUrl = new URL('https://www.googleapis.com/drive/v3/files');
    listUrl.searchParams.set('q', `'${folderId}' in parents and trashed = false`);
    listUrl.searchParams.set('pageSize', '200');
    listUrl.searchParams.set('fields', 'nextPageToken,files(id,name,mimeType,size,modifiedTime)');
    listUrl.searchParams.set('includeItemsFromAllDrives', 'true');
    listUrl.searchParams.set('supportsAllDrives', 'true');
    listUrl.searchParams.set('key', apiKey);
    if (pageToken) listUrl.searchParams.set('pageToken', pageToken);

    const res = await fetch(listUrl, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) {
      throw new DriveError(`Failed to list folder via Drive API (HTTP ${res.status}).`, res.status, 'API_LIST_ERROR');
    }
    const data = (await res.json()) as {
      nextPageToken?: string;
      files?: Array<{
        id: string;
        name: string;
        mimeType?: string;
        size?: string;
        modifiedTime?: string;
      }>;
    };

    for (const f of data.files ?? []) {
      entries.push({
        id: f.id,
        name: f.name,
        mimeType: f.mimeType,
        sizeBytes: f.size ? parseInt(f.size, 10) : undefined,
        modifiedTime: f.modifiedTime,
        isFolder: f.mimeType === 'application/vnd.google-apps.folder',
      });
    }

    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }

  return { folderName, entries };
}

async function listFolderViaEmbeddedView(
  folderId: string
): Promise<{ folderName: string; entries: RawFolderEntry[] }> {
  const url = `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}#list`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'text/html,application/xhtml+xml',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(15000),
  });

  if (res.url && res.url.includes('accounts.google.com')) {
    throw new DriveError(
      'This Google Drive folder is private. Open it in Drive → Share → General access → change to "Anyone with the link" (Viewer), then try again.',
      403,
      'PRIVATE_FOLDER'
    );
  }

  if (res.status === 404) {
    throw new DriveError('Google Drive folder not found. Double-check the sharing link.', 404, 'NOT_FOUND');
  }
  if (res.status === 403 || res.status === 401) {
    throw new DriveError(
      'Access denied. Make sure the folder is shared as "Anyone with the link" (Viewer).',
      403,
      'PRIVATE_FOLDER'
    );
  }
  if (!res.ok) {
    throw new DriveError(`Could not read Google Drive folder (HTTP ${res.status}).`, res.status, 'FETCH_FAILED');
  }

  const html = await res.text();

  if (html.includes('accounts.google.com/ServiceLogin') || html.includes('Sign in - Google Accounts')) {
    throw new DriveError(
      'This Google Drive folder requires sign-in. Change its sharing setting to "Anyone with the link" (Viewer) and retry.',
      403,
      'PRIVATE_FOLDER'
    );
  }

  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const folderName = titleMatch
    ? decodeHtmlEntities(titleMatch[1]).replace(/\s*[-–]\s*Google Drive\s*$/i, '').trim() || 'Google Drive Folder'
    : 'Google Drive Folder';

  const entries: RawFolderEntry[] = [];
  const seen = new Set<string>();

  // Parse each flip-entry block
  const entryRegex = /<div class="flip-entry" id="entry-([a-zA-Z0-9_-]{10,80})"[\s\S]*?<a\s+href="([^"]+)"[\s\S]*?<div class="flip-entry-title">([^<]+)<\/div>/gi;
  let match: RegExpExecArray | null;
  while ((match = entryRegex.exec(html)) !== null) {
    const id = match[1];
    const href = decodeHtmlEntities(match[2]);
    const name = decodeHtmlEntities(match[3]).trim();
    if (!seen.has(id) && isValidDriveId(id)) {
      seen.add(id);
      entries.push({
        id,
        name,
        isFolder: href.includes('/folders/') || href.includes('folderview'),
      });
    }
  }

  // Fallback pattern in case Google tweaks wrapper classes
  if (entries.length === 0) {
    const altRegex = /href="(https:\/\/drive\.google\.com\/(?:file\/d\/|drive\/folders\/)([a-zA-Z0-9_-]{10,80})[^"]*)"[^>]*>[\s\S]{0,600}?class="flip-entry-title"[^>]*>([^<]+)</gi;
    while ((match = altRegex.exec(html)) !== null) {
      const href = decodeHtmlEntities(match[1]);
      const id = match[2];
      const name = decodeHtmlEntities(match[3]).trim();
      if (!seen.has(id) && isValidDriveId(id)) {
        seen.add(id);
        entries.push({
          id,
          name,
          isFolder: href.includes('/folders/'),
        });
      }
    }
  }

  return { folderName, entries };
}

function findBestFolderCover(entries: RawFolderEntry[]): RawFolderEntry | undefined {
  const images = entries.filter((e) => !e.isFolder && isImageFile(e.name, e.mimeType));
  if (images.length === 0) return undefined;
  const preferred = images.find((img) => COVER_NAMES.has(stripExtension(img.name).toLowerCase().trim()));
  return preferred || images[0];
}

export async function resolveDriveLink(rawInput: string, apiKey?: string): Promise<DriveResolveResult> {
  const parsed = parseDriveUrl(rawInput);
  const warnings: string[] = [];
  const effectiveKey = apiKey?.trim() || process.env.GOOGLE_DRIVE_API_KEY?.trim() || undefined;

  if (parsed.kind === 'file') {
    const track = await resolveSingleDriveFile(parsed.id, effectiveKey);
    return {
      sourceId: parsed.id,
      sourceKind: 'file',
      folderName: track.album || track.title,
      tracks: [track],
      subfoldersScanned: 0,
      fetchedAt: Date.now(),
      usedApiKey: Boolean(effectiveKey),
      warnings,
    };
  }

  // If kind is 'unknown' (bare ID), try folder first then file
  if (parsed.kind === 'unknown') {
    try {
      const folderRes = await resolveDriveFolder(parsed.id, effectiveKey, warnings);
      if (folderRes.tracks.length > 0 || folderRes.folderName !== 'Google Drive Folder') {
        return folderRes;
      }
    } catch (err) {
      // Fallback to single file check
      if (!(err instanceof DriveError && err.status === 403)) {
        try {
          const track = await resolveSingleDriveFile(parsed.id, effectiveKey);
          return {
            sourceId: parsed.id,
            sourceKind: 'file',
            folderName: track.album || track.title,
            tracks: [track],
            subfoldersScanned: 0,
            fetchedAt: Date.now(),
            usedApiKey: Boolean(effectiveKey),
            warnings,
          };
        } catch {
          throw err;
        }
      }
      throw err;
    }
  }

  return resolveDriveFolder(parsed.id, effectiveKey, warnings);
}

async function resolveDriveFolder(
  rootFolderId: string,
  apiKey: string | undefined,
  warnings: string[]
): Promise<DriveResolveResult> {
  const MAX_DEPTH = 2;
  const MAX_FOLDERS = 16;
  const MAX_TRACKS = 350;

  let rootName = 'Google Drive Folder';
  let subfoldersScanned = 0;
  let usedApiKey = false;
  const allTracks: RawDriveTrack[] = [];
  const visited = new Set<string>();

  async function crawl(folderId: string, pathPrefix: string, depth: number) {
    if (visited.has(folderId) || visited.size >= MAX_FOLDERS || allTracks.length >= MAX_TRACKS) return;
    visited.add(folderId);
    if (depth > 0) subfoldersScanned++;

    let listing: { folderName: string; entries: RawFolderEntry[] };
    if (apiKey) {
      try {
        listing = await listFolderViaApi(folderId, apiKey);
        usedApiKey = true;
      } catch (err) {
        if (depth === 0) {
          warnings.push('Drive API key lookup failed; switched to public folder reader.');
          listing = await listFolderViaEmbeddedView(folderId);
        } else {
          return;
        }
      }
    } else {
      listing = await listFolderViaEmbeddedView(folderId);
    }

    if (depth === 0) {
      rootName = listing.folderName;
    }

    const folderLabel = pathPrefix || listing.folderName || rootName;
    const coverEntry = findBestFolderCover(listing.entries);
    const lrcMap = new Map<string, string>();
    for (const entry of listing.entries) {
      if (!entry.isFolder && isLrcFile(entry.name)) {
        lrcMap.set(normalizeBaseName(entry.name), entry.id);
      }
    }

    for (const entry of listing.entries) {
      if (allTracks.length >= MAX_TRACKS) break;
      if (!entry.isFolder && isAudioFile(entry.name, entry.mimeType)) {
        const ext = getExtension(entry.name) || 'mp3';
        const parsed = parseTrackFilename(entry.name, depth === 0 ? rootName : listing.folderName);
        const normName = normalizeBaseName(entry.name);
        const lrcId = lrcMap.get(normName);

        allTracks.push({
          id: entry.id,
          fileName: entry.name,
          title: parsed.title,
          artist: parsed.artist,
          album: parsed.album,
          trackNumber: parsed.trackNumber,
          format: ext.toUpperCase(),
          sizeBytes: entry.sizeBytes,
          modifiedTime: entry.modifiedTime,
          mimeType: MIME_BY_EXT[ext] || entry.mimeType || 'audio/mpeg',
          streamUrl: `/api/drive/stream/${entry.id}?name=${encodeURIComponent(entry.name)}`,
          artUrl: coverEntry ? `/api/drive/image/${coverEntry.id}` : undefined,
          metaUrl: `/api/drive/meta/${entry.id}?name=${encodeURIComponent(entry.name)}`,
          lrcUrl: lrcId ? `/api/drive/text/${lrcId}` : undefined,
          downloadUrl: `https://drive.usercontent.google.com/download?id=${entry.id}&export=download&confirm=t`,
          folderId,
          folderPath: folderLabel,
        });
      }
    }

    if (depth < MAX_DEPTH) {
      const subfolders = listing.entries.filter((e) => e.isFolder);
      for (const sub of subfolders) {
        if (visited.size >= MAX_FOLDERS || allTracks.length >= MAX_TRACKS) break;
        const subPath = pathPrefix ? `${pathPrefix} / ${sub.name}` : sub.name;
        await crawl(sub.id, subPath, depth + 1);
      }
    }
  }

  await crawl(rootFolderId, '', 0);

  if (allTracks.length === 0) {
    warnings.push(
      'No supported audio files (.mp3, .flac, .m4a, .wav, .ogg, .opus, .aac, .webm) were found in this folder.'
    );
  }

  // Natural sort: album -> trackNumber -> title
  allTracks.sort((a, b) => {
    const albumCmp = a.album.localeCompare(b.album, undefined, { numeric: true });
    if (albumCmp !== 0) return albumCmp;
    if (a.trackNumber != null && b.trackNumber != null && a.trackNumber !== b.trackNumber) {
      return a.trackNumber - b.trackNumber;
    }
    return a.title.localeCompare(b.title, undefined, { numeric: true });
  });

  return {
    sourceId: rootFolderId,
    sourceKind: 'folder',
    folderName: rootName,
    tracks: allTracks,
    subfoldersScanned,
    fetchedAt: Date.now(),
    usedApiKey,
    warnings,
  };
}

async function resolveSingleDriveFile(fileId: string, apiKey?: string): Promise<RawDriveTrack> {
  if (!isValidDriveId(fileId)) {
    throw new DriveError('Invalid Google Drive file ID.', 400, 'INVALID_ID');
  }

  let fileName = `Track-${fileId.slice(0, 6)}.mp3`;
  let mimeType = 'audio/mpeg';
  let sizeBytes: number | undefined;
  let modifiedTime: string | undefined;

  if (apiKey) {
    const metaUrl = new URL(`https://www.googleapis.com/drive/v3/files/${fileId}`);
    metaUrl.searchParams.set('fields', 'id,name,mimeType,size,modifiedTime');
    metaUrl.searchParams.set('supportsAllDrives', 'true');
    metaUrl.searchParams.set('key', apiKey);
    const metaRes = await fetch(metaUrl, { signal: AbortSignal.timeout(10000) });
    if (metaRes.ok) {
      const json = (await metaRes.json()) as {
        name?: string;
        mimeType?: string;
        size?: string;
        modifiedTime?: string;
      };
      if (json.name) fileName = json.name;
      if (json.mimeType) mimeType = json.mimeType;
      if (json.size) sizeBytes = parseInt(json.size, 10);
      modifiedTime = json.modifiedTime;
    }
  }

  // Fallback: inspect og:title from view page without downloading the audio
  if (fileName.startsWith('Track-')) {
    try {
      const viewRes = await fetch(`https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`, {
        headers: { 'User-Agent': USER_AGENT },
        redirect: 'follow',
        signal: AbortSignal.timeout(10000),
      });
      if (viewRes.url && viewRes.url.includes('accounts.google.com')) {
        throw new DriveError(
          'This file is private. Share it as "Anyone with the link" (Viewer) in Google Drive.',
          403,
          'PRIVATE_FILE'
        );
      }
      if (viewRes.ok) {
        const html = await viewRes.text();
        const ogMatch = html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i);
        const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
        const rawName = ogMatch?.[1] || titleMatch?.[1];
        if (rawName) {
          fileName = decodeHtmlEntities(rawName).replace(/\s*[-–]\s*Google Drive\s*$/i, '').trim() || fileName;
        }
      }
    } catch (err) {
      if (err instanceof DriveError) throw err;
    }
  }

  const ext = getExtension(fileName) || 'mp3';
  const parsed = parseTrackFilename(fileName, 'Google Drive');

  return {
    id: fileId,
    fileName,
    title: parsed.title,
    artist: parsed.artist,
    album: parsed.album,
    trackNumber: parsed.trackNumber,
    format: ext.toUpperCase(),
    sizeBytes,
    modifiedTime,
    mimeType: MIME_BY_EXT[ext] || mimeType,
    streamUrl: `/api/drive/stream/${fileId}?name=${encodeURIComponent(fileName)}`,
    artUrl: `/api/drive/art/${fileId}`,
    metaUrl: `/api/drive/meta/${fileId}?name=${encodeURIComponent(fileName)}`,
    downloadUrl: `https://drive.usercontent.google.com/download?id=${fileId}&export=download&confirm=t`,
  };
}

/**
 * Opens a byte-stream fetch to Google Drive, automatically bypassing the
 * large-file virus-scan HTML confirmation page.
 */
export async function fetchDriveBinary(
  fileId: string,
  options: {
    range?: string;
    apiKey?: string;
    signal?: AbortSignal;
  } = {}
): Promise<globalThis.Response> {
  if (!isValidDriveId(fileId)) {
    throw new DriveError('Invalid Google Drive file ID.', 400, 'INVALID_ID');
  }

  const headers: Record<string, string> = {
    'User-Agent': USER_AGENT,
    Accept: '*/*',
  };
  if (options.range) {
    headers['Range'] = options.range;
  }

  // Prefer direct Drive API alt=media if key provided
  if (options.apiKey) {
    const apiUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true&key=${encodeURIComponent(options.apiKey)}`;
    const apiRes = await fetch(apiUrl, {
      headers,
      redirect: 'follow',
      signal: options.signal,
    });
    if (apiRes.ok || apiRes.status === 206) {
      return apiRes;
    }
  }

  const primaryUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&authuser=0&confirm=t`;
  let upstream = await fetch(primaryUrl, {
    headers,
    redirect: 'follow',
    signal: options.signal,
  });

  // Handle Google's virus-scan HTML confirmation interstitial if returned
  const ctype = (upstream.headers.get('content-type') || '').toLowerCase();
  if (ctype.includes('text/html') && upstream.ok) {
    const html = await upstream.text();
    if (html.includes('accounts.google.com/ServiceLogin')) {
      throw new DriveError(
        'This file is private. Change sharing access to "Anyone with the link" in Google Drive.',
        403,
        'PRIVATE_FILE'
      );
    }

    const actionMatch = html.match(/action="(https:\/\/drive\.usercontent\.google\.com\/download[^"]*)"/i);
    const uuidMatch = html.match(/name="uuid"\s+value="([^"]+)"/i);
    const confirmMatch = html.match(/name="confirm"\s+value="([^"]+)"/i);

    if (actionMatch || uuidMatch) {
      const target = new URL(actionMatch ? decodeHtmlEntities(actionMatch[1]) : 'https://drive.usercontent.google.com/download');
      target.searchParams.set('id', fileId);
      target.searchParams.set('export', 'download');
      target.searchParams.set('confirm', confirmMatch?.[1] || 't');
      if (uuidMatch?.[1]) target.searchParams.set('uuid', uuidMatch[1]);

      upstream = await fetch(target.toString(), {
        headers,
        redirect: 'follow',
        signal: options.signal,
      });
    } else if (html.includes('Quota exceeded') || html.includes('Too many users have viewed')) {
      throw new DriveError(
        'Google Drive temporarily rate-limited downloads for this file. Try again later or add a Drive API key in Settings.',
        429,
        'QUOTA_EXCEEDED'
      );
    } else {
      throw new DriveError(
        'Google Drive returned a webpage instead of audio. Make sure the file is shared publicly ("Anyone with the link").',
        403,
        'UNEXPECTED_HTML'
      );
    }
  }

  if (upstream.status === 404) {
    throw new DriveError('Audio file not found in Google Drive.', 404, 'NOT_FOUND');
  }
  if (upstream.status === 403 || upstream.status === 401) {
    throw new DriveError('Access denied by Google Drive. Ensure sharing is set to "Anyone with the link".', 403, 'PRIVATE_FILE');
  }

  return upstream;
}

export async function streamDriveAudio(
  fileId: string,
  req: Request,
  res: Response,
  fileNameHint?: string,
  apiKey?: string
): Promise<void> {
  const controller = new AbortController();
  const onClose = () => {
    if (!res.writableEnded) controller.abort();
  };
  req.on('close', onClose);

  try {
    const range = req.headers.range;
    const upstream = await fetchDriveBinary(fileId, {
      range,
      apiKey,
      signal: controller.signal,
    });

    const ext = fileNameHint ? getExtension(fileNameHint) : '';
    const upstreamType = upstream.headers.get('content-type') || '';
    const finalType =
      MIME_BY_EXT[ext] ||
      (upstreamType.startsWith('audio/') ? upstreamType : 'audio/mpeg');

    res.status(upstream.status === 206 ? 206 : 200);
    res.setHeader('Content-Type', finalType);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader(
      'Access-Control-Expose-Headers',
      'Content-Range, Content-Length, Accept-Ranges'
    );

    const contentLength = upstream.headers.get('content-length');
    if (contentLength) res.setHeader('Content-Length', contentLength);

    const contentRange = upstream.headers.get('content-range');
    if (contentRange) res.setHeader('Content-Range', contentRange);

    if (!upstream.body) {
      res.end();
      return;
    }

    const nodeStream = Readable.fromWeb(upstream.body as Parameters<typeof Readable.fromWeb>[0]);
    nodeStream.on('error', () => {
      if (!res.headersSent) {
        res.status(502).end();
      } else {
        res.end();
      }
    });
    nodeStream.pipe(res);
  } catch (err) {
    if ((err as Error).name === 'AbortError') return;
    const status = err instanceof DriveError ? err.status : 502;
    const message = err instanceof Error ? err.message : 'Streaming failed.';
    if (!res.headersSent) {
      res.status(status).json({ error: message });
    }
  } finally {
    req.off('close', onClose);
  }
}

export async function proxyDriveImage(fileId: string, res: Response, apiKey?: string): Promise<void> {
  try {
    // Google's fast thumbnail endpoint works nicely for public images
    const upstream = await fetchDriveBinary(fileId, {
      apiKey,
      signal: AbortSignal.timeout(12000),
    });
    const ctype = upstream.headers.get('content-type') || 'image/jpeg';
    if (!ctype.startsWith('image/') && !ctype.includes('octet-stream')) {
      res.status(404).end();
      return;
    }
    res.status(200);
    res.setHeader('Content-Type', ctype.startsWith('image/') ? ctype : 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.send(buf);
  } catch {
    res.status(404).end();
  }
}

export async function proxyDriveText(fileId: string, res: Response, apiKey?: string): Promise<void> {
  try {
    const upstream = await fetchDriveBinary(fileId, {
      apiKey,
      signal: AbortSignal.timeout(10000),
    });
    if (!upstream.ok) {
      res.status(404).end();
      return;
    }
    const text = await upstream.text();
    res.status(200);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(text);
  } catch {
    res.status(404).end();
  }
}
