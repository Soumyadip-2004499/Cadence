import React from 'react';
import { motion } from 'framer-motion';
import {
  Disc3,
  Heart,
  Home,
  Library,
  ListMusic,
  Plus,
  RefreshCw,
  Search,
  Settings,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { formatRelativeTime, getModKeyLabel } from '../lib/format';
import { BOUNCE_SPRING, TAB_GLIDER_SPRING } from '../lib/motion';
import type { NavRoute } from '../types';
import { ThemeToggleButton } from './ThemeToggleButton';

const NAV_ITEMS: Array<{ id: NavRoute; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'home', label: 'Listen', icon: Home },
  { id: 'search', label: 'Search', icon: Search },
  { id: 'library', label: 'Library', icon: Library },
  { id: 'playlists', label: 'Playlists', icon: ListMusic },
];

export const Sidebar: React.FC = () => {
  const {
    route,
    setRoute,
    tracks,
    libraryFolderName,
    lastSyncedAt,
    isRefreshingLibrary,
    refreshLibrary,
    playlists,
    likedIds,
    selectedPlaylistId,
    openPlaylist,
    setCommandPaletteOpen,
    setSettingsModalOpen,
    setCreatePlaylistOpen,
  } = usePlayer();

  const modKey = getModKeyLabel();

  return (
    <aside className="flex flex-col w-[240px] shrink-0 h-full bg-[var(--bg-sidebar)] border-r border-[var(--border)] select-none">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-5 pt-6 pb-4">
        <button
          onClick={() => setRoute('home')}
          className="flex items-center gap-2.5 group text-left focus:outline-none"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--accent)] transition-transform duration-500 ease-out group-hover:rotate-45 shadow-[var(--shadow-xs)]">
            <Disc3 className="h-4 w-4 stroke-[1.75]" />
          </span>
          <span className="font-serif-display text-[24px] leading-none tracking-tight text-[var(--ink)]">
            Cadence
          </span>
        </button>
      </div>

      {/* Quick Command Search */}
      <div className="px-3.5 mb-3.5">
        <button
          onClick={() => setCommandPaletteOpen(true)}
          className="bouncy-tap frosted-glass w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)]/80 hover:bg-[var(--bg-surface)] hover:border-[var(--border-strong)] text-[var(--ink-muted)] hover:text-[var(--ink-secondary)] text-[13px]"
        >
          <span className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5" />
            <span>Quick jump</span>
          </span>
          <kbd className="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface-2)] border border-[var(--border)] text-[var(--ink-muted)]">
            {modKey === '⌘' ? '⌘K' : 'Ctrl K'}
          </kbd>
        </button>
      </div>

      {/* Primary Navigation */}
      <nav className="px-3 space-y-0.5" aria-label="Primary">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <motion.button
              key={item.id}
              whileHover={{ scale: 1.025, x: 2 }}
              whileTap={{ scale: 0.93 }}
              transition={BOUNCE_SPRING}
              onClick={() => setRoute(item.id)}
              className={`relative w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13.5px] font-medium transition-colors ${
                active
                  ? 'text-[var(--ink)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="sidebar-active-pill"
                  transition={TAB_GLIDER_SPRING}
                  className="frosted-glass absolute inset-0 rounded-lg bg-[var(--bg-surface)]/92 border border-[var(--border)]"
                />
              )}
              <Icon
                className={`relative z-10 w-[16px] h-[16px] stroke-[1.75] ${
                  active ? 'text-[var(--accent)]' : ''
                }`}
              />
              <span className="relative z-10">{item.label}</span>
              {item.id === 'library' && tracks.length > 0 && (
                <span className="relative z-10 ml-auto font-mono-num text-[11px] text-[var(--ink-muted)]">
                  {tracks.length}
                </span>
              )}
            </motion.button>
          );
        })}
      </nav>

      {/* Scrollable Playlists */}
      <div className="flex-1 overflow-y-auto custom-scroll px-3 mt-6 space-y-6 pb-4">
        <div>
          <div className="flex items-center justify-between px-3 mb-2">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[var(--ink-muted)]">
              Collection
            </span>
            <button
              onClick={() => setCreatePlaylistOpen(true)}
              title="New playlist"
              className="p-1 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-0.5">
            <button
              onClick={() => openPlaylist('liked')}
              className={`bouncy-tab w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-md text-[13px] text-left ${
                route === 'playlists' && selectedPlaylistId === 'liked'
                  ? 'bg-[var(--bg-active)] text-[var(--ink)] font-medium'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <Heart className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                <span>Liked Songs</span>
              </span>
              <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                {likedIds.length}
              </span>
            </button>
            {playlists.map((pl) => {
              const isActive = route === 'playlists' && selectedPlaylistId === pl.id;
              return (
                <button
                  key={pl.id}
                  onClick={() => openPlaylist(pl.id)}
                  className={`bouncy-tab w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-md text-[13px] text-left ${
                    isActive
                      ? 'bg-[var(--bg-active)] text-[var(--ink)] font-medium'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <span className="truncate">{pl.name}</span>
                  <span className="font-mono-num text-[11px] text-[var(--ink-muted)] shrink-0">
                    {pl.trackIds.length}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Permanent Library Sync Status */}
      <div className="px-4 py-2.5 border-t border-[var(--border)] flex items-center justify-between gap-2 text-[11.5px] text-[var(--ink-muted)]">
        <div className="min-w-0">
          <div className="text-[var(--ink-secondary)] font-medium truncate">
            {libraryFolderName}
          </div>
          <div className="font-mono-num text-[10.5px] truncate">
            {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}
            {lastSyncedAt ? ` · ${formatRelativeTime(lastSyncedAt)}` : ''}
          </div>
        </div>
        <button
          onClick={() => void refreshLibrary()}
          disabled={isRefreshingLibrary}
          title="Refresh library"
          aria-label="Refresh library"
          className="bouncy-tap p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)] shrink-0 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingLibrary ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Footer: Theme Reveal & Preferences */}
      <div className="px-3.5 py-3 border-t border-[var(--border)] flex items-center justify-between gap-2">
        <ThemeToggleButton />
        <button
          onClick={() => setSettingsModalOpen(true)}
          aria-label="Preferences"
          title="Preferences & Shortcuts"
          className="bouncy-tap frosted-glass h-9 w-9 inline-flex items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg-surface)]/85 text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:border-[var(--border-strong)]"
        >
          <Settings className="w-4 h-4 stroke-[1.75]" />
        </button>
      </div>
    </aside>
  );
};
