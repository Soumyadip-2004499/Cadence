import { flushSync } from 'react-dom';
import type { ThemeMode } from '../types';

const STORAGE_KEY = 'cadence_theme';

export function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage errors
  }
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches) {
    return 'light';
  }
  return 'dark';
}

export function applyThemeDom(theme: ThemeMode) {
  const root = document.documentElement;
  root.classList.remove('light', 'dark');
  root.classList.add(theme);
  root.style.colorScheme = theme;
  const meta = document.getElementById('meta-theme-color');
  if (meta) {
    meta.setAttribute('content', theme === 'dark' ? '#0D0D0F' : '#F6F4EF');
  }
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // ignore
  }
}

function getToggleOrigin(origin?: { x: number; y: number } | MouseEvent | React.MouseEvent) {
  if (origin && 'currentTarget' in origin && origin.currentTarget instanceof HTMLElement) {
    const rect = origin.currentTarget.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
  }
  if (origin && 'clientX' in origin && (origin.clientX > 0 || origin.clientY > 0)) {
    return { x: origin.clientX, y: origin.clientY };
  }
  if (origin && 'x' in origin && 'y' in origin) {
    return origin;
  }

  // Keyboard shortcut / command palette fallback: radiate from visible theme toggle button
  const toggles = Array.from(document.querySelectorAll<HTMLElement>('[data-theme-toggle]'));
  const visible = toggles.find((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
  if (visible) {
    const rect = visible.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }

  return { x: window.innerWidth - 36, y: 36 };
}

function spawnPulseRing(x: number, y: number) {
  const ring = document.createElement('div');
  ring.className = 'theme-pulse-ring';
  ring.style.setProperty('--ring-x', `${x}px`);
  ring.style.setProperty('--ring-y', `${y}px`);
  document.body.appendChild(ring);
  window.setTimeout(() => ring.remove(), 1060);
}

let isTransitionRunning = false;

/**
 * Circular radial reveal transition inspired by CropSense AI's theme toggle.
 * Upgrades the radial clip-path wipe with the native View Transitions API so
 * the actual live DOM of the incoming theme expands outward from the button,
 * while retaining CropSense AI's clip-path overlay as a graceful fallback.
 */
export function runRadialThemeTransition(
  current: ThemeMode,
  onCommit: (next: ThemeMode) => void,
  origin?: { x: number; y: number } | MouseEvent | React.MouseEvent
): ThemeMode {
  const next: ThemeMode = current === 'dark' ? 'light' : 'dark';
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  if (prefersReduced || isTransitionRunning) {
    applyThemeDom(next);
    onCommit(next);
    return next;
  }

  const { x, y } = getToggleOrigin(origin);
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => {
      ready: Promise<void>;
      finished: Promise<void>;
    };
  };

  // Primary path: native View Transitions API circular reveal
  if (typeof doc.startViewTransition === 'function') {
    isTransitionRunning = true;
    document.documentElement.classList.add('theme-transitioning');
    spawnPulseRing(x, y);

    try {
      const transition = doc.startViewTransition(() => {
        applyThemeDom(next);
        flushSync(() => {
          onCommit(next);
        });
      });

      transition.ready
        .then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${endRadius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 980,
              easing: 'cubic-bezier(0.24, 0.72, 0.34, 1)',
              pseudoElement: '::view-transition-new(root)',
            }
          );
        })
        .catch(() => {
          // ignore animation interruptions
        });

      transition.finished.finally(() => {
        document.documentElement.classList.remove('theme-transitioning');
        isTransitionRunning = false;
      });
      return next;
    } catch {
      document.documentElement.classList.remove('theme-transitioning');
      isTransitionRunning = false;
    }
  }

  // Fallback path: CropSense AI radial clip-path overlay ripple
  isTransitionRunning = true;
  const overlay = document.createElement('div');
  overlay.className = 'theme-reveal-fallback';
  overlay.style.setProperty('--click-x', `${x}px`);
  overlay.style.setProperty('--click-y', `${y}px`);
  overlay.style.setProperty('--reveal-radius', `${endRadius}px`);
  overlay.style.backgroundColor = next === 'dark' ? '#0D0D0F' : '#F6F4EF';
  document.body.appendChild(overlay);
  spawnPulseRing(x, y);

  requestAnimationFrame(() => {
    overlay.classList.add('active');
  });

  window.setTimeout(() => {
    applyThemeDom(next);
    onCommit(next);
  }, 380);

  window.setTimeout(() => {
    overlay.classList.add('fade-out');
  }, 780);

  window.setTimeout(() => {
    overlay.remove();
    isTransitionRunning = false;
  }, 1100);

  return next;
}
