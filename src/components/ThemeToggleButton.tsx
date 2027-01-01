import React from 'react';
import { motion } from 'framer-motion';
import { Moon, Sun } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

interface ThemeToggleButtonProps {
  compact?: boolean;
  className?: string;
}

export const ThemeToggleButton: React.FC<ThemeToggleButtonProps> = ({
  compact = false,
  className = '',
}) => {
  const { theme, toggleTheme } = usePlayer();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      data-theme-toggle
      onClick={(e) => toggleTheme(e)}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={`${isDark ? 'Light mode' : 'Dark mode'} (T)`}
      className={`bouncy-tap frosted-glass group relative inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-surface)]/85 text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:border-[var(--border-strong)] ${
        compact ? 'h-9 w-9' : 'h-9 px-3 text-xs font-medium'
      } ${className}`}
    >
      <span className="relative flex h-4 w-4 items-center justify-center overflow-hidden">
        <motion.span
          initial={false}
          animate={{
            rotate: isDark ? 0 : 90,
            scale: isDark ? 1 : 0,
            opacity: isDark ? 1 : 0,
          }}
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0 flex items-center justify-center"
        >
          <Sun className="h-[15px] w-[15px] stroke-[1.75]" />
        </motion.span>
        <motion.span
          initial={false}
          animate={{
            rotate: isDark ? -90 : 0,
            scale: isDark ? 0 : 1,
            opacity: isDark ? 0 : 1,
          }}
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0 flex items-center justify-center"
        >
          <Moon className="h-[15px] w-[15px] stroke-[1.75]" />
        </motion.span>
      </span>
      {!compact && <span>{isDark ? 'Light' : 'Dark'}</span>}
    </button>
  );
};
