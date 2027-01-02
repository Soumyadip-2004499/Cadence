import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { audioEngine } from '../lib/audioEngine';
import { extractDominantRgb } from '../lib/colorExtract';
import {
  fetchDriveTrackMeta,
  fetchPermanentLibrary,
  fetchTrackLyrics,
  refreshPermanentLibrary,
} from '../lib/driveClient';
import {
  getPlayerDockOrigin,
  type OriginPoint,
} from '../lib/motion';
import { EQ_PRESETS, storage } from '../lib/storage';
import { applyThemeDom, getInitialTheme, runRadialThemeTransition } from '../lib/theme';
import type {
  AudioSettings,
  ContextMenuState,
  NavRoute,
  NowPlayingSideTab,
  PlayerArtMode,
  Playlist,
  RepeatMode,
  ThemeMode,
  ToastItem,
  Track,
} from '../types';

interface PlayerContextValue {
  // Theme
  theme: ThemeMode;
  toggleTheme: (origin?: React.MouseEvent | MouseEvent | { x: number; y: number }) => void;
  introTrigger: number;
  replayWelcome: () => void;

  // Navigation & UI overlays
  route: NavRoute;
  setRoute: (r: NavRoute) => void;
  selectedPlaylistId: string | null;
  openPlaylist: (id: string) => void;
  nowPlayingOpen: boolean;
  setNowPlayingOpen: (open: boolean) => void;
  nowPlayingOrigin: OriginPoint | null;
  openNowPlaying: (origin?: OriginPoint | Element | null) => void;
  minimizeNowPlaying: () => void;
  dockLandingPulse: number;
  nowPlayingTab: NowPlayingSideTab;
  setNowPlayingTab: (tab: NowPlayingSideTab) => void;
  rightPanelOpen: boolean;
  setRightPanelOpen: (open: boolean) => void;
  toggleRightPanelTab: (tab: NowPlayingSideTab) => void;
  artMode: PlayerArtMode;
  setArtMode: (mode: PlayerArtMode) => void;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  settingsModalOpen: boolean;
  setSettingsModalOpen: (open: boolean) => void;
  createPlaylistOpen: boolean;
  setCreatePlaylistOpen: (open: boolean) => void;
  pendingPlaylistTrackId: string | null;
  setPendingPlaylistTrackId: (id: string | null) => void;
  contextMenu: ContextMenuState | null;
  setContextMenu: (m: ContextMenuState | null) => void;
  sleepTimerEnd: number | null;
  setSleepTimer: (minutes: number | null) => void;

  // Permanent Library
  tracks: Track[];
  libraryFolderName: string;
  lastSyncedAt: number | null;
  isLoadingLibrary: boolean;
  isRefreshingLibrary: boolean;
  libraryError: string | null;
  refreshLibrary: () => Promise<void>;
  isLoadingLyrics: boolean;
  loadLyricsForTrack: (track: Track, force?: boolean) => Promise<void>;
  playlists: Playlist[];
  likedIds: string[];
  recentIds: string[];

  // Playlists & Likes
  toggleLike: (trackId: string) => void;
  isLiked: (trackId: string) => boolean;
  createPlaylist: (name: string, description?: string, initialTrackIds?: string[]) => Playlist;
  updatePlaylist: (id: string, patch: Partial<Pick<Playlist, 'name' | 'description'>>) => void;
  deletePlaylist: (id: string) => void;
  addTrackToPlaylist: (playlistId: string, trackId: string) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;

  // Playback & Queue
  currentTrack: Track | null;
  queue: Track[];
  queueIndex: number;
  isPlaying: boolean;
  isBuffering: boolean;
  currentTime: number;
  duration: number;
  bufferedEnd: number;
  volume: number;
  isMuted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  showRemainingTime: boolean;
  toggleShowRemainingTime: () => void;
  dynamicRgb: string;
  playTrack: (track: Track, list?: Track[]) => void;
  playQueueAt: (index: number) => void;
  togglePlayPause: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seekTo: (seconds: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  addToQueue: (track: Track) => void;
  playNext: (track: Track) => void;
  removeFromQueue: (index: number) => void;
  reorderQueue: (fromIdx: number, toIdx: number) => void;
  clearUpcomingQueue: () => void;

  // Audio Settings & EQ
  settings: AudioSettings;
  updateSettings: (patch: Partial<AudioSettings>) => void;
  selectEqPreset: (presetId: string) => void;
  setEqBand: (bandIndex: number, gainDb: number) => void;
  clearUserData: () => void;

  // Toasts
  toasts: ToastItem[];
  pushToast: (message: string, kind?: ToastItem['kind']) => void;
  dismissToast: (id: string) => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

function shuffleIndices(length: number, anchorIdx: number): number[] {
  const rest: number[] = [];
  for (let i = 0; i < length; i++) {
    if (i !== anchorIdx) rest.push(i);
  }
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return anchorIdx >= 0 ? [anchorIdx, ...rest] : rest;
}

export const PlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Theme & welcome entrance
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [introTrigger, setIntroTrigger] = useState(0);
  const replayWelcome = useCallback(() => {
    setNowPlayingOpen(false);
    setSettingsModalOpen(false);
    setCommandPaletteOpen(false);
    setIntroTrigger((n) => n + 1);
  }, []);

  // Navigation & UI overlays
  const [route, setRoute] = useState<NavRoute>('home');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false);
  const [nowPlayingOrigin, setNowPlayingOrigin] = useState<OriginPoint | null>(null);
  const [dockLandingPulse, setDockLandingPulse] = useState(0);
  const [nowPlayingTab, setNowPlayingTab] = useState<NowPlayingSideTab>('queue');
  const [rightPanelOpen, setRightPanelOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [createPlaylistOpen, setCreatePlaylistOpen] = useState(false);
  const [pendingPlaylistTrackId, setPendingPlaylistTrackId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  // Settings
  const [settings, setSettings] = useState<AudioSettings>(() => storage.loadSettings());
  const [artMode, setArtMode] = useState<PlayerArtMode>(() => storage.loadSettings().defaultArtMode);

  // Permanent Library state (warmed from localStorage cache, then synced with server)
  const initialSnap = useMemo(() => storage.loadLibrarySnapshot(), []);
  const [tracks, setTracks] = useState<Track[]>(() => initialSnap?.tracks ?? []);
  const [libraryFolderName, setLibraryFolderName] = useState<string>(
    () => initialSnap?.folderName ?? 'Music'
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(
    () => initialSnap?.lastSyncedAt ?? null
  );
  const [isLoadingLibrary, setIsLoadingLibrary] = useState<boolean>(
    () => !initialSnap || initialSnap.tracks.length === 0
  );
  const [isRefreshingLibrary, setIsRefreshingLibrary] = useState(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [isLoadingLyrics, setIsLoadingLyrics] = useState(false);

  const [playlists, setPlaylists] = useState<Playlist[]>(() => storage.loadPlaylists());
  const [likedIds, setLikedIds] = useState<string[]>(() => storage.loadLikedIds());
  const [recentIds, setRecentIds] = useState<string[]>(() => storage.loadRecentIds());

  // Playback
  const [queue, setQueue] = useState<Track[]>([]);
  const [queueIndex, setQueueIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolumeState] = useState<number>(() => storage.loadVolume());
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [showRemainingTime, setShowRemainingTime] = useState(false);
  const toggleShowRemainingTime = useCallback(() => setShowRemainingTime((v) => !v), []);
  const [dynamicRgb, setDynamicRgb] = useState('224, 96, 68');
  const [sleepTimerEnd, setSleepTimerEnd] = useState<number | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const shuffleOrderRef = useRef<number[]>([]);
  const shufflePosRef = useRef(0);
  const queueRef = useRef(queue);
  const queueIdxRef = useRef(queueIndex);
  const repeatRef = useRef(repeat);
  const shuffleRef = useRef(shuffle);
  const enrichingRef = useRef<Set<string>>(new Set());
  const fetchingLyricsRef = useRef<Set<string>>(new Set());

  queueRef.current = queue;
  queueIdxRef.current = queueIndex;
  repeatRef.current = repeat;
  shuffleRef.current = shuffle;

  const currentTrack = queueIndex >= 0 && queueIndex < queue.length ? queue[queueIndex] : null;

  // Persist changes
  useEffect(() => {
    applyThemeDom(theme);
  }, [theme]);

  useEffect(() => {
    if (tracks.length > 0 && lastSyncedAt) {
      storage.saveLibrarySnapshot({
        folderName: libraryFolderName,
        tracks,
        lastSyncedAt,
      });
    }
  }, [tracks, libraryFolderName, lastSyncedAt]);

  useEffect(() => storage.savePlaylists(playlists), [playlists]);
  useEffect(() => storage.saveLikedIds(likedIds), [likedIds]);
  useEffect(() => storage.saveRecentIds(recentIds), [recentIds]);
  useEffect(() => storage.saveSettings(settings), [settings]);
  useEffect(() => storage.saveVolume(volume), [volume]);

  // Sync audio engine params
  useEffect(() => {
    audioEngine.setEq(settings.eqEnabled, settings.eqGains, settings.preamp);
    audioEngine.setFadeMs(settings.crossfadeFadeMs);
  }, [settings.eqEnabled, settings.eqGains, settings.preamp, settings.crossfadeFadeMs]);

  useEffect(() => {
    audioEngine.setVolume(volume, isMuted);
  }, [volume, isMuted]);

  const pushToast = useCallback((message: string, kind: ToastItem['kind'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const openNowPlaying = useCallback((origin?: OriginPoint | Element | null) => {
    if (origin && 'x' in origin && 'y' in origin) {
      setNowPlayingOrigin(origin);
    } else if (origin && origin instanceof Element) {
      const r = origin.getBoundingClientRect();
      setNowPlayingOrigin({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    } else {
      setNowPlayingOrigin(getPlayerDockOrigin());
    }
    setNowPlayingOpen(true);
  }, []);

  const minimizeNowPlaying = useCallback(() => {
    // Always collapse back into the small bottom-left PlayerBar section
    setNowPlayingOrigin(getPlayerDockOrigin());
    setNowPlayingOpen(false);
    window.setTimeout(() => {
      setDockLandingPulse((n) => n + 1);
    }, 280);
  }, []);

  const toggleRightPanelTab = useCallback(
    (tab: NowPlayingSideTab) => {
      if (rightPanelOpen && nowPlayingTab === tab) {
        setRightPanelOpen(false);
      } else {
        setNowPlayingTab(tab);
        setRightPanelOpen(true);
      }
    },
    [rightPanelOpen, nowPlayingTab]
  );

  const toggleTheme = useCallback(
    (origin?: React.MouseEvent | MouseEvent | { x: number; y: number }) => {
      runRadialThemeTransition(theme, setTheme, origin);
    },
    [theme]
  );

  // Enrich single track metadata (ID3 tags, cover art, album, bitrate, synced lyrics)
  const enrichTrack = useCallback(async (track: Track) => {
    if (track.metaLoaded || enrichingRef.current.has(track.id)) return;
    enrichingRef.current.add(track.id);
    try {
      const meta = await fetchDriveTrackMeta(track);

      const patch: Partial<Track> = { metaLoaded: true };
      if (meta) {
        if (meta.title) patch.title = meta.title;
        if (meta.artist) patch.artist = meta.artist;
        if (meta.album) patch.album = meta.album;
        if (meta.year) patch.year = meta.year;
        if (meta.genre) patch.genre = meta.genre;
        if (meta.trackNumber) patch.trackNumber = meta.trackNumber;
        if (meta.duration && (!track.duration || track.duration === 0)) {
          patch.duration = meta.duration;
        }
        if (meta.bitrate) patch.bitrate = meta.bitrate;
        if (meta.sampleRate) patch.sampleRate = meta.sampleRate;
        if (typeof meta.lossless === 'boolean') patch.lossless = meta.lossless;
        if (meta.hasArt) {
          patch.artUrl = `/api/drive/art/${track.id.replace('drive:', '')}`;
        } else {
          patch.artUrl = undefined;
        }
        if (meta.lyrics) {
          patch.lyrics = meta.lyrics;
          patch.lyricsSource = 'embedded';
          patch.lyricsFetched = true;
        }
      } else {
        patch.artUrl = undefined;
      }

      setTracks((prev) => prev.map((t) => (t.id === track.id ? { ...t, ...patch } : t)));
      setQueue((prev) => prev.map((t) => (t.id === track.id ? { ...t, ...patch } : t)));
    } finally {
      enrichingRef.current.delete(track.id);
    }
  }, []);

  const loadLyricsForTrack = useCallback(async (track: Track, force = false) => {
    if (!force && track.lyricsFetched && track.lyrics) return;
    if (!force && track.lyricsFetched && track.lyricsSource === 'none') return;
    if (fetchingLyricsRef.current.has(track.id)) return;

    fetchingLyricsRef.current.add(track.id);
    setIsLoadingLyrics(true);
    try {
      const res = await fetchTrackLyrics(track, audioEngine.getDuration() || track.duration);
      const patch: Partial<Track> = {
        lyricsFetched: true,
        lyrics: res?.lyrics || '',
        lyricsSource: res?.source || 'none',
      };
      setTracks((prev) => prev.map((t) => (t.id === track.id ? { ...t, ...patch } : t)));
      setQueue((prev) => prev.map((t) => (t.id === track.id ? { ...t, ...patch } : t)));
    } finally {
      fetchingLyricsRef.current.delete(track.id);
      if (fetchingLyricsRef.current.size === 0) {
        setIsLoadingLyrics(false);
      }
    }
  }, []);

  // Merge fresh permanent folder listing while preserving previously enriched metadata
  const applySnapshot = useCallback(
    (incomingTracks: Track[], folderName: string, syncedAt: number) => {
      setLibraryFolderName(folderName);
      setLastSyncedAt(syncedAt);
      setLibraryError(null);

      let toEnrich: Track[] = [];
      setTracks((prev) => {
        const prevMap = new Map(prev.map((t) => [t.id, t]));
        const merged = incomingTracks.map((t) => {
          const old = prevMap.get(t.id);
          if (old && old.metaLoaded) {
            return { ...t, ...old, streamUrl: t.streamUrl, metaUrl: t.metaUrl, downloadUrl: t.downloadUrl };
          }
          return t;
        });
        toEnrich = merged.filter((t) => !t.metaLoaded);
        return merged;
      });

      // Gently enrich tracks in small batches so real ID3 tags & artwork populate cleanly
      if (toEnrich.length > 0) {
        void (async () => {
          for (let i = 0; i < toEnrich.length; i += 3) {
            const batch = toEnrich.slice(i, i + 3);
            await Promise.all(batch.map((t) => enrichTrack(t)));
          }
        })();
      }
    },
    [enrichTrack]
  );

  // Initial load from permanent Google Drive folder
  useEffect(() => {
    let active = true;
    fetchPermanentLibrary()
      .then((snap) => {
        if (!active) return;
        applySnapshot(snap.tracks, snap.folderName, snap.lastSyncedAt);
      })
      .catch((err) => {
        if (!active) return;
        const msg = err instanceof Error ? err.message : 'Unable to load music library.';
        setLibraryError(msg);
        pushToast(msg, 'error');
      })
      .finally(() => {
        if (active) setIsLoadingLibrary(false);
      });
    return () => {
      active = false;
    };
  }, [applySnapshot, pushToast]);

  const refreshLibrary = useCallback(async () => {
    if (isRefreshingLibrary) return;
    setIsRefreshingLibrary(true);
    try {
      const snap = await refreshPermanentLibrary();
      applySnapshot(snap.tracks, snap.folderName, snap.lastSyncedAt);
      pushToast(`Synced ${snap.tracks.length} track${snap.tracks.length === 1 ? '' : 's'}`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Refresh failed.';
      setLibraryError(msg);
      pushToast(msg, 'error');
    } finally {
      setIsRefreshingLibrary(false);
    }
  }, [isRefreshingLibrary, applySnapshot, pushToast]);

  // Extract ambient color when track changes
  useEffect(() => {
    if (!currentTrack) return;
    let active = true;
    const fallback = currentTrack.artGradient?.[2] || '#E06044';
    extractDominantRgb(currentTrack.artUrl, fallback).then((rgb) => {
      if (active) {
        setDynamicRgb(rgb);
        document.documentElement.style.setProperty('--dynamic-rgb', rgb);
        document.documentElement.style.setProperty('--dynamic-tint', `rgba(${rgb}, 0.16)`);
      }
    });
    return () => {
      active = false;
    };
  }, [currentTrack?.id, currentTrack?.artUrl]);

  const recordRecent = useCallback((trackId: string) => {
    setRecentIds((prev) => [trackId, ...prev.filter((id) => id !== trackId)].slice(0, 24));
  }, []);

  const startPlayback = useCallback(
    async (track: Track) => {
      setCurrentTime(0);
      setBufferedEnd(0);
      setDuration(track.duration || 0);
      recordRecent(track.id);
      await audioEngine.loadAndPlay(track, track.streamUrl);
      if (!track.metaLoaded) {
        void enrichTrack(track);
      }
      if (!track.lyricsFetched) {
        void loadLyricsForTrack(track);
      }
    },
    [enrichTrack, loadLyricsForTrack, recordRecent]
  );

  // Also ensure lyrics load automatically whenever Lyrics tab is opened for the current track
  useEffect(() => {
    if (nowPlayingTab === 'lyrics' && currentTrack && !currentTrack.lyricsFetched) {
      void loadLyricsForTrack(currentTrack);
    }
  }, [nowPlayingTab, currentTrack?.id, currentTrack?.lyricsFetched, loadLyricsForTrack]);

  const playTrack = useCallback(
    (track: Track, list?: Track[]) => {
      const targetList = list && list.length > 0 ? list : tracks;
      const idx = targetList.findIndex((t) => t.id === track.id);
      const nextQueue = idx >= 0 ? targetList : [track, ...targetList];
      const nextIdx = idx >= 0 ? idx : 0;

      setQueue(nextQueue);
      setQueueIndex(nextIdx);
      shuffleOrderRef.current = shuffleIndices(nextQueue.length, nextIdx);
      shufflePosRef.current = 0;

      void startPlayback(track);
    },
    [tracks, startPlayback]
  );

  const playQueueAt = useCallback(
    (index: number) => {
      const q = queueRef.current;
      if (index < 0 || index >= q.length) return;
      setQueueIndex(index);
      const sp = shuffleOrderRef.current.indexOf(index);
      if (sp >= 0) shufflePosRef.current = sp;
      void startPlayback(q[index]);
    },
    [startPlayback]
  );

  const nextTrack = useCallback(() => {
    const q = queueRef.current;
    const idx = queueIdxRef.current;
    const rep = repeatRef.current;
    const shuf = shuffleRef.current;
    if (q.length === 0) return;

    if (rep === 'one' && idx >= 0) {
      audioEngine.seek(0);
      void audioEngine.resume();
      return;
    }

    if (shuf && q.length > 1) {
      const order = shuffleOrderRef.current;
      if (order.length !== q.length) {
        shuffleOrderRef.current = shuffleIndices(q.length, idx);
        shufflePosRef.current = 0;
      }
      const nextPos = shufflePosRef.current + 1;
      if (nextPos < shuffleOrderRef.current.length) {
        shufflePosRef.current = nextPos;
        const target = shuffleOrderRef.current[nextPos];
        setQueueIndex(target);
        void startPlayback(q[target]);
      } else if (rep === 'all') {
        shuffleOrderRef.current = shuffleIndices(q.length, -1);
        shufflePosRef.current = 0;
        const target = shuffleOrderRef.current[0];
        setQueueIndex(target);
        void startPlayback(q[target]);
      } else {
        setIsPlaying(false);
      }
      return;
    }

    const nextIdx = idx + 1;
    if (nextIdx < q.length) {
      setQueueIndex(nextIdx);
      void startPlayback(q[nextIdx]);
    } else if (rep === 'all') {
      setQueueIndex(0);
      void startPlayback(q[0]);
    } else {
      setIsPlaying(false);
    }
  }, [startPlayback]);

  const prevTrack = useCallback(() => {
    const q = queueRef.current;
    const idx = queueIdxRef.current;
    if (q.length === 0) return;
    if (audioEngine.getCurrentTime() > 3.5) {
      audioEngine.seek(0);
      return;
    }

    if (shuffleRef.current && shuffleOrderRef.current.length === q.length) {
      const prevPos = shufflePosRef.current - 1;
      if (prevPos >= 0) {
        shufflePosRef.current = prevPos;
        const target = shuffleOrderRef.current[prevPos];
        setQueueIndex(target);
        void startPlayback(q[target]);
        return;
      }
    }

    const prevIdx = idx - 1;
    if (prevIdx >= 0) {
      setQueueIndex(prevIdx);
      void startPlayback(q[prevIdx]);
    } else if (repeatRef.current === 'all') {
      const last = q.length - 1;
      setQueueIndex(last);
      void startPlayback(q[last]);
    } else {
      audioEngine.seek(0);
    }
  }, [startPlayback]);

  const togglePlayPause = useCallback(() => {
    if (queueRef.current.length === 0) {
      const fallback = tracks[0];
      if (fallback) playTrack(fallback, tracks);
      return;
    }
    if (isPlaying) {
      audioEngine.pause();
    } else {
      if (queueIdxRef.current < 0 && queueRef.current.length > 0) {
        playQueueAt(0);
      } else {
        void audioEngine.resume();
      }
    }
  }, [isPlaying, tracks, playTrack, playQueueAt]);

  const seekTo = useCallback((seconds: number) => {
    audioEngine.seek(seconds);
    setCurrentTime(seconds);
  }, []);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    if (clamped > 0) setIsMuted(false);
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => !prev);
  }, []);

  const toggleShuffle = useCallback(() => {
    setShuffle((prev) => {
      const next = !prev;
      if (next) {
        shuffleOrderRef.current = shuffleIndices(queueRef.current.length, queueIdxRef.current);
        shufflePosRef.current = 0;
      }
      return next;
    });
  }, []);

  const cycleRepeat = useCallback(() => {
    setRepeat((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  }, []);

  const addToQueue = useCallback(
    (track: Track) => {
      setQueue((prev) => {
        if (prev.length === 0) {
          setQueueIndex(0);
          void startPlayback(track);
          return [track];
        }
        return [...prev, track];
      });
      pushToast(`Added "${track.title}" to queue`, 'info');
    },
    [pushToast, startPlayback]
  );

  const playNext = useCallback(
    (track: Track) => {
      setQueue((prev) => {
        if (prev.length === 0) {
          setQueueIndex(0);
          void startPlayback(track);
          return [track];
        }
        const copy = [...prev];
        copy.splice(queueIdxRef.current + 1, 0, track);
        return copy;
      });
      pushToast(`"${track.title}" will play next`, 'info');
    },
    [pushToast, startPlayback]
  );

  const removeFromQueue = useCallback((index: number) => {
    setQueue((prev) => {
      if (index < 0 || index >= prev.length) return prev;
      const copy = [...prev];
      copy.splice(index, 1);
      if (index < queueIdxRef.current) {
        setQueueIndex((i) => Math.max(0, i - 1));
      } else if (index === queueIdxRef.current && copy.length === 0) {
        setQueueIndex(-1);
        audioEngine.pause();
      }
      return copy;
    });
  }, []);

  const reorderQueue = useCallback((fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) return;
    setQueue((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      if (!moved) return prev;
      copy.splice(toIdx, 0, moved);
      setQueueIndex((curr) => {
        if (curr === fromIdx) return toIdx;
        if (fromIdx < curr && toIdx >= curr) return curr - 1;
        if (fromIdx > curr && toIdx <= curr) return curr + 1;
        return curr;
      });
      return copy;
    });
  }, []);

  const clearUpcomingQueue = useCallback(() => {
    setQueue((prev) => {
      const curr = queueIdxRef.current;
      if (curr < 0 || !prev[curr]) return prev;
      setQueueIndex(0);
      return [prev[curr]];
    });
    pushToast('Cleared upcoming queue', 'info');
  }, [pushToast]);

  // Connect audio engine lifecycle once
  useEffect(() => {
    audioEngine.init({
      onTimeUpdate: (curr, dur, buf) => {
        setCurrentTime(curr);
        if (dur > 0) {
          setDuration(dur);
          const idx = queueIdxRef.current;
          const active = queueRef.current[idx];
          if (active && (!active.duration || Math.abs(active.duration - dur) > 2)) {
            setTracks((prev) => prev.map((t) => (t.id === active.id ? { ...t, duration: dur } : t)));
            setQueue((prev) => prev.map((t) => (t.id === active.id ? { ...t, duration: dur } : t)));
          }
        }
        setBufferedEnd(buf);
      },
      onPlayStateChange: setIsPlaying,
      onBufferingChange: setIsBuffering,
      onEnded: () => nextTrack(),
      onError: (msg) => pushToast(msg, 'error'),
      onNext: () => nextTrack(),
      onPrev: () => prevTrack(),
      onSeekTo: (t) => setCurrentTime(t),
    });
  }, [nextTrack, prevTrack, pushToast]);

  // Sleep timer
  const setSleepTimer = useCallback(
    (minutes: number | null) => {
      if (!minutes) {
        setSleepTimerEnd(null);
        pushToast('Sleep timer cancelled', 'info');
        return;
      }
      setSleepTimerEnd(Date.now() + minutes * 60 * 1000);
      pushToast(`Sleep timer set for ${minutes} min`, 'success');
    },
    [pushToast]
  );

  useEffect(() => {
    if (!sleepTimerEnd) return;
    const id = window.setInterval(() => {
      if (sleepTimerEnd - Date.now() <= 0) {
        audioEngine.pause();
        setSleepTimerEnd(null);
        pushToast('Sleep timer paused playback', 'info');
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [sleepTimerEnd, pushToast]);

  // Likes & Playlists
  const toggleLike = useCallback(
    (trackId: string) => {
      setLikedIds((prev) => {
        const has = prev.includes(trackId);
        pushToast(has ? 'Removed from Liked Songs' : 'Saved to Liked Songs', has ? 'info' : 'success');
        return has ? prev.filter((id) => id !== trackId) : [trackId, ...prev];
      });
    },
    [pushToast]
  );

  const isLiked = useCallback((trackId: string) => likedIds.includes(trackId), [likedIds]);

  const createPlaylist = useCallback(
    (name: string, description = '', initialTrackIds: string[] = []) => {
      const p: Playlist = {
        id: `pl:${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: name.trim() || 'Untitled Playlist',
        description: description.trim(),
        trackIds: initialTrackIds,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      setPlaylists((prev) => [p, ...prev]);
      pushToast(`Created "${p.name}"`, 'success');
      return p;
    },
    [pushToast]
  );

  const updatePlaylist = useCallback(
    (id: string, patch: Partial<Pick<Playlist, 'name' | 'description'>>) => {
      setPlaylists((prev) =>
        prev.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: Date.now() } : p))
      );
    },
    []
  );

  const deletePlaylist = useCallback(
    (id: string) => {
      setPlaylists((prev) => prev.filter((p) => p.id !== id));
      setSelectedPlaylistId((prev) => (prev === id ? null : prev));
      pushToast('Playlist deleted', 'info');
    },
    [pushToast]
  );

  const addTrackToPlaylist = useCallback(
    (playlistId: string, trackId: string) => {
      setPlaylists((prev) =>
        prev.map((p) => {
          if (p.id !== playlistId) return p;
          if (p.trackIds.includes(trackId)) {
            pushToast(`Already in "${p.name}"`, 'info');
            return p;
          }
          pushToast(`Added to "${p.name}"`, 'success');
          return { ...p, trackIds: [...p.trackIds, trackId], updatedAt: Date.now() };
        })
      );
    },
    [pushToast]
  );

  const removeTrackFromPlaylist = useCallback((playlistId: string, trackId: string) => {
    setPlaylists((prev) =>
      prev.map((p) =>
        p.id === playlistId
          ? { ...p, trackIds: p.trackIds.filter((id) => id !== trackId), updatedAt: Date.now() }
          : p
      )
    );
  }, []);

  const openPlaylist = useCallback((id: string) => {
    setSelectedPlaylistId(id);
    setRoute('playlists');
  }, []);

  // Settings & EQ
  const updateSettings = useCallback((patch: Partial<AudioSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const selectEqPreset = useCallback((presetId: string) => {
    const preset = EQ_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSettings((prev) => ({
      ...prev,
      eqEnabled: preset.id !== 'flat',
      eqPresetId: preset.id,
      eqGains: [...preset.gains] as [number, number, number, number, number],
      preamp: preset.preamp,
    }));
  }, []);

  const setEqBand = useCallback((bandIndex: number, gainDb: number) => {
    setSettings((prev) => {
      const gains = [...prev.eqGains] as [number, number, number, number, number];
      gains[bandIndex] = Math.max(-12, Math.min(12, gainDb));
      return { ...prev, eqEnabled: true, eqPresetId: 'custom', eqGains: gains };
    });
  }, []);

  const clearUserData = useCallback(() => {
    storage.clearCache();
    setPlaylists([]);
    setLikedIds([]);
    setRecentIds([]);
    setQueue([]);
    setQueueIndex(-1);
    audioEngine.pause();
    void refreshLibrary();
    pushToast('Cleared local playlists and preferences', 'info');
  }, [pushToast, refreshLibrary]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const isTyping =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        (e.target as HTMLElement | null)?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }

      if (e.key === 'Escape') {
        if (contextMenu) setContextMenu(null);
        else if (commandPaletteOpen) setCommandPaletteOpen(false);
        else if (settingsModalOpen) setSettingsModalOpen(false);
        else if (createPlaylistOpen) {
          setCreatePlaylistOpen(false);
          setPendingPlaylistTrackId(null);
        }
        else if (nowPlayingOpen) minimizeNowPlaying();
        return;
      }

      if (isTyping) return;

      switch (e.key) {
        case ' ':
          e.preventDefault();
          togglePlayPause();
          break;
        case 'ArrowRight':
          e.preventDefault();
          if (e.shiftKey) nextTrack();
          else seekTo(audioEngine.getCurrentTime() + 5);
          break;
        case 'ArrowLeft':
          e.preventDefault();
          if (e.shiftKey) prevTrack();
          else seekTo(audioEngine.getCurrentTime() - 5);
          break;
        case 'ArrowUp':
          e.preventDefault();
          setVolume(volume + 0.05);
          break;
        case 'ArrowDown':
          e.preventDefault();
          setVolume(volume - 0.05);
          break;
        case 'm':
        case 'M':
          toggleMute();
          break;
        case 's':
        case 'S':
          toggleShuffle();
          break;
        case 'r':
        case 'R':
          cycleRepeat();
          break;
        case 'f':
        case 'F':
          if (currentTrack) {
            if (nowPlayingOpen) minimizeNowPlaying();
            else openNowPlaying(getPlayerDockOrigin());
          }
          break;
        case 'l':
        case 'L':
          if (currentTrack) toggleLike(currentTrack.id);
          break;
        case 't':
        case 'T':
          toggleTheme();
          break;
        case 'q':
        case 'Q':
          toggleRightPanelTab('queue');
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    contextMenu,
    commandPaletteOpen,
    settingsModalOpen,
    createPlaylistOpen,
    nowPlayingOpen,
    openNowPlaying,
    minimizeNowPlaying,
    togglePlayPause,
    nextTrack,
    prevTrack,
    seekTo,
    volume,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    currentTrack,
    toggleLike,
    toggleTheme,
    toggleRightPanelTab,
  ]);

  const value: PlayerContextValue = {
    theme,
    toggleTheme,
    introTrigger,
    replayWelcome,
    route,
    setRoute,
    selectedPlaylistId,
    openPlaylist,
    nowPlayingOpen,
    setNowPlayingOpen,
    nowPlayingOrigin,
    openNowPlaying,
    minimizeNowPlaying,
    dockLandingPulse,
    nowPlayingTab,
    setNowPlayingTab,
    rightPanelOpen,
    setRightPanelOpen,
    toggleRightPanelTab,
    artMode,
    setArtMode,
    commandPaletteOpen,
    setCommandPaletteOpen,
    settingsModalOpen,
    setSettingsModalOpen,
    createPlaylistOpen,
    setCreatePlaylistOpen,
    pendingPlaylistTrackId,
    setPendingPlaylistTrackId,
    contextMenu,
    setContextMenu,
    sleepTimerEnd,
    setSleepTimer,
    tracks,
    libraryFolderName,
    lastSyncedAt,
    isLoadingLibrary,
    isRefreshingLibrary,
    libraryError,
    refreshLibrary,
    isLoadingLyrics,
    loadLyricsForTrack,
    playlists,
    likedIds,
    recentIds,
    toggleLike,
    isLiked,
    createPlaylist,
    updatePlaylist,
    deletePlaylist,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    currentTrack,
    queue,
    queueIndex,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    bufferedEnd,
    volume,
    isMuted,
    shuffle,
    repeat,
    showRemainingTime,
    toggleShowRemainingTime,
    dynamicRgb,
    playTrack,
    playQueueAt,
    togglePlayPause,
    nextTrack,
    prevTrack,
    seekTo,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    addToQueue,
    playNext,
    removeFromQueue,
    reorderQueue,
    clearUpcomingQueue,
    settings,
    updateSettings,
    selectEqPreset,
    setEqBand,
    clearUserData,
    toasts,
    pushToast,
    dismissToast,
  };

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
};

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used within PlayerProvider');
  return ctx;
}
