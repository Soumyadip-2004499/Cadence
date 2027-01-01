import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { usePlayer } from '../../context/PlayerContext';
import { TrackListHeader, TrackRow } from '../TrackRow';

export const SearchView: React.FC = () => {
  const { tracks } = usePlayer();
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();

  const matchingTracks = useMemo(() => {
    if (!q) return tracks;
    return tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q) ||
        (t.genre && t.genre.toLowerCase().includes(q)) ||
        (t.lyrics && t.lyrics.toLowerCase().includes(q)) ||
        t.format.toLowerCase().includes(q)
    );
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
            className="w-full h-12 pl-11 pr-10 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[14.5px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] shadow-[var(--shadow-xs)] focus:outline-none focus:border-[var(--accent)] transition-colors"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink)]"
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
        {matchingTracks.length > 0 ? (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)]/75 p-3 shadow-[var(--shadow-xs)]">
            <TrackListHeader />
            <div className="space-y-0.5">
              {matchingTracks.map((t, i) => (
                <TrackRow key={t.id} track={t} index={i} list={matchingTracks} />
              ))}
            </div>
          </div>
        ) : (
          <p className="py-12 text-center text-[13.5px] text-[var(--ink-muted)]">
            No tracks matched &ldquo;{query}&rdquo;.
          </p>
        )}
      </section>
    </div>
  );
};
