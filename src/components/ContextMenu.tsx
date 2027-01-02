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
import { BOUNCE_SPRING, POPOVER_SPRING } from '../lib/motion';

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

  const menuW = 224;
  const openUp = contextMenu ? contextMenu.y + 280 > window.innerHeight : false;
  const left = contextMenu
    ? Math.max(12, Math.min(contextMenu.x - menuW + 16, window.innerWidth - menuW - 12))
    : 0;
  const top = contextMenu
    ? openUp
      ? Math.max(12, contextMenu.y - 260)
      : Math.max(12, contextMenu.y - 6)
    : 0;

  return (
    <AnimatePresence>
      {contextMenu && (
        <motion.div
          key="ctx-menu"
          initial={{ opacity: 0, scale: 0.35, y: openUp ? 12 : -12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.3, y: openUp ? 10 : -10 }}
          transition={POPOVER_SPRING}
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            left,
            top,
            width: menuW,
            transformOrigin: openUp ? 'bottom right' : 'top right',
          }}
          className="frosted-glass fixed z-[70] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/92 shadow-[var(--shadow-lg)] p-1.5 text-[13px] select-none"
        >
          <div className="px-2.5 py-1.5 border-b border-[var(--border)] mb-1">
            <div className="font-medium text-[var(--ink)] truncate">{contextMenu.track.title}</div>
            <div className="text-[11.5px] text-[var(--ink-muted)] truncate">{contextMenu.track.artist}</div>
          </div>

          {[
            {
              icon: Play,
              label: 'Play now',
              onClick: () => {
                playTrack(contextMenu.track);
                setContextMenu(null);
              },
            },
            {
              icon: ListPlus,
              label: 'Play next',
              onClick: () => {
                playNext(contextMenu.track);
                setContextMenu(null);
              },
            },
            {
              icon: ListEnd,
              label: 'Add to queue',
              onClick: () => {
                addToQueue(contextMenu.track);
                setContextMenu(null);
              },
            },
            {
              icon: Heart,
              accent: isLiked(contextMenu.track.id),
              label: isLiked(contextMenu.track.id) ? 'Remove like' : 'Save to Liked',
              onClick: () => {
                toggleLike(contextMenu.track.id);
                setContextMenu(null);
              },
            },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.button
                key={item.label}
                initial={{ opacity: 0, x: 6, scale: 0.85 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ ...BOUNCE_SPRING, delay: 0.025 + idx * 0.032 }}
                whileHover={{ scale: 1.03, x: 2 }}
                whileTap={{ scale: 0.91 }}
                onClick={item.onClick}
                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-[var(--ink)] hover:bg-[var(--bg-hover)]"
              >
                <Icon
                  className={`w-3.5 h-3.5 ${
                    item.accent ? 'text-[var(--accent)] fill-current' : 'text-[var(--ink-muted)]'
                  }`}
                />
                <span>{item.label}</span>
              </motion.button>
            );
          })}

          <div className="my-1 border-t border-[var(--border)]" />

          <motion.button
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ ...BOUNCE_SPRING, delay: 0.16 }}
            whileHover={{ scale: 1.025 }}
            whileTap={{ scale: 0.92 }}
            onClick={() => setShowPlaylists((v) => !v)}
            className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-[var(--ink)] hover:bg-[var(--bg-hover)]"
          >
            <span className="flex items-center gap-2.5">
              <Plus className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
              <span>Add to playlist</span>
            </span>
          </motion.button>

          {showPlaylists && (
            <div className="pl-2 pr-1 py-1 space-y-0.5 max-h-36 overflow-y-auto custom-scroll">
              {playlists.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    addTrackToPlaylist(p.id, contextMenu.track.id);
                    setContextMenu(null);
                  }}
                  className="bouncy-tap w-full text-left px-2.5 py-1 rounded-md text-[12.5px] text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)] truncate"
                >
                  {p.name}
                </button>
              ))}
              <button
                onClick={() => {
                  setContextMenu(null);
                  setCreatePlaylistOpen(true);
                }}
                className="bouncy-tap w-full text-left px-2.5 py-1 rounded-md text-[12.5px] text-[var(--accent)] hover:bg-[var(--accent-soft)]"
              >
                + New playlist
              </button>
            </div>
          )}

          {contextMenu.track.downloadUrl && (
            <motion.a
              initial={{ opacity: 0, scale: 0.88 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ ...BOUNCE_SPRING, delay: 0.19 }}
              whileHover={{ scale: 1.025 }}
              whileTap={{ scale: 0.92 }}
              href={contextMenu.track.downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setContextMenu(null)}
              className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-[var(--ink)] hover:bg-[var(--bg-hover)]"
            >
              <Download className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
              <span>Download original</span>
            </motion.a>
          )}

          {contextMenu.playlistId && contextMenu.playlistId !== 'liked' && (
            <motion.button
              whileHover={{ scale: 1.025 }}
              whileTap={{ scale: 0.92 }}
              onClick={() => {
                removeTrackFromPlaylist(contextMenu.playlistId!, contextMenu.track.id);
                setContextMenu(null);
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-[var(--accent)] hover:bg-[var(--accent-soft)]"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove from playlist</span>
            </motion.button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
