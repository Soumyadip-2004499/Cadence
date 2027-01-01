import React, { useMemo } from 'react';
import { Heart, ListMusic, Play, Plus, Shuffle, Trash2 } from 'lucide-react';
import { usePlayer } from '../../context/PlayerContext';
import { Artwork } from '../Artwork';
import { TrackListHeader, TrackRow } from '../TrackRow';

export const PlaylistsView: React.FC = () => {
  const {
    playlists,
    tracks,
    likedIds,
    selectedPlaylistId,
    openPlaylist,
    setCreatePlaylistOpen,
    deletePlaylist,
    updatePlaylist,
    playTrack,
  } = usePlayer();

  const trackMap = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);

  const likedTracks = useMemo(
    () => likedIds.map((id) => trackMap.get(id)).filter((t): t is NonNullable<typeof t> => Boolean(t)),
    [likedIds, trackMap]
  );

  const activePlaylist = useMemo(() => {
    if (selectedPlaylistId === 'liked') {
      return {
        id: 'liked',
        name: 'Liked Songs',
        description: 'Tracks you saved while listening.',
        tracks: likedTracks,
        isSystem: true,
      };
    }
    const found = playlists.find((p) => p.id === selectedPlaylistId);
    if (!found) return null;
    return {
      id: found.id,
      name: found.name,
      description: found.description,
      tracks: found.trackIds
        .map((id) => trackMap.get(id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t)),
      isSystem: false,
    };
  }, [selectedPlaylistId, playlists, likedTracks, trackMap]);

  return (
    <div className="space-y-8 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif-display text-[40px] sm:text-[48px] leading-none tracking-tight text-[var(--ink)]">
            Playlists
          </h1>
          <p className="font-mono-num text-[12px] text-[var(--ink-muted)] mt-2">
            {playlists.length + 1} collections
          </p>
        </div>

        <button
          onClick={() => setCreatePlaylistOpen(true)}
          className="bouncy-btn h-9 px-4 rounded-full bg-[var(--ink)] text-[var(--ink-inverse)] text-[13px] font-medium inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New playlist</span>
        </button>
      </div>

      {/* Selector cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        <button
          onClick={() => openPlaylist('liked')}
          className={`bouncy-card frosted-glass p-4 rounded-2xl border text-left space-y-3 ${
            selectedPlaylistId === 'liked'
              ? 'border-[var(--accent)]/50 bg-[var(--bg-surface)] shadow-[var(--shadow-xs)]'
              : 'border-[var(--border)] bg-[var(--bg-surface)]/65 hover:bg-[var(--bg-surface)]'
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
            <Heart className="w-5 h-5 fill-current" />
          </div>
          <div>
            <div className="text-[14.5px] font-semibold text-[var(--ink)]">Liked Songs</div>
            <div className="font-mono-num text-[11.5px] text-[var(--ink-muted)]">
              {likedTracks.length} {likedTracks.length === 1 ? 'track' : 'tracks'}
            </div>
          </div>
        </button>

        {playlists.map((pl) => {
          const firstTrack = pl.trackIds.map((id) => trackMap.get(id)).find(Boolean);
          const active = selectedPlaylistId === pl.id;
          return (
            <button
              key={pl.id}
              onClick={() => openPlaylist(pl.id)}
              className={`bouncy-card frosted-glass p-4 rounded-2xl border text-left space-y-3 ${
                active
                  ? 'border-[var(--accent)]/50 bg-[var(--bg-surface)] shadow-[var(--shadow-xs)]'
                  : 'border-[var(--border)] bg-[var(--bg-surface)]/65 hover:bg-[var(--bg-surface)]'
              }`}
            >
              {firstTrack ? (
                <Artwork
                  src={firstTrack.artUrl}
                  alt={pl.name}
                  gradient={firstTrack.artGradient}
                  className="w-11 h-11"
                  rounded="rounded-xl"
                />
              ) : (
                <div className="w-11 h-11 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border)] flex items-center justify-center text-[var(--ink-muted)]">
                  <ListMusic className="w-5 h-5 stroke-[1.6]" />
                </div>
              )}
              <div>
                <div className="text-[14.5px] font-semibold text-[var(--ink)] truncate">{pl.name}</div>
                <div className="font-mono-num text-[11.5px] text-[var(--ink-muted)]">
                  {pl.trackIds.length} {pl.trackIds.length === 1 ? 'track' : 'tracks'}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Playlist Detail */}
      {activePlaylist && (
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5 shadow-[var(--shadow-xs)]">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[var(--border)] pb-4">
            <div className="min-w-0 flex-1 space-y-1">
              {activePlaylist.isSystem ? (
                <h2 className="font-serif-display text-[32px] leading-tight text-[var(--ink)]">
                  {activePlaylist.name}
                </h2>
              ) : (
                <input
                  value={activePlaylist.name}
                  onChange={(e) => updatePlaylist(activePlaylist.id, { name: e.target.value })}
                  className="w-full bg-transparent font-serif-display text-[32px] leading-tight text-[var(--ink)] focus:outline-none"
                />
              )}
              <p className="text-[13px] text-[var(--ink-secondary)]">
                {activePlaylist.description || `${activePlaylist.tracks.length} tracks`}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {activePlaylist.tracks.length > 0 && (
                <>
                  <button
                    onClick={() => playTrack(activePlaylist.tracks[0], activePlaylist.tracks)}
                    className="h-9 px-4 rounded-full bg-[var(--ink)] text-[var(--ink-inverse)] text-[12.5px] font-medium inline-flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Play</span>
                  </button>
                  <button
                    onClick={() => {
                      const shuf = [...activePlaylist.tracks].sort(() => Math.random() - 0.5);
                      playTrack(shuf[0], shuf);
                    }}
                    className="h-9 w-9 rounded-full border border-[var(--border-strong)] inline-flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
              {!activePlaylist.isSystem && (
                <button
                  onClick={() => deletePlaylist(activePlaylist.id)}
                  title="Delete playlist"
                  className="h-9 w-9 rounded-full border border-[var(--border-strong)] inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--accent)]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {activePlaylist.tracks.length > 0 ? (
            <div>
              <TrackListHeader />
              <div className="space-y-0.5">
                {activePlaylist.tracks.map((track, idx) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    index={idx}
                    list={activePlaylist.tracks}
                    playlistId={activePlaylist.id}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-[13px] text-[var(--ink-muted)]">
              No tracks saved here yet. Click the heart or &hellip; menu on any song to add it.
            </div>
          )}
        </section>
      )}
    </div>
  );
};
