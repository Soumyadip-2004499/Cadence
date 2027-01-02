export type ThemeMode = 'dark' | 'light';

export type NavRoute = 'home' | 'library' | 'playlists' | 'search';

export type LibrarySubTab = 'songs' | 'albums' | 'artists';

export type RepeatMode = 'off' | 'all' | 'one';

export type PlayerArtMode = 'sleeve' | 'vinyl' | 'spectrum';

export type NowPlayingSideTab = 'queue' | 'lyrics' | 'eq';

export interface LyricLine {
  time: number; // seconds, -1 for unsynced plain lines
  text: string;
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  trackNumber?: number;
  duration: number; // seconds (0 until loaded)
  format: string; // FLAC, MP3, M4A, WAV, OGG
  sizeBytes?: number;
  bitrate?: number; // kbps
  sampleRate?: number; // Hz
  lossless?: boolean;
  year?: number;
  genre?: string;
  folderPath?: string;
  fileName?: string;
  streamUrl: string;
  artUrl?: string;
  artGradient?: [string, string, string]; // fallback bespoke sleeve colors
  metaUrl?: string;
  lrcUrl?: string;
  downloadUrl?: string;
  lyrics?: string;
  lyricsSource?: 'lrc-file' | 'embedded' | 'lrclib' | 'lyrics.ovh' | 'none';
  lyricsFetched?: boolean;
  addedAt: number;
  metaLoaded?: boolean;
}

export interface LibrarySnapshot {
  folderName: string;
  tracks: Track[];
  lastSyncedAt: number;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  trackIds: string[];
  createdAt: number;
  updatedAt: number;
  accent?: string;
}

export interface EQPreset {
  id: string;
  name: string;
  gains: [number, number, number, number, number]; // 60Hz, 230Hz, 910Hz, 3.6kHz, 14kHz
  preamp: number;
}

export interface AudioSettings {
  eqEnabled: boolean;
  eqPresetId: string;
  eqGains: [number, number, number, number, number];
  preamp: number;
  crossfadeFadeMs: number;
  defaultArtMode: PlayerArtMode;
  showWaveformVisualizer: boolean;
  listenerName: string;
}

export interface ToastItem {
  id: string;
  message: string;
  kind?: 'info' | 'success' | 'error';
}

export interface ContextMenuAnchorRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface ContextMenuState {
  x: number;
  y: number;
  anchorRect?: ContextMenuAnchorRect;
  track: Track;
  list?: Track[];
  playlistId?: string;
}
