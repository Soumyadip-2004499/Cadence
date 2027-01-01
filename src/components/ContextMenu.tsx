import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Download,
  Heart,
  ListEnd,
  ListPlus,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

export const ContextMenu: React.FC = () => {
  const {
    contextMenu,
    setContextMenu,
    playTrack,
    playNext,
    addToQueue,
    isLiked,
    toggleLike,
    playlists,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    setCreatePlaylistOpen,
  } = usePlayer();

  const [showPlaylists, setShowPlaylists] = useState(false);

  useEffect(() => {
    setShowPlaylists(false);
    if (!contextMenu) return;
    const onDown = () => setContextMenu(null);
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [contextMenu, setContextMenu]);

  if (!contextMenu) return null;

  const { track, playlistId } = contextMenu;
  const liked = isLiked(track.id);
  const menuW = 216;
  const left = Math.min(contextMenu.x, window.innerWidth - menuW - 12);
  const top = Math.min(contextMenu.y, window.innerHeight - 280);

  return (
    <AnimatePresence>
      <motion.div
        key="ctx-menu"
        initial={{ opacity: 0, scale: 0.94, y: -4 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94 }}
        transition={{ duration: 0.14 }}
        onPointerDown={(e) => e.stopPropagation()}
        style={{ left: Math.max(12, left), top: Math.max(12, top), width: menuW }}
        className="fixed z-[70] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-lg)] p-1.5 text-[13px] select-none"
      >
        <div className="px-2.5 py-1.5 border-b border-[var(--border)] mb-1">
          <div className="font-medium text-[var(--ink)] truncate">{track.title}</div>
          <div className="text-[11.5px] text-[var(--ink-muted)] truncate">{track.artist}</div>
        </div>

        <button
          onClick={() => {
            playTrack(track);
            setContextMenu(null);
          }}
          className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[var(--ink)] hover:bg-[var(--bg-hover)]"
        >
          <Play className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
          <span>Play now</span>
        </button>

        <button
          onClick={() => {
            playNext(track);
            setContextMenu(null);
          }}
          className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[var(--ink)] hover:bg-[var(--bg-hover)]"
        >
          <ListPlus className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
          <span>Play next</span>
        </button>

        <button
          onClick={() => {
            addToQueue(track);
            setContextMenu(null);
          }}
          className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[var(--ink)] hover:bg-[var(--bg-hover)]"
        >
          <ListEnd className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
          <span>Add to queue</span>
        </button>

        <button
          onClick={() => {
            toggleLike(track.id);
            setContextMenu(null);
          }}
          className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[var(--ink)] hover:bg-[var(--bg-hover)]"
        >
          <Heart className={`w-3.5 h-3.5 ${liked ? 'text-[var(--accent)] fill-current' : 'text-[var(--ink-muted)]'}`} />
          <span>{liked ? 'Remove like' : 'Save to Liked'}</span>
        </button>

        <div className="my-1 border-t border-[var(--border)]" />

        <button
          onClick={() => setShowPlaylists((v) => !v)}
          className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[var(--ink)] hover:bg-[var(--bg-hover)]"
        >
          <span className="flex items-center gap-2.5">
            <Plus className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
            <span>Add to playlist</span>
          </span>
        </button>

        {showPlaylists && (
          <div className="pl-2 pr-1 py-1 space-y-0.5 max-h-36 overflow-y-auto custom-scroll">
            {playlists.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  addTrackToPlaylist(p.id, track.id);
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1 rounded-md text-[12.5px] text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)] truncate"
              >
                {p.name}
              </button>
            ))}
            <button
              onClick={() => {
                setContextMenu(null);
                setCreatePlaylistOpen(true);
              }}
              className="w-full text-left px-2.5 py-1 rounded-md text-[12.5px] text-[var(--accent)] hover:bg-[var(--accent-soft)]"
            >
              + New playlist
            </button>
          </div>
        )}

        {track.downloadUrl && (
          <a
            href={track.downloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setContextMenu(null)}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[var(--ink)] hover:bg-[var(--bg-hover)]"
          >
            <Download className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
            <span>Download original</span>
          </a>
        )}

        {playlistId && playlistId !== 'liked' && (
          <button
            onClick={() => {
              removeTrackFromPlaylist(playlistId, track.id);
              setContextMenu(null);
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[var(--accent)] hover:bg-[var(--accent-soft)]"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Remove from playlist</span>
          </button>
        )}
      </motion.div>
    </AnimatePresence>
  );
};
