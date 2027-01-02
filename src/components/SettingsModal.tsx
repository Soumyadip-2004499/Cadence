import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { RefreshCw, Sparkles, Trash2, X } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { formatRelativeTime } from '../lib/format';
import type { PlayerArtMode } from '../types';
import { ThemeToggleButton } from './ThemeToggleButton';

export const SettingsModal: React.FC = () => {
  const {
    settingsModalOpen,
    setSettingsModalOpen,
    settings,
    updateSettings,
    setArtMode,
    libraryFolderName,
    tracks,
    lastSyncedAt,
    isRefreshingLibrary,
    refreshLibrary,
    replayWelcome,
    clearUserData,
  } = usePlayer();

  return (
    <AnimatePresence>
      {settingsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSettingsModalOpen(false)}
            className="absolute inset-0 bg-[var(--bg-scrim)] backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.86, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.84, y: 16 }}
            transition={{ type: 'spring', stiffness: 360, damping: 26, mass: 0.78 }}
            className="frosted-glass relative z-10 w-full max-w-[500px] max-h-[85vh] flex flex-col rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/92 shadow-[var(--shadow-lg)] overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)]">
              <h2 className="text-[15px] font-semibold text-[var(--ink)]">Preferences</h2>
              <button
                onClick={() => setSettingsModalOpen(false)}
                className="p-1.5 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto custom-scroll p-6 space-y-6">
              {/* Appearance */}
              <section className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-[13.5px] font-medium text-[var(--ink)]">Appearance</div>
                  <div className="text-[12px] text-[var(--ink-muted)]">
                    Switch between warm archival light and midnight dark
                  </div>
                </div>
                <ThemeToggleButton />
              </section>

              {/* Welcome Screen Personalization & Replay */}
              <section className="space-y-2.5 pt-4 border-t border-[var(--border)]">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[13.5px] font-medium text-[var(--ink)]">Welcome screen</div>
                    <div className="text-[12px] text-[var(--ink-muted)]">
                      Optional name shown on the opening curtain
                    </div>
                  </div>
                  <button
                    onClick={replayWelcome}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[var(--border-strong)] text-[var(--ink)] text-[12px] font-medium hover:bg-[var(--bg-hover)] transition-colors shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span>Replay</span>
                  </button>
                </div>
                <input
                  type="text"
                  value={settings.listenerName}
                  onChange={(e) => updateSettings({ listenerName: e.target.value })}
                  placeholder="Leave blank to show “Welcome to Cadence”"
                  className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-2)] text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)]"
                />
              </section>

              {/* Default Now Playing stage */}
              <section className="space-y-2.5 pt-4 border-t border-[var(--border)]">
                <div className="text-[13.5px] font-medium text-[var(--ink)]">
                  Default Now Playing view
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['sleeve', 'vinyl', 'spectrum'] as PlayerArtMode[]).map((mode) => {
                    const active = settings.defaultArtMode === mode;
                    return (
                      <button
                        key={mode}
                        onClick={() => {
                          updateSettings({ defaultArtMode: mode });
                          setArtMode(mode);
                        }}
                        className={`py-2 px-3 rounded-xl border text-[12.5px] font-medium capitalize transition-colors ${
                          active
                            ? 'bg-[var(--ink)] text-[var(--ink-inverse)] border-[var(--ink)]'
                            : 'border-[var(--border)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        {mode}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Audio fade */}
              <section className="space-y-2.5 pt-4 border-t border-[var(--border)]">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[13.5px] font-medium text-[var(--ink)]">
                      Play / pause soft ramp
                    </div>
                    <div className="text-[12px] text-[var(--ink-muted)]">
                      Prevents audible clicks when pausing or skipping
                    </div>
                  </div>
                  <span className="font-mono-num text-[12px] text-[var(--ink-secondary)]">
                    {settings.crossfadeFadeMs}ms
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={450}
                  step={30}
                  value={settings.crossfadeFadeMs}
                  onChange={(e) => updateSettings({ crossfadeFadeMs: parseInt(e.target.value, 10) })}
                  className="cadence-slider w-full"
                  style={{
                    background: `linear-gradient(to right, var(--ink) 0%, var(--ink) ${(settings.crossfadeFadeMs / 450) * 100}%, var(--border-strong) ${(settings.crossfadeFadeMs / 450) * 100}%, var(--border-strong) 100%)`,
                  }}
                />
              </section>

              {/* Permanent Library Info */}
              <section className="pt-4 border-t border-[var(--border)] flex items-center justify-between gap-4">
                <div>
                  <div className="text-[13.5px] font-medium text-[var(--ink)]">Music library</div>
                  <div className="text-[12px] text-[var(--ink-muted)]">
                    {libraryFolderName} · {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}
                    {lastSyncedAt ? ` · synced ${formatRelativeTime(lastSyncedAt)}` : ''}
                  </div>
                </div>
                <button
                  onClick={() => void refreshLibrary()}
                  disabled={isRefreshingLibrary}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[var(--border-strong)] text-[var(--ink)] text-[12.5px] font-medium hover:bg-[var(--bg-hover)] transition-colors disabled:opacity-45"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingLibrary ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </section>

              {/* Keyboard shortcuts */}
              <section className="space-y-2.5 pt-4 border-t border-[var(--border)]">
                <div className="text-[13.5px] font-medium text-[var(--ink)]">
                  Keyboard shortcuts
                </div>
                <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-[12px]">
                  {[
                    ['Space', 'Play / Pause'],
                    ['← / →', 'Seek ±5s'],
                    ['Shift + ← / →', 'Prev / Next'],
                    ['↑ / ↓', 'Volume ±5%'],
                    ['F', 'Expand player'],
                    ['T', 'Toggle theme'],
                    ['Q', 'Queue panel'],
                    ['L', 'Like track'],
                    ['Ctrl+K / ⌘K', 'Quick search'],
                  ].map(([key, label]) => (
                    <div key={key} className="flex items-center justify-between gap-2">
                      <span className="text-[var(--ink-secondary)]">{label}</span>
                      <kbd className="font-mono-num text-[10.5px] px-1.5 py-0.5 rounded bg-[var(--bg-surface-2)] border border-[var(--border)] text-[var(--ink-muted)]">
                        {key}
                      </kbd>
                    </div>
                  ))}
                </div>
              </section>

              {/* Reset local state */}
              <section className="pt-4 border-t border-[var(--border)] flex items-center justify-between">
                <div>
                  <div className="text-[13.5px] font-medium text-[var(--ink)]">Reset local data</div>
                  <div className="text-[12px] text-[var(--ink-muted)]">
                    Clears playlists, likes, and cached library metadata
                  </div>
                </div>
                <button
                  onClick={() => {
                    clearUserData();
                    setSettingsModalOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[var(--accent)]/35 text-[var(--accent)] text-[12.5px] font-medium hover:bg-[var(--accent-soft)] transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </section>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
