import React, { useEffect, useRef } from 'react';
import { audioEngine } from '../lib/audioEngine';

interface VisualizerProps {
  isPlaying: boolean;
  rgb?: string;
  mode?: 'bars' | 'wave';
  className?: string;
}

export const Visualizer: React.FC<VisualizerProps> = ({
  isPlaying,
  rgb = '224, 96, 68',
  mode = 'bars',
  className = 'w-full h-44',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const smoothedRef = useRef<Float32Array>(new Float32Array(48));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let phase = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      phase += isPlaying ? 0.032 : 0.01;
      const isDark = document.documentElement.classList.contains('dark');
      const inkBase = isDark ? '243, 241, 236' : '24, 22, 19';

      if (mode === 'wave') {
        const td = isPlaying ? audioEngine.getTimeDomainData() : null;
        ctx.beginPath();
        const mid = h / 2;
        const points = 96;
        for (let i = 0; i <= points; i++) {
          const x = (i / points) * w;
          const t = i / points;
          const windowEnv = Math.sin(t * Math.PI);
          let amp = 0;
          if (td && td.length > 0) {
            const idx = Math.floor(t * (td.length - 1));
            amp = ((td[idx] - 128) / 128) * (h * 0.42) * windowEnv;
          } else {
            amp = Math.sin(t * 10 + phase) * 2.5 * windowEnv;
          }
          const y = mid + amp;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(${rgb}, ${isPlaying ? 0.92 : 0.42})`;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Subtle secondary harmonic line
        ctx.beginPath();
        for (let i = 0; i <= points; i++) {
          const x = (i / points) * w;
          const t = i / points;
          const env = Math.sin(t * Math.PI);
          const y = mid + Math.cos(t * 7 - phase * 1.2) * (isPlaying ? 6 : 1.5) * env;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(${inkBase}, 0.14)`;
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        const freq = isPlaying ? audioEngine.getFrequencyData() : null;
        const barCount = 48;
        const gap = Math.max(2, w * 0.008);
        const barW = Math.max(2, (w - gap * (barCount - 1)) / barCount);
        const smoothed = smoothedRef.current;

        for (let i = 0; i < barCount; i++) {
          // Logarithmic weighting across spectrum for musically balanced bars
          let target = 0.06 + Math.sin(phase + i * 0.32) * 0.025;
          if (freq && freq.length > 0) {
            const norm = i / barCount;
            const binStart = Math.floor(Math.pow(norm, 1.9) * (freq.length * 0.42));
            const binEnd = Math.max(
              binStart + 1,
              Math.floor(Math.pow((i + 1) / barCount, 1.9) * (freq.length * 0.42))
            );
            let sum = 0;
            for (let b = binStart; b < binEnd && b < freq.length; b++) sum += freq[b];
            const avg = sum / Math.max(1, binEnd - binStart) / 255;
            // Subtle high-end tilt compensation so warm recordings feel balanced visually
            const tilt = 1 + norm * 0.85;
            target = Math.max(0.05, Math.min(0.98, avg * tilt));
          }

          const speed = target > smoothed[i] ? 0.34 : 0.12;
          smoothed[i] += (target - smoothed[i]) * speed;

          const barH = Math.max(3, smoothed[i] * (h * 0.88));
          const x = i * (barW + gap);
          const y = (h - barH) / 2;
          const intensity = Math.min(1, smoothed[i] * 1.45);

          ctx.fillStyle =
            intensity > 0.35
              ? `rgba(${rgb}, ${0.42 + intensity * 0.55})`
              : `rgba(${inkBase}, ${0.18 + intensity * 0.35})`;

          const radius = Math.min(barW / 2, barH / 2);
          ctx.beginPath();
          ctx.roundRect(x, y, barW, barH, radius);
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [isPlaying, rgb, mode]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
};
