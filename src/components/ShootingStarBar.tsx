import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { formatTime } from '../lib/format';

interface ShootingStarBarProps {
  currentTime: number;
  duration: number;
  bufferedEnd?: number;
  isPlaying: boolean;
  onSeek: (time: number) => void;
  compact?: boolean;
}

/**
 * 120Hz DPR-aware Canvas shooting-star progress bar inspired by the falling-star
 * reference, matching Cadence Mobile App v2.0.0:
 * - No circular thumb button
 * - Razor-thin tapered orange comet tail brightening toward the head
 * - Soft blurred orange atmospheric wake + drifting embers while playing
 * - Tiny warm-white pinpoint star tip with radial orange halo bloom
 */
export const ShootingStarBar: React.FC<ShootingStarBarProps> = ({
  currentTime,
  duration,
  bufferedEnd = 0,
  isPlaying,
  onSeek,
  compact = false,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverPct, setHoverPct] = useState(0);

  // Store latest props in refs so the rAF loop never re-subscribes on timeupdate ticks
  const stateRef = useRef({ currentTime, duration, bufferedEnd, isPlaying });
  stateRef.current = { currentTime, duration, bufferedEnd, isPlaying };

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let phase = 0;
    let lastTs = performance.now();

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const { currentTime: ct, duration: dur, bufferedEnd: buf, isPlaying: playing } = stateRef.current;
      if (playing) {
        phase = (phase + dt * 0.42) % 1;
      }

      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      ctx.clearRect(0, 0, w, h);

      const isDark = document.documentElement.classList.contains('dark');
      const midY = h / 2;
      const progress = dur > 0 ? Math.max(0, Math.min(1, ct / dur)) : 0;
      const bufPct = dur > 0 ? Math.max(0, Math.min(1, buf / dur)) : 0;
      const headX = progress * w;
      const pulse = playing ? 0.72 + 0.28 * Math.sin(phase * Math.PI * 2) : 0.42;

      const trackH = compact ? 2 : 2.5;
      // 1. Inactive base rail
      ctx.fillStyle = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(24,22,19,0.14)';
      ctx.beginPath();
      ctx.roundRect(0, midY - trackH / 2, w, trackH, 999);
      ctx.fill();

      // Buffered hint
      if (bufPct > progress) {
        ctx.fillStyle = isDark ? 'rgba(255,255,255,0.2)' : 'rgba(24,22,19,0.2)';
        ctx.beginPath();
        ctx.roundRect(0, midY - trackH / 2, bufPct * w, trackH, 999);
        ctx.fill();
      }

      if (headX > 1) {
        // 2. Blurred wide orange atmospheric wake
        ctx.save();
        ctx.filter = `blur(${compact ? 4 : playing ? 7.5 : 4.5}px)`;
        const wakeH = compact ? 4.8 + 1.4 * pulse : 7.4 + 2.4 * pulse;
        const wakeGrad = ctx.createLinearGradient(0, midY, headX, midY);
        wakeGrad.addColorStop(0, 'rgba(230,92,0,0.14)');
        wakeGrad.addColorStop(0.55, `rgba(255,122,24,${(isDark ? 0.36 : 0.3) * (0.76 + 0.24 * pulse)})`);
        wakeGrad.addColorStop(1, `rgba(255,122,24,${(isDark ? 0.8 : 0.68) * (0.82 + 0.18 * pulse)})`);
        ctx.fillStyle = wakeGrad;
        ctx.beginPath();
        ctx.moveTo(0, midY - 0.5);
        ctx.quadraticCurveTo(headX * 0.62, midY - wakeH * 0.28, headX, midY - wakeH);
        ctx.lineTo(headX, midY + wakeH);
        ctx.quadraticCurveTo(headX * 0.62, midY + wakeH * 0.28, 0, midY + 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // 3. Tapered orange comet tail body
        const neckH = compact ? 2.6 : 3.8;
        const tailGrad = ctx.createLinearGradient(0, midY, Math.max(headX + 2, 1), midY);
        tailGrad.addColorStop(0, 'rgba(230,92,0,0.85)');
        tailGrad.addColorStop(0.45, '#FF7A18');
        tailGrad.addColorStop(0.84, '#FFA94D');
        tailGrad.addColorStop(1, '#FFF4E6');
        ctx.fillStyle = tailGrad;
        ctx.beginPath();
        ctx.moveTo(0, midY - 0.45);
        ctx.quadraticCurveTo(headX * 0.66, midY - neckH * 0.36, headX, midY - neckH);
        ctx.quadraticCurveTo(headX + 2, midY, headX, midY + neckH);
        ctx.quadraticCurveTo(headX * 0.66, midY + neckH * 0.36, 0, midY + 0.45);
        ctx.closePath();
        ctx.fill();

        // 4. Inner blazing warm-white plasma core
        if (headX > 8) {
          const innerStart = Math.max(0, headX * 0.42);
          const innerH = compact ? 1.2 : 1.8;
          const innerGrad = ctx.createLinearGradient(innerStart, midY, headX, midY);
          innerGrad.addColorStop(0, 'rgba(255,169,77,0)');
          innerGrad.addColorStop(1, isDark ? 'rgba(255,244,230,0.9)' : 'rgba(255,248,240,0.84)');
          ctx.fillStyle = innerGrad;
          ctx.beginPath();
          ctx.moveTo(innerStart, midY - 0.2);
          ctx.quadraticCurveTo(
            innerStart + (headX - innerStart) * 0.7,
            midY - innerH * 0.45,
            headX,
            midY - innerH
          );
          ctx.lineTo(headX, midY + innerH);
          ctx.quadraticCurveTo(
            innerStart + (headX - innerStart) * 0.7,
            midY + innerH * 0.45,
            innerStart,
            midY + 0.2
          );
          ctx.closePath();
          ctx.fill();
        }

        // 5. Drifting orange stardust embers trailing behind the head
        if (playing && headX > 22) {
          const count = compact ? 4 : 6;
          for (let i = 0; i < count; i++) {
            const seed = (phase + i * 0.17) % 1;
            const dist = seed * Math.min(headX - 4, compact ? 75 : 115);
            const sx = headX - 5 - dist;
            const spread = Math.sin(i * 4.3 + phase * Math.PI * 2) * ((compact ? 1.6 : 2.5) + seed * (compact ? 4 : 6.5));
            const sy = midY + spread;
            const fade = Math.max(0, 1 - seed);
            const dotR = 0.65 + (1 - seed) * (compact ? 0.85 : 1.15);
            ctx.fillStyle = `rgba(255,198,140,${fade * (isDark ? 0.78 : 0.62)})`;
            ctx.beginPath();
            ctx.arc(sx, sy, dotR, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 6. Soft multi-layer radial orange halo around blazing star tip
        const haloR = compact ? (playing ? 10 + 3 * pulse : 7) : playing ? 16 + 5 * pulse : 11;
        const halo = ctx.createRadialGradient(headX, midY, 0, headX, midY, haloR);
        halo.addColorStop(0, isDark ? 'rgba(255,244,230,0.95)' : 'rgba(255,248,240,0.88)');
        halo.addColorStop(0.22, isDark ? 'rgba(255,169,77,0.72)' : 'rgba(255,169,77,0.58)');
        halo.addColorStop(0.55, isDark ? 'rgba(255,122,24,0.38)' : 'rgba(255,122,24,0.28)');
        halo.addColorStop(1, 'rgba(255,122,24,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(headX, midY, haloR, 0, Math.PI * 2);
        ctx.fill();

        // Pinpoint star core spark (no clunky circle button!)
        ctx.save();
        ctx.shadowColor = '#FF7A18';
        ctx.shadowBlur = compact ? 5 : 8;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(headX, midY, compact ? 1.8 + 0.35 * pulse : 2.5 + 0.55 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (playing) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [compact, isPlaying, currentTime, duration, bufferedEnd]);

  const seekFromEvent = useCallback(
    (clientX: number) => {
      const el = containerRef.current;
      if (!el || duration <= 0) return;
      const rect = el.getBoundingClientRect();
      const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      onSeek(pct * duration);
      setHoverPct(pct * 100);
      setHoverTime(pct * duration);
    },
    [duration, onSeek]
  );

  return (
    <div
      ref={containerRef}
      role="slider"
      aria-label="Seek track"
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round(currentTime)}
      tabIndex={0}
      onPointerDown={(e) => {
        draggingRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        seekFromEvent(e.clientX);
      }}
      onPointerMove={(e) => {
        const el = containerRef.current;
        if (el && duration > 0) {
          const rect = el.getBoundingClientRect();
          const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          setHoverPct(pct * 100);
          setHoverTime(pct * duration);
        }
        if (draggingRef.current) seekFromEvent(e.clientX);
      }}
      onPointerUp={(e) => {
        if (draggingRef.current) {
          draggingRef.current = false;
          try {
            e.currentTarget.releasePointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }
      }}
      onPointerLeave={() => {
        if (!draggingRef.current) setHoverTime(null);
      }}
      className={`relative w-full cursor-pointer select-none ${compact ? 'h-5' : 'h-8'}`}
    >
      <canvas ref={canvasRef} className="w-full h-full block pointer-events-none" />
      <AnimatePresence>
        {hoverTime !== null && duration > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 2 }}
            transition={{ duration: 0.1 }}
            className="pointer-events-none absolute -top-6 -translate-x-1/2 px-2 py-0.5 rounded-md bg-[var(--ink)] text-[var(--ink-inverse)] font-mono-num text-[10.5px] shadow-md z-10"
            style={{ left: `clamp(24px, ${hoverPct}%, calc(100% - 24px))` }}
          >
            {formatTime(hoverTime)}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
