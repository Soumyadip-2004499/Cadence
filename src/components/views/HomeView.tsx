import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, Loader2, Play, RefreshCw, Shuffle } from 'lucide-react';
import { usePlayer } from '../../context/PlayerContext';
import { formatTime, getGreeting } from '../../lib/format';
import { BOUNCE_SPRING } from '../../lib/motion';
import { Artwork } from '../Artwork';
import { TrackListHeader, TrackRow } from '../TrackRow';

export const HomeView: React.FC = () => {
  const {
    tracks,
    recentIds,
    libraryFolderName,
    isLoadingLibrary,
    isRefreshingLibrary,
    libraryError,
    refreshLibrary,
    currentTrack,
    openNowPlaying,
    playTrack,
    setRoute,
  } = usePlayer();

  const greeting = useMemo(() => getGreeting(), []);

  const recentTracks = useMemo(() => {
    const map = new Map(tracks.map((t) => [t.id, t]));
    return recentIds.map((id) => map.get(id)).filter((t): t is NonNullable<typeof t> => Boolean(t));
  }, [tracks, recentIds]);

  const albums = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        artist: string;
        artUrl?: string;
        gradient?: [string, string, string];
        tracks: typeof tracks;
      }
    >();
    tracks.forEach((t) => {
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
    // Prefer real titled albums with artwork first
    return Array.from(map.values())
      .map((a) => ({
        ...a,
        artist:
          new Set(a.tracks.map((tr) => tr.artist)).size > 1 ? 'Various Artists' : a.artist,
      }))
      .sort((a, b) => Number(Boolean(b.artUrl)) - Number(Boolean(a.artUrl)) || a.name.localeCompare(b.name))
      .slice(0, 3);
  }, [tracks]);

  const featured = recentTracks[0] || tracks[0];
  const shelfTracks = useMemo(
    () => (recentTracks.length >= 2 ? recentTracks.slice(0, 6) : tracks.slice(0, 6)),
    [recentTracks, tracks]
  );

  const handleShuffleAll = () => {
    if (tracks.length === 0) return;
    const shuf = [...tracks].sort(() => Math.random() - 0.5);
    playTrack(shuf[0], shuf);
  };

  return (
    <div className="space-y-8 pb-6">
      {/* Editorial Greeting Row */}
      <section className="flex items-end justify-between gap-6">
        <div className="space-y-1">
          <div className="font-mono-num text-[11px] uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            {new Date().toLocaleDateString(undefined, {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
            })}
            {tracks.length > 0 ? ` · ${tracks.length} ${tracks.length === 1 ? 'track' : 'tracks'}` : ''}
          </div>
          <h1 className="font-serif-display text-[48px] leading-[1] tracking-tight text-[var(--ink)]">
            {greeting}
          </h1>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {featured && (
            <motion.button
              whileHover={{ scale: 1.04, y: -1 }}
              whileTap={{ scale: 0.91 }}
              transition={BOUNCE_SPRING}
              onClick={() => playTrack(featured, tracks)}
              className="h-10 px-5 rounded-full bg-[var(--ink)] text-[var(--ink-inverse)] text-[13.5px] font-medium inline-flex items-center gap-2 hover:opacity-90 transition-opacity shadow-[var(--shadow-xs)]"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{recentTracks.length > 0 ? 'Resume listening' : 'Play collection'}</span>
            </motion.button>
          )}
          <motion.button
            whileHover={{ scale: 1.04, y: -1 }}
            whileTap={{ scale: 0.91 }}
            transition={BOUNCE_SPRING}
            onClick={handleShuffleAll}
            disabled={tracks.length === 0}
            className="frosted-glass h-10 px-4 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)]/85 text-[var(--ink)] text-[13.5px] font-medium inline-flex items-center gap-2 hover:bg-[var(--bg-hover)] transition-colors disabled:opacity-45"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>Shuffle</span>
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.07, y: -1 }}
            whileTap={{ scale: 0.88 }}
            transition={BOUNCE_SPRING}
            onClick={() => void refreshLibrary()}
            disabled={isRefreshingLibrary}
            title="Refresh collection"
            aria-label="Refresh collection"
            className="frosted-glass h-10 w-10 rounded-full border border-[var(--border)] bg-[var(--bg-surface)]/85 text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:border-[var(--border-strong)] inline-flex items-center justify-center transition-colors disabled:opacity-45"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshingLibrary ? 'animate-spin' : ''}`} />
          </motion.button>
        </div>
      </section>

      {/* Error / Initial Loading States */}
      {libraryError && tracks.length === 0 && (
        <div className="flex items-center justify-between gap-4 p-4 rounded-xl border border-[var(--accent)]/35 bg-[var(--accent-soft)] text-[13px] text-[var(--ink)]">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <span>{libraryError}</span>
          </div>
          <button
            onClick={() => void refreshLibrary()}
            className="h-8 px-3 rounded-lg bg-[var(--ink)] text-[var(--ink-inverse)] text-[12px] font-medium shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {isLoadingLibrary && tracks.length === 0 ? (
        <div className="py-24 flex flex-col items-center justify-center gap-3 text-[var(--ink-muted)]">
          <Loader2 className="w-5 h-5 animate-spin text-[var(--accent)]" />
          <span className="text-[13.5px]">Loading your music collection...</span>
        </div>
      ) : tracks.length > 0 ? (
        <>
          {/* Quick Play Grid */}
          <section className="space-y-3.5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[16px] font-semibold tracking-tight text-[var(--ink)]">
                {recentTracks.length >= 2 ? 'Recently played' : 'Quick play'}
              </h2>
              <button
                onClick={() => setRoute('library')}
                className="text-[12.5px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors"
              >
                Open library
              </button>
            </div>

            <div
              className={`grid gap-2.5 ${
                shelfTracks.length >= 5 ? 'grid-cols-3' : 'grid-cols-2'
              }`}
            >
              {shelfTracks.map((track) => {
                const isActive = currentTrack?.id === track.id;
                return (
                  <button
                    key={track.id}
                    onClick={(e) => {
                      if (isActive) openNowPlaying(e.currentTarget);
                      else playTrack(track, tracks);
                    }}
                    className={`bouncy-card frosted-glass group flex items-center gap-3.5 p-2 pr-3.5 rounded-xl border text-left ${
                      isActive
                        ? 'border-[var(--accent)]/50 bg-[var(--bg-surface)]'
                        : 'border-[var(--border)] bg-[var(--bg-surface)]/90 hover:bg-[var(--bg-surface-2)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                  <Artwork
                    src={track.artUrl}
                    alt={track.title}
                    gradient={track.artGradient}
                    className="w-14 h-14"
                    rounded="rounded-lg"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] font-medium text-[var(--ink)] truncate">
                      {track.title}
                    </div>
                    <div className="text-[12px] text-[var(--ink-muted)] truncate mt-0.5 flex items-center gap-2">
                      <span className="truncate">{track.artist}</span>
                      {track.duration > 0 && (
                        <span className="font-mono-num text-[11px] opacity-70 shrink-0">
                          {formatTime(track.duration)}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="w-8 h-8 rounded-full bg-[var(--ink)] text-[var(--ink-inverse)] flex items-center justify-center opacity-0 translate-y-0.5 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 shrink-0">
                    <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                  </span>
                </button>
                );
              })}
            </div>
          </section>

          {/* Balanced Desktop Split: Featured Albums (left) + Tracklist (right) */}
          <section className="grid grid-cols-[minmax(180px,220px)_minmax(0,1fr)] gap-7 items-start">
            <div className="space-y-3.5">
              <div className="flex items-baseline justify-between">
                <h2 className="text-[16px] font-semibold tracking-tight text-[var(--ink)]">
                  On the shelf
                </h2>
                <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                  {albums.length}
                </span>
              </div>

              <div className="space-y-4">
                {albums.map((alb) => (
                  <button
                    key={alb.key}
                    onClick={() => playTrack(alb.tracks[0], alb.tracks)}
                    className="bouncy-card group w-full text-left space-y-2.5 focus:outline-none block"
                  >
                    <div className="relative aspect-square w-full rounded-2xl overflow-hidden shadow-[var(--shadow-sm)] transition-transform duration-300 ease-out group-hover:-translate-y-0.5">
                      <Artwork
                        src={alb.artUrl}
                        alt={alb.name}
                        gradient={alb.gradient}
                        className="w-full h-full"
                        rounded="rounded-2xl"
                        showMonogram
                      />
                      <span className="absolute bottom-3 right-3 w-9 h-9 rounded-full bg-[var(--ink)] text-[var(--ink-inverse)] flex items-center justify-center shadow-lg opacity-0 translate-y-1.5 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200">
                        <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                      </span>
                    </div>
                    <div className="px-0.5">
                      <div className="text-[14px] font-medium text-[var(--ink)] truncate">
                        {alb.name}
                      </div>
                      <div className="text-[12px] text-[var(--ink-muted)] truncate">
                        {alb.artist} · {alb.tracks.length} {alb.tracks.length === 1 ? 'track' : 'tracks'}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3.5 min-w-0">
              <div className="flex items-baseline justify-between">
                <h2 className="text-[16px] font-semibold tracking-tight text-[var(--ink)]">
                  {libraryFolderName}
                </h2>
                <span className="font-mono-num text-[11.5px] text-[var(--ink-muted)]">
                  {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}
                </span>
              </div>

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)]/75 p-3 shadow-[var(--shadow-xs)]">
                <TrackListHeader showAlbum={false} compact />
                <div className="space-y-0.5">
                  {tracks.map((track, idx) => (
                    <TrackRow
                      key={track.id}
                      track={track}
                      index={idx}
                      list={tracks}
                      showAlbum={false}
                      compact
                    />
                  ))}
                </div>
              </div>
            </div>
          </section>
        </>
      ) : null}

      <footer className="pt-8 mt-6 border-t border-[var(--border)] text-center font-mono-num text-[11px] tracking-wide text-[var(--ink-muted)]">
        © 2026 Cadence. All rights reserved. Owned by Soumyadip
      </footer>
    </div>
  );
};
