import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown,
  Heart,
  Loader2,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { formatSampleRate, formatTime } from '../lib/format';
import {
  BOUNCE_SPRING,
  getPlayerDockOrigin,
  POPOVER_SPRING,
  SHEET_CLOSE_TRANSITION,
  SHEET_OPEN_TRANSITION,
  TAB_GLIDER_SPRING,
} from '../lib/motion';
import type { PlayerArtMode } from '../types';
import { Artwork } from './Artwork';
import { InspectorPanel } from './InspectorPanel';
import { ShootingStarBar } from './ShootingStarBar';
import { ThemeToggleButton } from './ThemeToggleButton';
import { Visualizer } from './Visualizer';

const ART_MODES: Array<{ id: PlayerArtMode; label: string }> = [
  { id: 'sleeve', label: 'Sleeve' },
  { id: 'vinyl', label: 'Vinyl' },
  { id: 'spectrum', label: 'Spectrum' },
];

const TIMER_OPTIONS = [10, 20, 30, 40, 50];

export const NowPlayingSheet: React.FC = () => {
  const {
    nowPlayingOpen,
    nowPlayingOrigin,
    minimizeNowPlaying,
    artMode,
    setArtMode,
    currentTrack,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    bufferedEnd,
    volume,
    isMuted,
    shuffle,
    repeat,
    showRemainingTime,
    toggleShowRemainingTime,
    dynamicRgb,
    sleepTimerEnd,
    setSleepTimer,
    togglePlayPause,
    nextTrack,
    prevTrack,
    seekTo,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    isLiked,
    toggleLike,
  } = usePlayer();

  const [vizStyle, setVizStyle] = useState<'bars' | 'wave'>('bars');
  const [sleepMenuOpen, setSleepMenuOpen] = useState(false);
  const [customTimerOpen, setCustomTimerOpen] = useState(false);
  const [customMinutes, setCustomMinutes] = useState('');
  const [timerBounceKey, setTimerBounceKey] = useState(0);
  const [modeCapsulePulse, setModeCapsulePulse] = useState(0);
  const [isMorphing, setIsMorphing] = useState(false);

  // Cache origin offsets ONLY when open state changes so audio timeupdate ticks never trigger layout reflow
  const offsetsRef = useRef({ openOx: -580, openOy: 400, closeOx: -580, closeOy: 400 });
  const prevOpenRef = useRef(false);

  if (nowPlayingOpen !== prevOpenRef.current) {
    prevOpenRef.current = nowPlayingOpen;
    if (typeof window !== 'undefined') {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const dockPt = getPlayerDockOrigin();
      const openPt = nowPlayingOrigin || dockPt;
      offsetsRef.current = {
        openOx: Math.round(openPt.x - vw / 2),
        openOy: Math.round(openPt.y - vh / 2),
        closeOx: Math.round(dockPt.x - vw / 2),
        closeOy: Math.round(dockPt.y - vh / 2),
      };
    }
  }

  useEffect(() => {
    if (!nowPlayingOpen) {
      setSleepMenuOpen(false);
      setCustomTimerOpen(false);
    }
  }, [nowPlayingOpen]);

  const effectiveVol = isMuted ? 0 : volume;
  const volPct = Math.round(effectiveVol * 100);
  const liked = currentTrack ? isLiked(currentTrack.id) : false;

  const sleepMinutesLeft = sleepTimerEnd
    ? Math.max(1, Math.ceil((sleepTimerEnd - Date.now()) / 60000))
    : null;

  const { openOx, openOy, closeOx, closeOy } = offsetsRef.current;

  const handleToggleTimer = () => {
    setTimerBounceKey((k) => k + 1);
    setSleepMenuOpen((o) => !o);
  };

  const handleSelectTimer = (minutes: number | null) => {
    setSleepTimer(minutes);
    setSleepMenuOpen(false);
    // Celebrate selection as the pills fly back into the Timer button
    window.setTimeout(() => {
      setTimerBounceKey((k) => k + 1);
    }, 120);
  };

  return (
    <AnimatePresence>
      {nowPlayingOpen && currentTrack && (
        <motion.div
          key="now-playing-scrim"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.24, ease: 'easeOut' } }}
          exit={{ opacity: 0, transition: { duration: 0.32, ease: [0.32, 0.04, 0.24, 1] } }}
          className="fixed inset-0 z-50 bg-[var(--bg)]/60"
        >
          <motion.div
            key="now-playing-studio"
            initial={{
              x: openOx,
              y: openOy,
              scale: 0.22,
              opacity: 0,
            }}
            animate={{
              x: 0,
              y: 0,
              scale: 1,
              opacity: 1,
              transition: SHEET_OPEN_TRANSITION,
            }}
            exit={{
              x: closeOx,
              y: closeOy,
              scale: 0.16,
              opacity: 0,
              transition: SHEET_CLOSE_TRANSITION,
            }}
            onAnimationStart={() => setIsMorphing(true)}
            onAnimationComplete={() => setIsMorphing(false)}
            style={{
              transformOrigin: 'center center',
              willChange: 'transform, opacity',
            }}
            className={`np-sheet-layer fixed inset-0 flex flex-col bg-[var(--bg)] overflow-hidden ${
              isMorphing ? 'np-morphing' : ''
            }`}
          >
          {/* Ambient sleeve tint wash */}
          <div
            className="pointer-events-none absolute inset-0 transition-all duration-1000 ease-out"
            style={{
              background: `
                radial-gradient(ellipse 68% 58% at 28% 36%, rgba(${dynamicRgb}, 0.22) 0%, transparent 72%),
                radial-gradient(ellipse 48% 42% at 86% 85%, rgba(${dynamicRgb}, 0.1) 0%, transparent 70%)
              `,
            }}
          />

          {/* TOP BAR */}
          <header className="relative z-20 flex items-center justify-between px-7 h-16 border-b border-[var(--border)] bg-[var(--bg)]/55 frosted-glass shrink-0">
            <div className="flex items-center gap-3 min-w-[200px]">
              <motion.button
                whileHover={{ scale: 1.04, y: -1 }}
                whileTap={{ scale: 0.9 }}
                transition={BOUNCE_SPRING}
                onClick={minimizeNowPlaying}
                aria-label="Minimize Now Playing"
                title="Minimize to bottom-left player (Esc / F)"
                className="frosted-glass h-9 px-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-surface)]/80 text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:border-[var(--border-strong)] text-[12.5px] font-medium transition-colors"
              >
                <ChevronDown className="w-4 h-4 stroke-[1.8]" />
                <span>Minimize</span>
              </motion.button>
            </div>

            {/* Stage Mode Switcher — Bouncy ColorOS 17 Capsule + Tab Glider */}
            <div
              key={`np-cap-${modeCapsulePulse}`}
              className={`frosted-glass relative flex items-center p-1 rounded-full border border-[var(--border)] bg-[var(--bg-surface)]/78 ${
                modeCapsulePulse > 0 ? 'capsule-pulse' : ''
              }`}
            >
              {ART_MODES.map((m) => {
                const active = artMode === m.id;
                return (
                  <motion.button
                    key={m.id}
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.9 }}
                    transition={BOUNCE_SPRING}
                    onClick={() => {
                      setArtMode(m.id);
                      setModeCapsulePulse((p) => p + 1);
                    }}
                    className={`relative px-4 py-1 rounded-full text-[12.5px] font-medium transition-colors ${
                      active ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="art-mode-pill"
                        transition={TAB_GLIDER_SPRING}
                        className="absolute inset-0 rounded-full bg-[var(--bg-surface-2)] border border-[var(--border)] shadow-[var(--shadow-xs)]"
                      />
                    )}
                    <span className="relative z-10">{m.label}</span>
                  </motion.button>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-2 min-w-[200px]">
              <ThemeToggleButton compact />
            </div>
          </header>

          {/* MAIN DESKTOP TWO-COLUMN STUDIO LAYOUT */}
          <div className="relative z-10 flex-1 min-h-0 grid grid-cols-[minmax(0,1fr)_396px]">
            {/* LEFT STAGE: Artwork / Turntable Plinth / Spectrum + Transport */}
            <div className="flex flex-col items-center justify-center px-10 py-6 gap-7 overflow-hidden">
              {/* Visual Stage */}
              <div className="relative w-full max-w-[540px] h-[min(390px,46vh)] flex items-center justify-center">
                {artMode === 'sleeve' && (
                  <motion.div
                    key="stage-sleeve"
                    initial={{ opacity: 0, scale: 0.88, y: 10 }}
                    animate={{ opacity: 1, scale: isPlaying ? 1 : 0.96, y: 0 }}
                    transition={BOUNCE_SPRING}
                    className="h-full aspect-square max-h-[380px]"
                  >
                    <Artwork
                      key={currentTrack.id}
                      src={currentTrack.artUrl}
                      alt={currentTrack.title}
                      gradient={currentTrack.artGradient}
                      className="w-full h-full shadow-[var(--shadow-art)]"
                      rounded="rounded-2xl"
                      showMonogram
                    />
                  </motion.div>
                )}

                {artMode === 'vinyl' && (
                  <motion.div
                    key="stage-vinyl"
                    initial={{ opacity: 0, scale: 0.88, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={BOUNCE_SPRING}
                    className="turntable-plinth relative h-full aspect-[1.22/1] max-h-[360px] rounded-2xl p-5 flex items-center justify-start"
                  >
                    {/* Recessed circular platter well */}
                    <div className="turntable-well relative h-full aspect-square rounded-full flex items-center justify-center p-2">
                      <div className="relative w-full h-full rounded-full vinyl-disc flex items-center justify-center">
                        <div
                          className={`w-full h-full rounded-full flex items-center justify-center vinyl-spin ${
                            !isPlaying ? 'paused' : ''
                          }`}
                        >
                          <div className="w-[39%] aspect-square rounded-full overflow-hidden ring-2 ring-black/60 shadow-inner">
                            <Artwork
                              key={`label-${currentTrack.id}`}
                              src={currentTrack.artUrl}
                              alt={currentTrack.title}
                              gradient={currentTrack.artGradient}
                              className="w-full h-full"
                              rounded="rounded-full"
                            />
                          </div>
                          <span className="absolute w-3.5 h-3.5 rounded-full bg-[var(--plinth-bg)] border border-black/50 shadow-inner" />
                        </div>
                      </div>
                    </div>

                    {/* Subtle power / strobe LED indicator */}
                    <span
                      className={`absolute bottom-4 left-5 w-1.5 h-1.5 rounded-full transition-colors duration-500 ${
                        isPlaying
                          ? 'bg-[var(--accent)] shadow-[0_0_8px_var(--accent)]'
                          : 'bg-[var(--ink-muted)]/40'
                      }`}
                    />
                    <span className="absolute bottom-3.5 left-9 font-mono-num text-[9px] tracking-[0.16em] uppercase text-[var(--ink-muted)]">
                      33⅓ RPM
                    </span>

                    {/* Gimbal-mounted brushed aluminum tonearm tracking grooves smoothly */}
                    <div className="pointer-events-none absolute top-6 right-7 w-12 h-12 rounded-full bg-[var(--bg-surface-3)] border border-[var(--border-strong)] shadow-md">
                      <div className="absolute inset-0 m-auto w-4 h-4 rounded-full bg-[var(--ink-muted)]/55 border border-black/25 z-10" />

                      <motion.div
                        initial={false}
                        animate={{
                          rotate: isPlaying
                            ? 19 + (duration > 0 ? Math.min(1, currentTime / duration) * 12 : 0)
                            : -6,
                        }}
                        transition={{ type: 'spring', stiffness: 75, damping: 18 }}
                        style={{
                          position: 'absolute',
                          left: '50%',
                          top: '50%',
                          width: 0,
                          height: 0,
                          transformOrigin: '0 0',
                        }}
                      >
                        <div className="absolute -left-[9px] -top-[28px] w-[18px] h-[20px] rounded-[3px] bg-[var(--ink-muted)] border border-black/25 shadow-sm" />
                        <div className="absolute -left-[1.75px] top-0 w-[3.5px] h-[196px] rounded-full bg-gradient-to-b from-[#d4d2cc] via-[#a7a49e] to-[#87847f] dark:from-[#9d9a94] dark:to-[#63605b] shadow-sm" />
                        <div
                          className="absolute -left-[7px] top-[190px] w-[14px] h-[24px] rounded-[3px] bg-[var(--accent)] shadow-md origin-top"
                          style={{ transform: 'rotate(20deg)' }}
                        />
                      </motion.div>
                    </div>
                  </motion.div>
                )}

                {artMode === 'spectrum' && (
                  <motion.div
                    key="stage-spectrum"
                    initial={{ opacity: 0, scale: 0.9, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={BOUNCE_SPRING}
                    className="w-full max-w-[540px] flex flex-col items-center justify-center gap-6"
                  >
                    <div className="flex items-center gap-5 w-full justify-center">
                      <Artwork
                        key={`spec-${currentTrack.id}`}
                        src={currentTrack.artUrl}
                        alt={currentTrack.title}
                        gradient={currentTrack.artGradient}
                        className="w-28 h-28 shadow-[var(--shadow-art)]"
                        rounded="rounded-2xl"
                      />
                      <div className="space-y-2.5">
                        <div className="frosted-glass inline-flex items-center p-0.5 rounded-full border border-[var(--border)] bg-[var(--bg-surface)]/80">
                          {(['bars', 'wave'] as const).map((style) => (
                            <motion.button
                              key={style}
                              whileHover={{ scale: 1.06 }}
                              whileTap={{ scale: 0.88 }}
                              transition={BOUNCE_SPRING}
                              onClick={() => setVizStyle(style)}
                              className={`relative px-3 py-1 rounded-full text-[11.5px] font-medium capitalize transition-colors ${
                                vizStyle === style
                                  ? 'text-[var(--ink-inverse)]'
                                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                              }`}
                            >
                              {vizStyle === style && (
                                <motion.span
                                  layoutId="viz-style-pill"
                                  transition={TAB_GLIDER_SPRING}
                                  className="absolute inset-0 rounded-full bg-[var(--ink)]"
                                />
                              )}
                              <span className="relative z-10">
                                {style === 'bars' ? 'Bars' : 'Waveform'}
                              </span>
                            </motion.button>
                          ))}
                        </div>
                        <div className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                          {currentTrack.sampleRate ? `${formatSampleRate(currentTrack.sampleRate)} · ` : ''}
                          {currentTrack.format}
                          {currentTrack.lossless ? ' Lossless' : ''}
                        </div>
                      </div>
                    </div>

                    <div className="frosted-glass w-full rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)]/45 px-6 py-4">
                      <Visualizer
                        isPlaying={isPlaying}
                        rgb={dynamicRgb}
                        mode={vizStyle}
                        className="w-full h-[156px]"
                      />
                    </div>
                  </motion.div>
                )}
              </div>

              {/* Track Title & Transport Console */}
              <div className="w-full max-w-[520px] space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="font-serif-display text-[38px] leading-[1.06] tracking-tight text-[var(--ink)] truncate">
                      {currentTrack.title}
                    </h2>
                    <p className="text-[14.5px] text-[var(--ink-secondary)] mt-1 truncate">
                      {currentTrack.artist}
                      {currentTrack.album ? ` · ${currentTrack.album}` : ''}
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      <span className="font-mono-num text-[10.5px] tracking-wider px-2 py-0.5 rounded-full bg-[var(--bg-surface)]/80 border border-[var(--border)] text-[var(--ink-muted)]">
                        {currentTrack.format}
                        {currentTrack.sampleRate ? ` · ${formatSampleRate(currentTrack.sampleRate)}` : ''}
                        {currentTrack.bitrate ? ` · ${currentTrack.bitrate} kbps` : ''}
                      </span>
                      <span className="font-mono-num text-[10.5px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-[var(--bg-surface)]/80 border border-[var(--border)] text-[var(--ink-muted)]">
                        {currentTrack.year ? `${currentTrack.year}` : currentTrack.genre || 'Streaming'}
                      </span>
                    </div>
                  </div>

                  <div className="relative flex items-center gap-2 shrink-0 mt-1">
                    {/* Bouncy Timer button positioned directly LEFT of Like */}
                    <motion.button
                      key={`timer-btn-${timerBounceKey}`}
                      initial={timerBounceKey > 0 ? { scale: 0.82 } : false}
                      animate={
                        timerBounceKey > 0
                          ? { scale: [0.82, 1.15, 0.96, 1] }
                          : { scale: 1 }
                      }
                      whileHover={{ scale: 1.08 }}
                      whileTap={{ scale: 0.82 }}
                      transition={BOUNCE_SPRING}
                      onClick={handleToggleTimer}
                      title="Sleep timer"
                      className={`frosted-glass h-10 inline-flex items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition-colors ${
                        sleepMinutesLeft || sleepMenuOpen
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border)] bg-[var(--bg-surface)]/75 text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                      }`}
                    >
                      <Moon className="w-[15px] h-[15px]" />
                      {sleepMinutesLeft && (
                        <span className="font-mono-num text-[11px]">{sleepMinutesLeft}m</span>
                      )}
                    </motion.button>

                    <motion.button
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.78 }}
                      transition={BOUNCE_SPRING}
                      onClick={() => toggleLike(currentTrack.id)}
                      aria-label={liked ? 'Remove from Liked' : 'Save to Liked'}
                      className={`frosted-glass p-2.5 rounded-full border transition-colors shrink-0 ${
                        liked
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border)] bg-[var(--bg-surface)]/75 text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                      }`}
                    >
                      <Heart className={`w-[18px] h-[18px] stroke-[1.75] ${liked ? 'fill-current' : ''}`} />
                    </motion.button>

                    {/* Staggered Bouncy Sleep Timer Pop-Out growing UP above the Timer button */}
                    <AnimatePresence>
                      {sleepMenuOpen && (
                        <motion.div
                          key="timer-popover"
                          initial={{ opacity: 0, scale: 0.25, y: 18, x: 8 }}
                          animate={{ opacity: 1, scale: 1, y: 0, x: 0 }}
                          exit={{ opacity: 0, scale: 0.25, y: 18, x: 8 }}
                          transition={POPOVER_SPRING}
                          style={{ transformOrigin: 'bottom right' }}
                          className="frosted-glass absolute right-12 bottom-13 z-40 w-48 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/92 p-1.5 shadow-[var(--shadow-lg)]"
                        >
                          <div className="px-2.5 py-1.5 font-mono-num text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                            Sleep Timer
                          </div>
                          <div className="space-y-0.5">
                            {TIMER_OPTIONS.map((min, idx) => {
                              const isSelected = sleepMinutesLeft === min;
                              return (
                                <motion.button
                                  key={min}
                                  initial={{ opacity: 0, y: 8, scale: 0.65 }}
                                  animate={{ opacity: 1, y: 0, scale: 1 }}
                                  exit={{ opacity: 0, y: 8, scale: 0.6 }}
                                  transition={{
                                    ...BOUNCE_SPRING,
                                    delay: (TIMER_OPTIONS.length - 1 - idx) * 0.032,
                                  }}
                                  whileHover={{ scale: 1.03, x: 2 }}
                                  whileTap={{ scale: 0.88 }}
                                  onClick={() => handleSelectTimer(min)}
                                  className={`w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-[13px] font-medium transition-colors ${
                                    isSelected
                                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                                      : 'text-[var(--ink)] hover:bg-[var(--bg-hover)]'
                                  }`}
                                >
                                  <span>{min} minutes</span>
                                </motion.button>
                              );
                            })}
                          </div>

                          <div className="mt-1 pt-1.5 border-t border-[var(--border)] space-y-1">
                            {!customTimerOpen ? (
                              <motion.button
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ ...BOUNCE_SPRING, delay: 0.12 }}
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.9 }}
                                onClick={() => setCustomTimerOpen(true)}
                                className="w-full text-left px-3 py-1.5 rounded-xl text-[12.5px] font-medium text-[var(--ink)] hover:bg-[var(--bg-hover)] transition-colors"
                              >
                                Custom timer…
                              </motion.button>
                            ) : (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  const val = parseInt(customMinutes, 10);
                                  if (Number.isFinite(val) && val >= 1) {
                                    handleSelectTimer(Math.min(240, val));
                                    setCustomTimerOpen(false);
                                    setCustomMinutes('');
                                  }
                                }}
                                className="flex items-center gap-1.5 px-1.5 py-1"
                              >
                                <input
                                  type="number"
                                  min={1}
                                  max={240}
                                  autoFocus
                                  placeholder="Min"
                                  value={customMinutes}
                                  onChange={(e) => setCustomMinutes(e.target.value)}
                                  className="w-full h-8 px-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-2)] font-mono-num text-[12px] text-[var(--ink)] focus:outline-none focus:border-[var(--accent)]"
                                />
                                <button
                                  type="submit"
                                  className="bouncy-btn h-8 px-2.5 rounded-lg bg-[var(--accent)] text-white text-[11.5px] font-semibold shrink-0"
                                >
                                  Set
                                </button>
                              </form>
                            )}

                            {sleepMinutesLeft && (
                              <button
                                onClick={() => handleSelectTimer(null)}
                                className="bouncy-tap w-full text-left px-3 py-1.5 rounded-xl text-[12.5px] font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] transition-colors"
                              >
                                Turn off timer
                              </button>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                {/* Orange Shooting-Star Scrubber */}
                <div className="space-y-1">
                  <ShootingStarBar
                    currentTime={currentTime}
                    duration={duration}
                    bufferedEnd={bufferedEnd}
                    isPlaying={isPlaying}
                    onSeek={seekTo}
                  />
                  <div className="flex justify-between font-mono-num text-[11.5px] text-[var(--ink-muted)] px-1">
                    <button
                      type="button"
                      onClick={toggleShowRemainingTime}
                      title={
                        showRemainingTime
                          ? 'Showing time left — click for elapsed'
                          : 'Showing elapsed time — click for time left'
                      }
                      className="bouncy-tap hover:text-[var(--ink)] transition-colors"
                    >
                      {showRemainingTime
                        ? `-${formatTime(Math.max(0, duration - currentTime))}`
                        : formatTime(currentTime)}
                    </button>
                    <span>{duration > 0 ? formatTime(duration) : '0:00'}</span>
                  </div>
                </div>

                {/* Transport */}
                <div className="flex items-center justify-between pt-0.5">
                  <motion.button
                    whileHover={{ scale: 1.12 }}
                    whileTap={{ scale: 0.85 }}
                    transition={BOUNCE_SPRING}
                    onClick={toggleShuffle}
                    aria-label="Shuffle"
                    className={`p-2 rounded-full transition-colors ${
                      shuffle
                        ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    <Shuffle className="w-[18px] h-[18px] stroke-[1.8]" />
                  </motion.button>

                  <motion.button
                    whileHover={{ scale: 1.12 }}
                    whileTap={{ scale: 0.84 }}
                    transition={BOUNCE_SPRING}
                    onClick={prevTrack}
                    aria-label="Previous"
                    className="p-2.5 rounded-full text-[var(--ink)] hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    <SkipBack className="w-6 h-6 fill-current" />
                  </motion.button>

                  <motion.button
                    whileHover={{ scale: 1.07 }}
                    whileTap={{ scale: 0.88 }}
                    transition={BOUNCE_SPRING}
                    onClick={togglePlayPause}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    className="w-15 h-15 rounded-full bg-[var(--ink)] text-[var(--ink-inverse)] flex items-center justify-center shadow-[var(--shadow-md)] hover:opacity-92 transition-opacity"
                  >
                    {isBuffering ? (
                      <Loader2 className="w-6 h-6 animate-spin" />
                    ) : isPlaying ? (
                      <Pause className="w-6 h-6 fill-current" />
                    ) : (
                      <Play className="w-6 h-6 fill-current ml-1" />
                    )}
                  </motion.button>

                  <motion.button
                    whileHover={{ scale: 1.12 }}
                    whileTap={{ scale: 0.84 }}
                    transition={BOUNCE_SPRING}
                    onClick={nextTrack}
                    aria-label="Next"
                    className="p-2.5 rounded-full text-[var(--ink)] hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    <SkipForward className="w-6 h-6 fill-current" />
                  </motion.button>

                  <motion.button
                    whileHover={{ scale: 1.12 }}
                    whileTap={{ scale: 0.85 }}
                    transition={BOUNCE_SPRING}
                    onClick={cycleRepeat}
                    aria-label={`Repeat: ${repeat}`}
                    className={`p-2 rounded-full transition-colors ${
                      repeat !== 'off'
                        ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {repeat === 'one' ? (
                      <Repeat1 className="w-[18px] h-[18px] stroke-[1.9]" />
                    ) : (
                      <Repeat className="w-[18px] h-[18px] stroke-[1.8]" />
                    )}
                  </motion.button>
                </div>

                {/* Volume slider with active fill */}
                <div className="flex items-center gap-3 pt-1">
                  <motion.button
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.86 }}
                    transition={BOUNCE_SPRING}
                    onClick={toggleMute}
                    aria-label="Mute"
                    className="text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors"
                  >
                    {isMuted || volume === 0 ? (
                      <VolumeX className="w-4 h-4" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                  </motion.button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={effectiveVol}
                    onChange={(e) => setVolume(parseFloat(e.target.value))}
                    className="cadence-slider flex-1"
                    style={{
                      background: `linear-gradient(to right, var(--ink) 0%, var(--ink) ${volPct}%, var(--border-strong) ${volPct}%, var(--border-strong) 100%)`,
                    }}
                    aria-label="Volume"
                  />
                  <span className="font-mono-num text-[11px] text-[var(--ink-muted)] w-9 text-right">
                    {volPct}%
                  </span>
                </div>
              </div>
            </div>

            {/* RIGHT FULL-HEIGHT INSPECTOR COLUMN */}
            <aside className="h-full min-h-0 border-l border-[var(--border)] bg-[var(--bg-panel)]/82 frosted-glass">
              <InspectorPanel layoutIdPrefix="np-studio" />
            </aside>
          </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
