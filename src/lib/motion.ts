// ColorOS 17-inspired single-physics liquid bubble & bounce tokens
// (Theme colors remain strictly Cadence's archival paper / matte obsidian + vermilion.)

export const BUBBLE_EASE = [0.22, 1.28, 0.36, 1] as const;

export const TAB_GLIDER_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 26,
  mass: 0.74,
};

export const BOUNCE_SPRING = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 19,
  mass: 0.68,
};

export const POPOVER_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 23,
  mass: 0.72,
};

export const SHEET_OPEN_TRANSITION = {
  duration: 0.42,
  ease: [0.18, 0.96, 0.24, 1] as const,
};

export const SHEET_CLOSE_TRANSITION = {
  duration: 0.3,
  ease: [0.32, 0.04, 0.24, 1] as const,
};

export interface OriginPoint {
  x: number;
  y: number;
}

export function getElementCenter(el: Element | null | undefined): OriginPoint | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

export function getPlayerDockOrigin(): OriginPoint {
  const el = document.querySelector('[data-player-origin]');
  const center = getElementCenter(el);
  if (center) return center;
  // Safe bottom-left fallback matching the docked PlayerBar track slot
  return { x: 112, y: window.innerHeight - 44 };
}
