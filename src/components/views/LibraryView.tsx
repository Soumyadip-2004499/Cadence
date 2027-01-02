import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Play, RefreshCw, Shuffle } from 'lucide-react';
import { usePlayer } from '../../context/PlayerContext';
import { BOUNCE_SPRING, TAB_GLIDER_SPRING } from '../../lib/motion';
import type { LibrarySubTab } from '../../types';
import { Artwork } from '../Artwork';
import { TrackListHeader, TrackRow } from '../TrackRow';

type SortKey = 'title' | 'artist' | 'album' | 'added';

export const LibraryView: React.FC = () => {
  const { tracks, isRefreshingLibrary, refreshLibrary, playTrack } = usePlayer();
  const [tab, setTab] = useState<LibrarySubTab>('songs');
  const [sortBy, setSortBy] = useState<SortKey>('title');
  const [capsulePulse, setCapsulePulse] = useState(0);

  const sortedTracks = useMemo(() => {
    const copy = [...tracks];
    switch (sortBy) {
      case 'artist':
        copy.sort((a, b) => a.artist.localeCompare(b.artist) || a.title.localeCompare(b.title));
        break;
      case 'album':
        copy.sort((a, b) => a.album.localeCompare(b.album) || (a.trackNumber ?? 0) - (b.trackNumber ?? 0));
        break;
      case 'added':
        copy.sort((a, b) => b.addedAt - a.addedAt);
        break;
      default:
        copy.sort((a, b) => a.title.localeCompare(b.title));
    }
    return copy;
  }, [tracks, sortBy]);

  const albums = useMemo(() => {
    const map = new Map<
      string,
      { key: string; name: string; artist: string; artUrl?: string; gradient?: [string, string, string]; tracks: typeof tracks }
    >();
    sortedTracks.forEach((t) => {
      const key = t.album;
      const existing = map.get(key);
      if (existing) {
        existing.tracks.push(t);
        if (!existing.artUrl && t.artUrl) existing.artUrl = t.artUrl;
      } else {
        map.set(key, {
          key,
          name: t.album,
          artist: t.artist,
          artUrl: t.artUrl,
          gradient: t.artGradient,
          tracks: [t],
        });
      }
    });
    return Array.from(map.values())
      .map((a) => ({
        ...a,
        artist:
          new Set(a.tracks.map((tr) => tr.artist)).size > 1 ? 'Various Artists' : a.artist,
      }))
      .sort((a, b) => Number(Boolean(b.artUrl)) - Number(Boolean(a.artUrl)) || a.name.localeCompare(b.name));
  }, [sortedTracks]);

  const artists = useMemo(() => {
    const map = new Map<
      string,
      { name: string; artUrl?: string; gradient?: [string, string, string]; tracks: typeof tracks }
    >();
    sortedTracks.forEach((t) => {
      const existing = map.get(t.artist);
      if (existing) existing.tracks.push(t);
      else
        map.set(t.artist, {
          name: t.artist,
          artUrl: t.artUrl,
          gradient: t.artGradient,
          tracks: [t],
        });
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [sortedTracks]);

  return (
    <div className="space-y-7 pb-10">
      {/* Header */}
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-serif-display text-[48px] leading-none tracking-tight text-[var(--ink)]">
            Library
          </h1>
          <p className="font-mono-num text-[12px] text-[var(--ink-muted)] mt-2">
            {sortedTracks.length} {sortedTracks.length === 1 ? 'track' : 'tracks'} ·{' '}
            {albums.length} {albums.length === 1 ? 'album' : 'albums'} ·{' '}
            {artists.length} {artists.length === 1 ? 'artist' : 'artists'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => sortedTracks[0] && playTrack(sortedTracks[0], sortedTracks)}
            disabled={sortedTracks.length === 0}
            className="bouncy-btn h-9 px-4 rounded-full bg-[var(--ink)] text-[var(--ink-inverse)] text-[13px] font-medium inline-flex items-center gap-2 hover:opacity-90 disabled:opacity-40"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Play all</span>
          </button>
          <button
            onClick={() => {
              if (sortedTracks.length === 0) return;
              const shuf = [...sortedTracks].sort(() => Math.random() - 0.5);
              playTrack(shuf[0], shuf);
            }}
            disabled={sortedTracks.length === 0}
            className="bouncy-btn frosted-glass h-9 px-4 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)]/85 text-[var(--ink)] text-[13px] font-medium inline-flex items-center gap-2 hover:bg-[var(--bg-hover)] disabled:opacity-40"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>Shuffle</span>
          </button>
          <button
            onClick={() => void refreshLibrary()}
            disabled={isRefreshingLibrary}
            title="Refresh library"
            className="bouncy-btn frosted-glass h-9 px-3.5 rounded-full border border-[var(--border)] bg-[var(--bg-surface)]/85 text-[var(--ink-secondary)] hover:text-[var(--ink)] text-[12.5px] font-medium inline-flex items-center gap-1.5 disabled:opacity-45"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingLibrary ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Tabs & Sort */}
      <div className="flex items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
        <div
          key={`lib-cap-${capsulePulse}`}
          className={`frosted-glass inline-flex items-center p-1 rounded-xl bg-[var(--bg-surface-2)]/85 border border-[var(--border)] ${
            capsulePulse > 0 ? 'capsule-pulse' : ''
          }`}
        >
          {(['songs', 'albums', 'artists'] as LibrarySubTab[]).map((t) => {
            const active = tab === t;
            return (
              <motion.button
                key={t}
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.9 }}
                transition={BOUNCE_SPRING}
                onClick={() => {
                  setTab(t);
                  setCapsulePulse((p) => p + 1);
                }}
                className={`relative px-4 py-1.5 rounded-lg text-[13px] font-medium capitalize transition-colors ${
                  active ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="library-tab-pill"
                    transition={TAB_GLIDER_SPRING}
                    className="absolute inset-0 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] shadow-[var(--shadow-xs)]"
                  />
                )}
                <span className="relative z-10">{t}</span>
              </motion.button>
            );
          })}
        </div>

        {tab === 'songs' && (
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="h-8 px-3 rounded-full border border-[var(--border)] bg-[var(--bg-surface)] text-[12px] text-[var(--ink-secondary)] focus:outline-none"
          >
            <option value="title">Sort: Title</option>
            <option value="artist">Sort: Artist</option>
            <option value="album">Sort: Album</option>
            <option value="added">Sort: Order</option>
          </select>
        )}
      </div>

      {/* Content */}
      {sortedTracks.length === 0 ? (
        <div className="py-16 text-center text-[14px] text-[var(--ink-muted)]">
          No tracks found in the library yet.
        </div>
      ) : tab === 'songs' ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)]/75 p-3 shadow-[var(--shadow-xs)]">
          <TrackListHeader />
          <div className="space-y-0.5">
            {sortedTracks.map((track, idx) => (
              <TrackRow key={track.id} track={track} index={idx} list={sortedTracks} />
            ))}
          </div>
        </div>
      ) : tab === 'albums' ? (
        <div className="grid grid-cols-4 gap-5">
          {albums.map((alb) => (
            <button
              key={alb.key}
              onClick={() => playTrack(alb.tracks[0], alb.tracks)}
              className="bouncy-card group text-left space-y-2.5"
            >
              <div className="relative aspect-square rounded-2xl overflow-hidden shadow-[var(--shadow-sm)] transition-transform duration-300 group-hover:-translate-y-1">
                <Artwork
                  src={alb.artUrl}
                  alt={alb.name}
                  gradient={alb.gradient}
                  className="w-full h-full"
                  rounded="rounded-2xl"
                  showMonogram
                />
                <span className="absolute bottom-3 right-3 w-10 h-10 rounded-full bg-[var(--ink)] text-[var(--ink-inverse)] flex items-center justify-center shadow-lg opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200">
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </span>
              </div>
              <div>
                <div className="text-[14px] font-medium text-[var(--ink)] truncate">{alb.name}</div>
                <div className="text-[12.5px] text-[var(--ink-muted)] truncate">
                  {alb.artist} · {alb.tracks.length} {alb.tracks.length === 1 ? 'track' : 'tracks'}
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-5">
          {artists.map((artist) => (
            <button
              key={artist.name}
              onClick={() => playTrack(artist.tracks[0], artist.tracks)}
              className="bouncy-card frosted-glass group flex flex-col items-center text-center gap-3 p-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)]/85 hover:border-[var(--border-strong)]"
            >
              <Artwork
                src={artist.artUrl}
                alt={artist.name}
                gradient={artist.gradient}
                className="w-24 h-24 shadow-[var(--shadow-sm)]"
                rounded="rounded-full"
                showMonogram
              />
              <div>
                <div className="text-[14px] font-medium text-[var(--ink)]">{artist.name}</div>
                <div className="text-[12px] text-[var(--ink-muted)] font-mono-num">
                  {artist.tracks.length} {artist.tracks.length === 1 ? 'track' : 'tracks'}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
