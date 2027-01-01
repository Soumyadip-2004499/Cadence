import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Disc3,
  GripVertical,
  ListMusic,
  Loader2,
  Mic2,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { formatSampleRate, formatTime } from '../lib/format';
import { findActiveLyricIndex, parseLyrics } from '../lib/lrcParser';
import { BOUNCE_SPRING, TAB_GLIDER_SPRING } from '../lib/motion';
import type { NowPlayingSideTab } from '../types';
import { Artwork } from './Artwork';
import { EqualizerPanel } from './EqualizerPanel';

const TABS: Array<{
  id: NowPlayingSideTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'queue', label: 'Queue', icon: ListMusic },
  { id: 'lyrics', label: 'Lyrics', icon: Mic2 },
  { id: 'eq', label: 'EQ', icon: SlidersHorizontal },
];

interface InspectorPanelProps {
  layoutIdPrefix: string;
  onClose?: () => void;
  className?: string;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  layoutIdPrefix,
  onClose,
  className = '',
}) => {
  const {
    nowPlayingTab,
    setNowPlayingTab,
    currentTrack,
    queue,
    queueIndex,
    currentTime,
    settings,
    isLoadingLyrics,
    loadLyricsForTrack,
    playQueueAt,
    removeFromQueue,
    reorderQueue,
    clearUpcomingQueue,
    seekTo,
  } = usePlayer();

  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const activeLyricRef = useRef<HTMLButtonElement | null>(null);

  const parsedLyrics = useMemo(() => parseLyrics(currentTrack?.lyrics), [currentTrack?.lyrics]);
  const activeLyricIdx = useMemo(
    () => (parsedLyrics.synced ? findActiveLyricIndex(parsedLyrics.lines, currentTime) : -1),
    [parsedLyrics, currentTime]
  );

  useEffect(() => {
    if (nowPlayingTab === 'lyrics' && activeLyricIdx >= 0 && activeLyricRef.current) {
      activeLyricRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeLyricIdx, nowPlayingTab]);

  return (
    <div className={`flex flex-col h-full overflow-hidden ${className}`}>
      {/* Header Tabs */}
      <div className="flex items-center justify-between gap-2 px-3.5 h-14 border-b border-[var(--border)] shrink-0">
        <div className="frosted-glass flex items-center gap-0.5 p-0.5 rounded-xl bg-[var(--bg-surface-2)]/85 border border-[var(--border)]">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = nowPlayingTab === t.id;
            return (
              <motion.button
                key={t.id}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.89 }}
                transition={BOUNCE_SPRING}
                onClick={() => setNowPlayingTab(t.id)}
                className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-medium transition-colors ${
                  active ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={`${layoutIdPrefix}-tab-pill`}
                    transition={TAB_GLIDER_SPRING}
                    className="absolute inset-0 rounded-lg bg-[var(--bg-surface)] shadow-[var(--shadow-xs)] border border-[var(--border)]"
                  />
                )}
                <Icon className="relative z-10 w-3.5 h-3.5" />
                <span className="relative z-10">{t.label}</span>
              </motion.button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          {nowPlayingTab === 'queue' && queue.length > 1 && (
            <button
              onClick={clearUpcomingQueue}
              className="bouncy-tap text-[11.5px] font-medium text-[var(--ink-muted)] hover:text-[var(--accent)] px-2 py-1 rounded-md"
            >
              Clear
            </button>
          )}
          {onClose && (
            <button
              onClick={onClose}
              aria-label="Close panel"
              className="bouncy-tap p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Scroll Body */}
      <div className="flex-1 overflow-y-auto custom-scroll p-3.5">
        <AnimatePresence mode="wait">
          {nowPlayingTab === 'queue' && (
            <motion.div
              key="queue-view"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="space-y-1"
            >
              {queue.length === 0 ? (
                <div className="py-20 text-center text-[13px] text-[var(--ink-muted)]">
                  Queue is empty. Play any track to begin listening.
                </div>
              ) : (
                <>
                  <div className="px-2 pb-1.5 text-[10.5px] font-mono-num uppercase tracking-[0.1em] text-[var(--ink-muted)] flex items-center justify-between">
                    <span>Up next</span>
                    <span>Drag to reorder</span>
                  </div>
                  {queue.map((track, idx) => {
                    const active = idx === queueIndex;
                    const isOver = overIdx === idx && dragIdx !== null && dragIdx !== idx;
                    return (
                      <div
                        key={`${track.id}-${idx}`}
                        draggable
                        onDragStart={() => setDragIdx(idx)}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (overIdx !== idx) setOverIdx(idx);
                        }}
                        onDragLeave={() => {
                          if (overIdx === idx) setOverIdx(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (dragIdx !== null && dragIdx !== idx) {
                            reorderQueue(dragIdx, idx);
                          }
                          setDragIdx(null);
                          setOverIdx(null);
                        }}
                        onDragEnd={() => {
                          setDragIdx(null);
                          setOverIdx(null);
                        }}
                        onClick={() => playQueueAt(idx)}
                        role="button"
                        tabIndex={0}
                        className={`group relative flex items-center gap-2.5 px-2 py-2 rounded-xl transition-colors ${
                          active ? 'bg-[var(--bg-active)]' : 'hover:bg-[var(--bg-hover)]'
                        } ${dragIdx === idx ? 'opacity-45' : ''} ${
                          isOver ? 'ring-1 ring-[var(--accent)]' : ''
                        }`}
                      >
                        <GripVertical className="w-3.5 h-3.5 text-[var(--ink-muted)]/40 group-hover:text-[var(--ink-muted)] cursor-grab shrink-0" />
                        <Artwork
                          src={track.artUrl}
                          alt={track.title}
                          gradient={track.artGradient}
                          className="w-10 h-10"
                          rounded="rounded-md"
                        />
                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-[13.5px] font-medium truncate ${
                              active ? 'text-[var(--accent)]' : 'text-[var(--ink)]'
                            }`}
                          >
                            {track.title}
                          </div>
                          <div className="text-[12px] text-[var(--ink-muted)] truncate">
                            {track.artist}
                          </div>
                        </div>
                        <span className="font-mono-num text-[11px] text-[var(--ink-muted)] group-hover:hidden pr-1">
                          {track.duration > 0 ? formatTime(track.duration) : ''}
                        </span>
                        {!active && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              removeFromQueue(idx);
                            }}
                            aria-label="Remove from queue"
                            className="hidden group-hover:flex p-1.5 rounded-full text-[var(--ink-muted)] hover:text-[var(--accent)]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </>
              )}
            </motion.div>
          )}

          {nowPlayingTab === 'lyrics' && (
            <motion.div
              key="lyrics-view"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="h-full"
            >
              {isLoadingLyrics && parsedLyrics.lines.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-6 py-20 text-[var(--ink-muted)] gap-3">
                  <Loader2 className="w-5 h-5 animate-spin text-[var(--accent)]" />
                  <div className="text-[13px] font-medium text-[var(--ink-secondary)]">
                    Fetching lyrics...
                  </div>
                </div>
              ) : parsedLyrics.lines.length > 0 ? (
                <div className="py-2 px-2">
                  <div className="flex items-center justify-between gap-2 pb-4 mb-2 border-b border-[var(--border)]">
                    <span className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                      {parsedLyrics.synced ? 'Synced lyrics · Click line to seek' : 'Plain lyrics'}
                    </span>
                    {currentTrack?.lyricsSource && currentTrack.lyricsSource !== 'none' && (
                      <span className="font-mono-num text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--bg-surface-2)] text-[var(--ink-muted)]">
                        {currentTrack.lyricsSource}
                      </span>
                    )}
                  </div>
                  <div className="space-y-4 py-3">
                    {parsedLyrics.lines.map((line, i) => {
                      const isActive = parsedLyrics.synced && i === activeLyricIdx;
                      return (
                        <button
                          key={`${i}-${line.time}`}
                          ref={isActive ? activeLyricRef : null}
                          disabled={!parsedLyrics.synced}
                          onClick={() => {
                            if (parsedLyrics.synced && line.time >= 0) seekTo(line.time);
                          }}
                          className={`block w-full text-left transition-all duration-300 leading-snug ${
                            isActive
                              ? 'font-serif-display text-[26px] text-[var(--ink)]'
                              : parsedLyrics.synced
                                ? 'text-[17px] text-[var(--ink-muted)] hover:text-[var(--ink-secondary)]'
                                : 'text-[15.5px] text-[var(--ink-secondary)]'
                          }`}
                        >
                          {line.text}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center px-6 py-20 text-[var(--ink-muted)] gap-3">
                  <Disc3 className="w-7 h-7 opacity-40 stroke-[1.5]" />
                  <div className="text-[14px] font-medium text-[var(--ink-secondary)]">
                    {currentTrack ? 'Lyrics not found for this track' : 'Play a track to load lyrics'}
                  </div>
                  {currentTrack && (
                    <button
                      onClick={() => void loadLyricsForTrack(currentTrack, true)}
                      className="mt-1 inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full border border-[var(--border-strong)] text-[12px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)] transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Retry lookup</span>
                    </button>
                  )}
                </div>
              )}
            </motion.div>
          )}

          {nowPlayingTab === 'eq' && (
            <motion.div
              key="eq-view"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="p-1"
            >
              <EqualizerPanel />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Consistent bottom audio telemetry bar */}
      {currentTrack && (
        <div className="px-4 py-2.5 border-t border-[var(--border)] flex items-center justify-between gap-2 font-mono-num text-[10.5px] text-[var(--ink-muted)] shrink-0">
          <span className="truncate">
            {currentTrack.format}
            {currentTrack.sampleRate ? ` · ${formatSampleRate(currentTrack.sampleRate)}` : ''}
            {currentTrack.bitrate ? ` · ${currentTrack.bitrate} kbps` : ''}
          </span>
          <span className="shrink-0">
            {settings.eqEnabled ? 'EQ ON' : 'EQ FLAT'}
          </span>
        </div>
      )}
    </div>
  );
};
