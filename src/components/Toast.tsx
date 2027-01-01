import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Check, Info, X } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = usePlayer();

  return (
    <div className="fixed z-[80] right-6 bottom-[104px] flex flex-col items-end gap-2 pointer-events-none">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="pointer-events-auto flex items-center gap-2.5 max-w-[360px] px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 backdrop-blur-xl shadow-[var(--shadow-md)] text-[13px] text-[var(--ink)]"
          >
            {t.kind === 'error' ? (
              <AlertCircle className="w-4 h-4 text-[var(--accent)] shrink-0" />
            ) : t.kind === 'success' ? (
              <Check className="w-4 h-4 text-emerald-500 shrink-0" />
            ) : (
              <Info className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
            )}
            <span className="leading-snug">{t.message}</span>
            <button
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss"
              className="ml-1 text-[var(--ink-muted)] hover:text-[var(--ink)] shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};
