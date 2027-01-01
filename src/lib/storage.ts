import type { AudioSettings, EQPreset, LibrarySnapshot, Playlist } from '../types';

export const EQ_BANDS = [
  { freq: 60, label: '60Hz', type: 'lowshelf' as const },
  { freq: 230, label: '230Hz', type: 'peaking' as const },
  { freq: 910, label: '910Hz', type: 'peaking' as const },
  { freq: 3600, label: '3.6k', type: 'peaking' as const },
  { freq: 14000, label: '14k', type: 'highshelf' as const },
];

export const EQ_PRESETS: EQPreset[] = [
  { id: 'flat', name: 'Flat', gains: [0, 0, 0, 0, 0], preamp: 0 },
  { id: 'bass-boost', name: 'Bass Boost', gains: [6, 3.5, 0, -0.5, 0], preamp: -3.5 },
  { id: 'deep-sub', name: 'Deep Sub', gains: [7.5, 2, -1, 0, 1], preamp: -4.5 },
  { id: 'hip-hop', name: 'Hip-Hop', gains: [5, 2.5, -1, 1.5, 3], preamp: -3 },
  { id: 'rnb', name: 'R&B / Soul', gains: [3.5, 2, 1, 1.5, 2.5], preamp: -2 },
  { id: 'pop', name: 'Pop', gains: [-1, 1.5, 3.5, 2, -0.5], preamp: -2 },
  { id: 'rock', name: 'Rock', gains: [4, 1.5, -1, 3, 4], preamp: -2.5 },
  { id: 'jazz', name: 'Jazz', gains: [3, 1.5, -1.5, 2, 2.5], preamp: -1.5 },
  { id: 'electronic', name: 'Electronic', gains: [5.5, 1.5, -1.5, 2, 4.5], preamp: -3.5 },
  { id: 'lofi', name: 'Lo-Fi', gains: [3, 2, -0.5, -2.5, -4], preamp: -1.5 },
  { id: 'classical', name: 'Classical', gains: [2, 0.5, -0.5, 1.5, 3], preamp: -1.5 },
  { id: 'acoustic', name: 'Acoustic', gains: [1.5, 0.5, 1, 2.5, 2], preamp: -1 },
  { id: 'studio-vocal', name: 'Vocal Focus', gains: [-1, 0, 2.5, 3, 1], preamp: -1.5 },
  { id: 'warm-vinyl', name: 'Warm Vinyl', gains: [2.5, 1.5, -0.5, -1, -1.5], preamp: -1 },
  { id: 'late-night', name: 'Late Night', gains: [4, 2, -0.5, -1, 1.5], preamp: -2 },
  { id: 'indie', name: 'Indie', gains: [2, 1, 1.5, 1.5, 2.5], preamp: -1.5 },
  { id: 'treble-boost', name: 'Treble Boost', gains: [0, -0.5, 1, 3.5, 6], preamp: -2.5 },
  { id: 'headphones', name: 'Open Back', gains: [3, 1, 0, 1.5, 2.5], preamp: -1.5 },
];

export const DEFAULT_SETTINGS: AudioSettings = {
  eqEnabled: false,
  eqPresetId: 'flat',
  eqGains: [0, 0, 0, 0, 0],
  preamp: 0,
  crossfadeFadeMs: 180,
  defaultArtMode: 'sleeve',
  showWaveformVisualizer: true,
  listenerName: '',
};

const KEYS = {
  librarySnapshot: 'cadence_permanent_lib_v3',
  playlists: 'cadence_playlists_v1',
  likedIds: 'cadence_liked_v1',
  recentIds: 'cadence_recent_v1',
  settings: 'cadence_settings_v2',
  volume: 'cadence_volume_v1',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // quota full or private browsing
  }
}

export const storage = {
  loadLibrarySnapshot: () => readJson<LibrarySnapshot | null>(KEYS.librarySnapshot, null),
  saveLibrarySnapshot: (v: LibrarySnapshot) => writeJson(KEYS.librarySnapshot, v),

  loadPlaylists: () => readJson<Playlist[]>(KEYS.playlists, []),
  savePlaylists: (v: Playlist[]) => writeJson(KEYS.playlists, v),

  loadLikedIds: () => readJson<string[]>(KEYS.likedIds, []),
  saveLikedIds: (v: string[]) => writeJson(KEYS.likedIds, v),

  loadRecentIds: () => readJson<string[]>(KEYS.recentIds, []),
  saveRecentIds: (v: string[]) => writeJson(KEYS.recentIds, v),

  loadSettings: () => ({
    ...DEFAULT_SETTINGS,
    ...readJson<Partial<AudioSettings>>(KEYS.settings, {}),
  }),
  saveSettings: (v: AudioSettings) => writeJson(KEYS.settings, v),

  loadVolume: () => {
    try {
      const raw = localStorage.getItem(KEYS.volume);
      if (raw === null || raw.trim() === '') return 0.78;
      const v = Number(raw);
      return Number.isFinite(v) && v >= 0 && v <= 1 ? v : 0.78;
    } catch {
      return 0.78;
    }
  },
  saveVolume: (v: number) => {
    try {
      localStorage.setItem(KEYS.volume, String(v));
    } catch {
      // ignore
    }
  },

  clearCache: () => {
    Object.values(KEYS).forEach((k) => {
      try {
        localStorage.removeItem(k);
      } catch {
        // ignore
      }
    });
  },
};
