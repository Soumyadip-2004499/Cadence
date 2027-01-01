import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { usePlayer } from '../context/PlayerContext';

const SESSION_KEY = 'cadence_welcomed_session';
const LOAD_DURATION_MS = 1900;
const EXPAND_DURATION_MS = 950;

export const WelcomeEntrance: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { introTrigger, settings, tracks, isLoadingLibrary } = usePlayer();

  const [stage, setStage] = useState<'loading' | 'expanding' | 'done'>(() => {
    if (typeof window === 'undefined') return 'done';
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 'done';
    try {
      return sessionStorage.getItem(SESSION_KEY) === 'true' ? 'done' : 'loading';
    } catch {
      return 'loading';
    }
  });

  const [progress, setProgress] = useState(0);
  const lastTriggerRef = useRef(introTrigger);

  // Explicit replay from Preferences or Command Palette
  useEffect(() => {
    if (introTrigger !== lastTriggerRef.current) {
      lastTriggerRef.current = introTrigger;
      setProgress(0);
      setStage('loading');
    }
  }, [introTrigger]);

  // Smooth 1.9s progress tick
  useEffect(() => {
    if (stage !== 'loading') return;

    const intervalMs = 25;
    const totalSteps = LOAD_DURATION_MS / intervalMs;
    let step = 0;

    const id = window.setInterval(() => {
      step++;
      const pct = Math.min(100, (step / totalSteps) * 100);
      setProgress(pct);
      if (step >= totalSteps) {
        window.clearInterval(id);
        setStage('expanding');
      }
    }, intervalMs);

    return () => window.clearInterval(id);
  }, [stage]);

  const finishEntrance = useCallback(() => {
    setStage('done');
    try {
      sessionStorage.setItem(SESSION_KEY, 'true');
    } catch {
      // ignore storage errors
    }
  }, []);

  // Matches portal-circle-reveal CSS duration (950ms)
  useEffect(() => {
    if (stage !== 'expanding') return;
    const timer = window.setTimeout(finishEntrance, EXPAND_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [stage, finishEntrance]);

  const handleSkip = () => {
    if (stage === 'loading') {
      setProgress(100);
      setStage('expanding');
    } else if (stage === 'expanding') {
      finishEntrance();
    }
  };

  const customName = settings.listenerName.trim();
  const topLine = customName ? 'Welcome back' : 'Welcome to';
  const mainTitle = customName || 'Cadence';

  const statusText =
    isLoadingLibrary && tracks.length === 0
      ? 'Syncing collection...'
      : tracks.length > 0
        ? `${tracks.length} ${tracks.length === 1 ? 'track' : 'tracks'} ready`
        : 'Listening room ready';

  return (
    <>
      {/* Welcome Canvas behind the single expanding center circle */}
      {stage !== 'done' && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={stage === 'expanding' ? { opacity: 0 } : { opacity: 1 }}
          transition={{ duration: stage === 'expanding' ? 0.72 : 0.32, ease: 'easeInOut' }}
          onClick={handleSkip}
          role="presentation"
          title="Click anywhere to enter"
          className="fixed inset-0 z-10 flex flex-col items-center justify-center bg-[var(--bg)] text-[var(--ink)] select-none overflow-hidden cursor-pointer"
        >
          {/* Subtle analog paper grain matching the main app */}
          <div className="analog-grain" aria-hidden="true" />

          {/* Restrained warm vermilion ambient glows (no neon) */}
          <div
            className="pointer-events-none absolute w-[540px] h-[540px] rounded-full blur-[130px] opacity-[0.14] dark:opacity-[0.18]"
            style={{ backgroundColor: 'var(--accent)' }}
          />
          <div
            className="pointer-events-none absolute -bottom-28 -right-24 w-[420px] h-[420px] rounded-full blur-[140px] opacity-[0.09] dark:opacity-[0.12]"
            style={{ backgroundColor: 'var(--accent)' }}
          />

          {/* Centered minimal presentation — Pennywise rhythm, Cadence typography */}
          <motion.div
            animate={stage === 'expanding' ? { scale: 1.045, opacity: 0 } : { scale: 1, opacity: 1 }}
            transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-20 flex flex-col items-center text-center px-8"
          >
            {/* Minimalist vinyl emblem drawn cleanly */}
            <motion.svg
              width="52"
              height="52"
              viewBox="0 0 64 64"
              fill="none"
              aria-hidden="true"
              className="mb-7 text-[var(--ink)]"
              initial={{ opacity: 0, scale: 0.88 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            >
              <motion.circle
                cx="32"
                cy="32"
                r="24"
                stroke="currentColor"
                strokeOpacity="0.22"
                strokeWidth="1.2"
                transform="rotate(-90 32 32)"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
              />
              <motion.circle
                cx="32"
                cy="32"
                r="16.5"
                stroke="currentColor"
                strokeOpacity="0.44"
                strokeWidth="1.2"
                transform="rotate(90 32 32)"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.8, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              />
              <circle cx="32" cy="32" r="9" stroke="var(--accent)" strokeWidth="1.6" />
              <circle cx="32" cy="32" r="2.8" fill="var(--accent)" />
              <motion.path
                d="M48 16L38 26"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 0.78 }}
                transition={{ duration: 0.45, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
              />
            </motion.svg>

            {/* Line 1: Welcome to / Welcome back */}
            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
              className="text-[32px] font-light tracking-[-0.02em] text-[var(--ink-secondary)]"
            >
              {topLine}
            </motion.h1>

            {/* Line 2: Cadence / {listenerName} */}
            <motion.h2
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
              className="font-serif-display text-[92px] leading-[0.98] tracking-[-0.02em] text-[var(--ink)] mt-1"
            >
              {mainTitle}
              <span className="text-[var(--accent)]">.</span>
            </motion.h2>

            {/* Sleek vermilion loading bar + pulsing dot */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.26, duration: 0.5 }}
              className="mt-10 flex flex-col items-center gap-3.5"
            >
              <div className="w-[240px] h-[4px] rounded-full bg-[var(--border-strong)]/80 overflow-hidden relative">
                <div
                  className="h-full rounded-full bg-[var(--accent)] transition-[width] ease-linear"
                  style={{
                    width: `${progress}%`,
                    boxShadow: '0 0 14px color-mix(in srgb, var(--accent) 70%, transparent)',
                  }}
                />
              </div>

              <div className="flex items-center gap-2.5">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="cadence-dot-ping absolute inline-flex h-full w-full rounded-full bg-[var(--accent)] opacity-75" />
                  <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[var(--accent)]" />
                </span>
                <span className="font-mono-num text-[10.5px] uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                  {statusText}
                </span>
              </div>
            </motion.div>
          </motion.div>

          {/* Whisper-quiet skip hint */}
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: stage === 'expanding' ? 0 : 0.65 }}
            transition={{ delay: 0.55, duration: 0.45 }}
            className="absolute bottom-7 font-mono-num text-[10.5px] uppercase tracking-[0.14em] text-[var(--ink-muted)]"
          >
            Click anywhere to enter
          </motion.span>
        </motion.div>
      )}

      {/* Main app container: revealed by 1 smooth expanding circle from exact viewport center */}
      <div
        id="cadence-main-app"
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget && e.animationName === 'portal-circle-reveal') {
            finishEntrance();
          }
        }}
        className={`relative z-20 w-full h-screen ${stage === 'expanding' ? 'portal-expanding' : ''}`}
        style={
          stage === 'loading'
            ? { clipPath: 'circle(0px at 50vw 50vh)', WebkitClipPath: 'circle(0px at 50vw 50vh)' }
            : stage === 'done'
              ? { clipPath: 'none', WebkitClipPath: 'none' }
              : undefined
        }
      >
        {children}
      </div>
    </>
  );
};
