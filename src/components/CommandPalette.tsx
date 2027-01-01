import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Moon,
  Play,
  RefreshCw,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Sun,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { formatTime } from '../lib/format';
import { Artwork } from './Artwork';

export const CommandPalette: React.FC = () => {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    tracks,
    theme,
    toggleTheme,
    playTrack,
    refreshLibrary,
    replayWelcome,
    setSettingsModalOpen,
    setRightPanelOpen,
    setNowPlayingTab,
    setSleepTimer,
    setRoute,
  } = usePlayer();

  const [query, setQuery] = useState('');

  const matchingTracks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tracks.slice(0, 5);
    return tracks
      .filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          t.album.toLowerCase().includes(q)
      )
      .slice(0, 7);
  }, [tracks, query]);

  const close = () => {
    setCommandPaletteOpen(false);
    setQuery('');
  };

  const actions = useMemo(
    () => [
      {
        id: 'refresh',
        label: 'Refresh music library',
        icon: RefreshCw,
        run: () => {
          close();
          void refreshLibrary();
        },
      },
      {
        id: 'theme',
        label: theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode',
        icon: theme === 'dark' ? Sun : Moon,
        run: () => {
          close();
          toggleTheme();
        },
      },
      {
        id: 'eq',
        label: 'Open 5-band Equalizer',
        icon: SlidersHorizontal,
        run: () => {
          close();
          setNowPlayingTab('eq');
          setRightPanelOpen(true);
        },
      },
      {
        id: 'sleep-30',
        label: 'Set sleep timer (30 min)',
        icon: Moon,
        run: () => {
          close();
          setSleepTimer(30);
        },
      },
      {
        id: 'replay-welcome',
        label: 'Replay welcome screen',
        icon: Sparkles,
        run: () => {
          close();
          replayWelcome();
        },
      },
      {
        id: 'settings',
        label: 'Open preferences',
        icon: Settings,
        run: () => {
          close();
          setSettingsModalOpen(true);
        },
      },
      {
        id: 'go-library',
        label: 'Go to Library',
        icon: Play,
        run: () => {
          close();
          setRoute('library');
        },
      },
    ],
    [theme, toggleTheme, refreshLibrary, replayWelcome, setNowPlayingTab, setRightPanelOpen, setSleepTimer, setSettingsModalOpen, setRoute]
  );

  const filteredActions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter((a) => a.label.toLowerCase().includes(q));
  }, [actions, query]);

  return (
    <AnimatePresence>
      {commandPaletteOpen && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center pt-[12vh] p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={close}
            className="absolute inset-0 bg-[var(--bg-scrim)] backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 440, damping: 34 }}
            className="relative z-10 w-full max-w-[540px] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-lg)] overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 h-14 border-b border-[var(--border)]">
              <Search className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search tracks, artists, or jump to an action..."
                className="flex-1 bg-transparent text-[14.5px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none"
              />
              <kbd className="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface-2)] border border-[var(--border)] text-[var(--ink-muted)]">
                ESC
              </kbd>
            </div>

            <div className="max-h-[400px] overflow-y-auto custom-scroll p-2 space-y-3">
              {matchingTracks.length > 0 && (
                <div>
                  <div className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                    Tracks
                  </div>
                  {matchingTracks.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => {
                        playTrack(t);
                        close();
                      }}
                      className="w-full flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-[var(--bg-hover)] text-left transition-colors"
                    >
                      <Artwork
                        src={t.artUrl}
                        alt={t.title}
                        gradient={t.artGradient}
                        className="w-9 h-9"
                        rounded="rounded-md"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[13.5px] font-medium text-[var(--ink)] truncate">
                          {t.title}
                        </div>
                        <div className="text-[12px] text-[var(--ink-muted)] truncate">
                          {t.artist} · {t.album}
                        </div>
                      </div>
                      <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                        {t.duration > 0 ? formatTime(t.duration) : t.format}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {filteredActions.length > 0 && (
                <div>
                  <div className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                    Actions
                  </div>
                  {filteredActions.map((a) => {
                    const Icon = a.icon;
                    return (
                      <button
                        key={a.id}
                        onClick={a.run}
                        className="w-full flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-[var(--bg-hover)] text-left text-[13.5px] text-[var(--ink)] transition-colors"
                      >
                        <Icon className="w-4 h-4 text-[var(--ink-muted)]" />
                        <span>{a.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {matchingTracks.length === 0 && filteredActions.length === 0 && (
                <div className="py-10 text-center text-[13px] text-[var(--ink-muted)]">
                  No matches for &ldquo;{query}&rdquo;
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
