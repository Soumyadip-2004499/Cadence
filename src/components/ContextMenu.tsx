import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown,
  Download,
  Heart,
  ListEnd,
  ListMusic,
  ListPlus,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { formatTime } from '../lib/format';
import { BOUNCE_SPRING, POPOVER_SPRING } from '../lib/motion';

const MENU_WIDTH = 244;
const VIEWPORT_MARGIN = 12;
const PLAYER_BAR_CLEARANCE = 96;

interface ComputedPos {
  left: number;
  top?: number;
  bottom?: number;
  openUp: boolean;
}

export const ContextMenu: React.FC = () => {
  const {
    contextMenu,
    setContextMenu,
    playTrack,
    openNowPlaying,
    playNext,
    addToQueue,
    isLiked,
    toggleLike,
    playlists,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    setPendingPlaylistTrackId,
    setCreatePlaylistOpen,
  } = usePlayer();

  const [showPlaylists, setShowPlaylists] = useState(false);
  const [measuredH, setMeasuredH] = useState(290);
  const menuRef = useRef<HTMLDivElement>(null);

  const menuKey = contextMenu
    ? `${contextMenu.track.id}-${contextMenu.playlistId ?? 'lib'}`
    : 'closed';

  useEffect(() => {
    setShowPlaylists(false);
    setMeasuredH(290);
  }, [menuKey]);

  useEffect(() => {
    if (!contextMenu) return;

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-context-menu]') || target?.closest?.('[data-track-menu-btn]')) {
        return;
      }
      setContextMenu(null);
    };

    const onScroll = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target instanceof HTMLElement && target.closest?.('[data-context-menu]')) {
        return;
      }
      setContextMenu(null);
    };

    const onResize = () => setContextMenu(null);

    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [contextMenu, setContextMenu]);

  useLayoutEffect(() => {
    if (!contextMenu || !menuRef.current) return;
    const h = menuRef.current.offsetHeight;
    if (h > 0 && Math.abs(h - measuredH) > 2) {
      setMeasuredH(h);
    }
  }, [contextMenu, showPlaylists, playlists.length, measuredH]);

  const computePosition = (): ComputedPos => {
    if (!contextMenu) return { left: 0, top: 0, openUp: false };

    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const usableBottom = vh - PLAYER_BAR_CLEARANCE;
    const estH = showPlaylists
      ? Math.max(measuredH, 320 + Math.min(playlists.length, 4) * 34)
      : measuredH;

    const anchor = contextMenu.anchorRect;
    const rawLeft = anchor ? anchor.right - MENU_WIDTH : contextMenu.x - MENU_WIDTH + 16;
    const left = Math.max(VIEWPORT_MARGIN, Math.min(rawLeft, vw - MENU_WIDTH - VIEWPORT_MARGIN));

    if (anchor) {
      const spaceBelow = usableBottom - anchor.bottom - 6;
      const spaceAbove = anchor.top - VIEWPORT_MARGIN - 6;
      const openUp = spaceBelow < estH && spaceAbove > spaceBelow;

      if (openUp) {
        const bottom = Math.max(PLAYER_BAR_CLEARANCE, vh - anchor.top + 6);
        return { left, bottom, openUp: true };
      }
      const maxTop = Math.max(VIEWPORT_MARGIN, usableBottom - estH);
      const top = Math.max(VIEWPORT_MARGIN, Math.min(anchor.bottom + 6, maxTop));
      return { left, top, openUp: false };
    }

    const spaceBelow = usableBottom - contextMenu.y - 4;
    const spaceAbove = contextMenu.y - VIEWPORT_MARGIN - 4;
    const openUp = spaceBelow < estH && spaceAbove > spaceBelow;
    if (openUp) {
      const bottom = Math.max(PLAYER_BAR_CLEARANCE, vh - contextMenu.y + 4);
      return { left, bottom, openUp: true };
    }
    const maxTop = Math.max(VIEWPORT_MARGIN, usableBottom - estH);
    const top = Math.max(VIEWPORT_MARGIN, Math.min(contextMenu.y + 4, maxTop));
    return { left, top, openUp: false };
  };

  const pos = computePosition();
  const liked = contextMenu ? isLiked(contextMenu.track.id) : false;

  const content = (
    <AnimatePresence>
      {contextMenu && (
        <motion.div
          key={menuKey}
          ref={menuRef}
          role="menu"
          aria-label={`Options for ${contextMenu.track.title}`}
          data-context-menu="true"
          initial={{ opacity: 0, scale: 0.35, y: pos.openUp ? 12 : -12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.3, y: pos.openUp ? 10 : -10 }}
          transition={POPOVER_SPRING}
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          style={{
            left: pos.left,
            top: pos.top,
            bottom: pos.bottom,
            width: MENU_WIDTH,
            transformOrigin: pos.openUp ? 'bottom right' : 'top right',
            background:
              'linear-gradient(145deg, color-mix(in srgb, var(--bg-surface) 94%, white 6%), color-mix(in srgb, var(--bg-panel) 94%, transparent))',
          }}
          className="frosted-glass fixed z-[95] rounded-2xl border border-[var(--border-strong)] shadow-[var(--shadow-lg)] p-2 text-[13px] select-none"
        >
          {/* Header */}
          <div className="px-2.5 pt-1 pb-2 border-b border-[var(--border)] mb-1.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-semibold text-[var(--ink)] truncate leading-snug">
                {contextMenu.track.title}
              </div>
              <div className="text-[11.5px] text-[var(--ink-muted)] truncate">
                {contextMenu.track.artist}
              </div>
            </div>
            {contextMenu.track.duration > 0 && (
              <span className="shrink-0 font-mono-num text-[10px] text-[var(--ink-muted)] px-1.5 py-0.5 rounded bg-[var(--bg-surface-2)] border border-[var(--border)]">
                {formatTime(contextMenu.track.duration)}
              </span>
            )}
          </div>

          {/* Primary Mobile-Parity Actions */}
          {[
            {
              icon: Play,
              label: 'Play now',
              onClick: () => {
                const { track, list, anchorRect } = contextMenu;
                setContextMenu(null);
                playTrack(track, list);
                openNowPlaying(
                  anchorRect
                    ? {
                        x: anchorRect.left + anchorRect.width / 2,
                        y: anchorRect.top + anchorRect.height / 2,
                      }
                    : undefined
                );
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
              accent: liked,
              label: liked ? 'Remove like' : 'Add to Liked',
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
                type="button"
                role="menuitem"
                initial={{ opacity: 0, x: 6, scale: 0.86 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                transition={{ ...BOUNCE_SPRING, delay: 0.02 + idx * 0.028 }}
                whileHover={{ scale: 1.025, x: 2 }}
                whileTap={{ scale: 0.92 }}
                onClick={item.onClick}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[var(--ink)] font-medium hover:bg-[var(--bg-hover)] text-left"
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    item.accent ? 'text-[var(--accent)] fill-current' : 'text-[var(--ink-secondary)]'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </motion.button>
            );
          })}

          <div className="my-1.5 border-t border-[var(--border)]" />

          {/* Add to Playlist Accordion (with track count + New playlist with this track) */}
          <motion.button
            type="button"
            role="menuitem"
            aria-expanded={showPlaylists}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ ...BOUNCE_SPRING, delay: 0.14 }}
            whileHover={{ scale: 1.02, x: 2 }}
            whileTap={{ scale: 0.93 }}
            onClick={() => setShowPlaylists((v) => !v)}
            className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-[var(--ink)] font-medium hover:bg-[var(--bg-hover)]"
          >
            <span className="flex items-center gap-2.5">
              <Plus className="w-4 h-4 text-[var(--ink-secondary)]" />
              <span>Add to playlist</span>
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-[var(--ink-muted)] transition-transform duration-200 ${
                showPlaylists ? 'rotate-180' : ''
              }`}
            />
          </motion.button>

          <AnimatePresence initial={false}>
            {showPlaylists && (
              <motion.div
                key="pl-accordion"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="mt-1 pl-1.5 pr-1 py-1 space-y-0.5 rounded-xl bg-[var(--bg-surface-2)]/70 border border-[var(--border)] max-h-[172px] overflow-y-auto custom-scroll">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const trackId = contextMenu.track.id;
                      setContextMenu(null);
                      setPendingPlaylistTrackId(trackId);
                      setCreatePlaylistOpen(true);
                    }}
                    className="bouncy-tap w-full flex items-center gap-2 text-left px-2.5 py-1.5 rounded-lg text-[12.5px] font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                  >
                    <Plus className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">New playlist with this track</span>
                  </button>

                  {playlists.length === 0 ? (
                    <div className="px-2.5 py-2 text-[11.5px] text-[var(--ink-muted)] text-center">
                      No playlists yet. Create your first one above.
                    </div>
                  ) : (
                    playlists.map((p) => {
                      const alreadyIn = p.trackIds.includes(contextMenu.track.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            addTrackToPlaylist(p.id, contextMenu.track.id);
                            setContextMenu(null);
                          }}
                          className="bouncy-tap w-full flex items-center justify-between gap-2 text-left px-2.5 py-1.5 rounded-lg text-[12.5px] text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)]"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <ListMusic className="w-3.5 h-3.5 shrink-0 text-[var(--ink-muted)]" />
                            <span className="truncate">{p.name}</span>
                          </span>
                          <span className="font-mono-num text-[10.5px] text-[var(--ink-muted)] shrink-0">
                            {alreadyIn
                              ? 'Added'
                              : `${p.trackIds.length} ${p.trackIds.length === 1 ? 'track' : 'tracks'}`}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Desktop Extra: Download Original */}
          {contextMenu.track.downloadUrl && (
            <motion.a
              role="menuitem"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ ...BOUNCE_SPRING, delay: 0.17 }}
              whileHover={{ scale: 1.02, x: 2 }}
              whileTap={{ scale: 0.93 }}
              href={contextMenu.track.downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setContextMenu(null)}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[var(--ink)] font-medium hover:bg-[var(--bg-hover)]"
            >
              <Download className="w-4 h-4 text-[var(--ink-secondary)] shrink-0" />
              <span>Download original</span>
            </motion.a>
          )}

          {/* Desktop Extra: Remove from current playlist */}
          {contextMenu.playlistId && contextMenu.playlistId !== 'liked' && (
            <motion.button
              type="button"
              role="menuitem"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ ...BOUNCE_SPRING, delay: 0.2 }}
              whileHover={{ scale: 1.02, x: 2 }}
              whileTap={{ scale: 0.93 }}
              onClick={() => {
                removeTrackFromPlaylist(contextMenu.playlistId!, contextMenu.track.id);
                setContextMenu(null);
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[var(--accent)] font-medium hover:bg-[var(--accent-soft)]"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>Remove from playlist</span>
            </motion.button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(content, document.body);
};
