import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, X } from 'lucide-react';
import { usePlayer } from '../../context/PlayerContext';
import type { Track } from '../../types';
import { TrackListHeader, TrackRow } from '../TrackRow';

function scoreTrack(t: Track, q: string): number {
  if (!q) return 1;
  const title = t.title.toLowerCase();
  const artist = t.artist.toLowerCase();
  const album = t.album.toLowerCase();
  const genre = (t.genre || '').toLowerCase();
  const lyrics = (t.lyrics || '').toLowerCase();
  const format = t.format.toLowerCase();

  if (title === q) return 120;
  if (title.startsWith(q)) return 100;
  const tIdx = title.indexOf(q);
  if (tIdx >= 0) return Math.max(68, 88 - tIdx);
  if (artist.startsWith(q)) return 64;
  if (artist.includes(q)) return 52;
  if (album.includes(q)) return 38;
  if (genre.includes(q) || format.includes(q)) return 26;
  if (lyrics.includes(q)) return 20;
  return 0;
}

export const SearchView: React.FC = () => {
  const { tracks } = usePlayer();
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();

  const matchingTracks = useMemo(() => {
    if (!q) return tracks;
    return tracks
      .map((t, idx) => ({ t, score: scoreTrack(t, q), idx }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score || a.idx - b.idx)
      .map((item) => item.t);
  }, [tracks, q]);

  return (
    <div className="space-y-7 pb-10">
      <div className="space-y-4">
        <h1 className="font-serif-display text-[48px] leading-none tracking-tight text-[var(--ink)]">
          Search
        </h1>
        <div className="relative max-w-xl">
          <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Songs, artists, albums, formats, or lyrics..."
            className="frosted-glass w-full h-12 pl-11 pr-10 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/88 text-[14.5px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="bouncy-tap absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink)]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <section className="space-y-2">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[var(--ink-muted)]">
            {q ? `Matches (${matchingTracks.length})` : 'Everything in your library'}
          </h2>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)]/75 p-3 shadow-[var(--shadow-xs)] overflow-hidden">
          {matchingTracks.length > 0 && <TrackListHeader />}
          <motion.div layout className="space-y-0.5 relative">
            <AnimatePresence mode="popLayout" initial={false}>
              {matchingTracks.map((t, i) => (
                <motion.div
                  key={t.id}
                  layout="position"
                  initial={{ opacity: 0, scale: 0.94, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.92, y: -6 }}
                  transition={{
                    layout: { type: 'spring', stiffness: 420, damping: 30, mass: 0.72 },
                    opacity: { duration: 0.22, ease: 'easeOut' },
                    scale: { duration: 0.26, ease: [0.22, 1, 0.36, 1] },
                  }}
                >
                  <TrackRow track={t} index={i} list={matchingTracks} />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>

          <AnimatePresence>
            {matchingTracks.length === 0 && (
              <motion.p
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="py-12 text-center text-[13.5px] text-[var(--ink-muted)]"
              >
                No tracks matched &ldquo;{query}&rdquo;.
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </section>
    </div>
  );
};
