import React from 'react';
import { Clock, Heart, MoreHorizontal, Play } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { formatTime } from '../lib/format';
import type { Track } from '../types';
import { Artwork } from './Artwork';

export const TrackListHeader: React.FC<{ showAlbum?: boolean; compact?: boolean }> = ({
  showAlbum = true,
  compact = false,
}) => (
  <div
    className={`grid items-center gap-3 px-3 pb-2 mb-1 border-b border-[var(--border)] text-[10.5px] font-mono-num uppercase tracking-[0.1em] text-[var(--ink-muted)] select-none ${
      showAlbum
        ? 'grid-cols-[32px_minmax(0,1.5fr)_minmax(0,1fr)_72px_58px_68px]'
        : compact
          ? 'grid-cols-[28px_minmax(0,1fr)_54px_60px]'
          : 'grid-cols-[32px_minmax(0,1fr)_72px_58px_68px]'
    }`}
  >
    <span className="text-center">#</span>
    <span>Title</span>
    {showAlbum && <span>Album</span>}
    {!compact && <span>Format</span>}
    <span className="flex justify-end">
      <Clock className="w-3.5 h-3.5" />
    </span>
    <span />
  </div>
);

interface TrackRowProps {
  track: Track;
  index: number;
  list?: Track[];
  showArt?: boolean;
  showAlbum?: boolean;
  compact?: boolean;
  playlistId?: string;
}

export const TrackRow: React.FC<TrackRowProps> = ({
  track,
  index,
  list,
  showArt = true,
  showAlbum = true,
  compact = false,
  playlistId,
}) => {
  const {
    currentTrack,
    isPlaying,
    playTrack,
    openNowPlaying,
    isLiked,
    toggleLike,
    contextMenu,
    setContextMenu,
  } = usePlayer();

  const isActive = currentTrack?.id === track.id;
  const liked = isLiked(track.id);
  const menuOpen =
    contextMenu?.track.id === track.id && contextMenu?.playlistId === playlistId;

  const handleRowClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isActive) {
      // Expand directly from this clicked song row into fullscreen Now Playing
      openNowPlaying(e.currentTarget);
    } else {
      playTrack(track, list);
    }
  };

  const openMenuFromButton = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (menuOpen) {
      setContextMenu(null);
      return;
    }
    const r = e.currentTarget.getBoundingClientRect();
    setContextMenu({
      x: r.right,
      y: r.bottom,
      anchorRect: {
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      },
      track,
      list,
      playlistId,
    });
  };

  const openMenuFromContext = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      track,
      list,
      playlistId,
    });
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleRowClick}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (isActive) openNowPlaying(e.currentTarget);
          else playTrack(track, list);
        }
      }}
      onContextMenu={openMenuFromContext}
      className={`bouncy-card group grid items-center gap-3 px-3 py-2 rounded-xl select-none ${
        showAlbum
          ? 'grid-cols-[32px_minmax(0,1.5fr)_minmax(0,1fr)_72px_58px_68px]'
          : compact
            ? 'grid-cols-[28px_minmax(0,1fr)_54px_60px]'
            : 'grid-cols-[32px_minmax(0,1fr)_72px_58px_68px]'
      } ${isActive ? 'bg-[var(--bg-active)]' : 'hover:bg-[var(--bg-hover)]'}`}
    >
      {/* Index / Playing Bars / Play Icon */}
      <div className="flex items-center justify-center w-8 h-8">
        {isActive ? (
          <div className="flex items-end gap-[2.5px] h-3.5" aria-hidden="true">
            <span
              className={`w-[2.5px] rounded-full bg-[var(--accent)] eq-bar-1 ${
                !isPlaying ? 'eq-paused' : ''
              }`}
            />
            <span
              className={`w-[2.5px] rounded-full bg-[var(--accent)] eq-bar-2 ${
                !isPlaying ? 'eq-paused' : ''
              }`}
            />
            <span
              className={`w-[2.5px] rounded-full bg-[var(--accent)] eq-bar-3 ${
                !isPlaying ? 'eq-paused' : ''
              }`}
            />
          </div>
        ) : (
          <>
            <span className="font-mono-num text-[12px] text-[var(--ink-muted)] group-hover:hidden">
              {String(index + 1).padStart(2, '0')}
            </span>
            <Play className="hidden group-hover:block w-3.5 h-3.5 fill-current text-[var(--ink)]" />
          </>
        )}
      </div>

      {/* Title + Artist */}
      <div className="flex items-center gap-3 min-w-0">
        {showArt && (
          <Artwork
            src={track.artUrl}
            alt={track.title}
            gradient={track.artGradient}
            className="w-10 h-10"
            rounded="rounded-md"
          />
        )}
        <div className="min-w-0">
          <div
            className={`text-[14px] font-medium truncate leading-snug ${
              isActive ? 'text-[var(--accent)]' : 'text-[var(--ink)]'
            }`}
          >
            {track.title}
          </div>
          <div className="text-[12.5px] text-[var(--ink-secondary)] truncate">{track.artist}</div>
        </div>
      </div>

      {/* Album */}
      {showAlbum && (
        <div className="text-[13px] text-[var(--ink-muted)] truncate pr-2">{track.album}</div>
      )}

      {/* Format */}
      {!compact && (
        <div>
          <span className="font-mono-num text-[10px] tracking-wider px-1.5 py-0.5 rounded bg-[var(--bg-surface-2)] border border-[var(--border)] text-[var(--ink-muted)]">
            {track.format}
          </span>
        </div>
      )}

      {/* Duration */}
      <div className="text-right font-mono-num text-[12px] text-[var(--ink-muted)]">
        {track.duration > 0 ? formatTime(track.duration) : '—:—'}
      </div>

      {/* Actions */}
      <div
        className="flex items-center justify-end gap-1"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleLike(track.id);
          }}
          aria-label={liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
          className={`bouncy-tap p-1.5 rounded-full transition-opacity ${
            liked
              ? 'text-[var(--accent)] opacity-100'
              : 'text-[var(--ink-muted)] opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-[var(--ink)]'
          }`}
        >
          <Heart className={`w-4 h-4 stroke-[1.75] ${liked ? 'fill-current' : ''}`} />
        </button>
        <button
          type="button"
          data-track-menu-btn={track.id}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label="Track options"
          onClick={openMenuFromButton}
          className={`bouncy-tap p-1.5 rounded-full transition-opacity ${
            menuOpen
              ? 'opacity-100 text-[var(--ink)] bg-[var(--bg-active)]'
              : 'text-[var(--ink-muted)] opacity-60 group-hover:opacity-100 focus-visible:opacity-100 hover:text-[var(--ink)] hover:bg-[var(--bg-active)]'
          }`}
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
