import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

export const CreatePlaylistModal: React.FC = () => {
  const {
    createPlaylistOpen,
    setCreatePlaylistOpen,
    pendingPlaylistTrackId,
    setPendingPlaylistTrackId,
    tracks,
    createPlaylist,
    openPlaylist,
  } = usePlayer();
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');

  const pendingTrack = useMemo(
    () =>
      pendingPlaylistTrackId
        ? tracks.find((t) => t.id === pendingPlaylistTrackId) ?? null
        : null,
    [pendingPlaylistTrackId, tracks]
  );

  const closeModal = () => {
    setName('');
    setDesc('');
    setPendingPlaylistTrackId(null);
    setCreatePlaylistOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const initialIds = pendingPlaylistTrackId ? [pendingPlaylistTrackId] : [];
    const pl = createPlaylist(name, desc, initialIds);
    closeModal();
    openPlaylist(pl.id);
  };

  return (
    <AnimatePresence>
      {createPlaylistOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeModal}
            className="absolute inset-0 bg-[var(--bg-scrim)] backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="relative z-10 w-full max-w-[420px] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-lg)] overflow-hidden"
          >
            <div className="flex items-start justify-between px-5 py-4 border-b border-[var(--border)]">
              <div className="min-w-0 pr-3">
                <h2 className="text-[15px] font-semibold text-[var(--ink)]">New Playlist</h2>
                {pendingTrack && (
                  <p className="text-[12px] text-[var(--accent)] truncate mt-0.5">
                    With &ldquo;{pendingTrack.title}&rdquo;
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close"
                className="p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-1.5">
                  Name
                </label>
                <input
                  type="text"
                  autoFocus
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Evening Rotation"
                  className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-2)] text-[14px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-1.5">
                  Notes (optional)
                </label>
                <input
                  type="text"
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  placeholder="Quiet records for late nights"
                  className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-2)] text-[14px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="h-9 px-4 rounded-lg text-[13px] font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-lg bg-[var(--ink)] text-[var(--ink-inverse)] text-[13px] font-medium hover:opacity-90"
                >
                  Create
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
