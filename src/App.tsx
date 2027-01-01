import React from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { CommandPalette } from './components/CommandPalette';
import { ContextMenu } from './components/ContextMenu';
import { CreatePlaylistModal } from './components/CreatePlaylistModal';
import { InspectorPanel } from './components/InspectorPanel';
import { NowPlayingSheet } from './components/NowPlayingSheet';
import { PlayerBar } from './components/PlayerBar';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/Toast';
import { WelcomeEntrance } from './components/WelcomeEntrance';
import { HomeView } from './components/views/HomeView';
import { LibraryView } from './components/views/LibraryView';
import { PlaylistsView } from './components/views/PlaylistsView';
import { SearchView } from './components/views/SearchView';
import { PlayerProvider, usePlayer } from './context/PlayerContext';

const AppShell: React.FC = () => {
  const { route, rightPanelOpen, setRightPanelOpen } = usePlayer();

  const renderView = () => {
    switch (route) {
      case 'library':
        return <LibraryView />;
      case 'playlists':
        return <PlaylistsView />;
      case 'search':
        return <SearchView />;
      case 'home':
      default:
        return <HomeView />;
    }
  };

  return (
    <WelcomeEntrance>
      <div className="relative flex h-screen pb-[88px] w-full overflow-hidden bg-[var(--bg)] text-[var(--ink)]">
        {/* Subtle tactile analog grain */}
        <div className="analog-grain" aria-hidden="true" />

        {/* Fixed Desktop Navigation Rail */}
        <Sidebar />

      {/* Main Content Scroll Canvas */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto custom-scroll px-9 pt-8 pb-10">
        <div className="max-w-[1120px] mx-auto w-full">
          <AnimatePresence mode="wait">
            <motion.div
              key={route}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              {renderView()}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Collapsible Docked Right Utility Panel (Queue / Lyrics / EQ) */}
      <AnimatePresence initial={false}>
        {rightPanelOpen && (
          <motion.aside
            key="desktop-right-dock"
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 356, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28, mass: 0.8 }}
            className="frosted-glass h-full shrink-0 border-l border-[var(--border)] bg-[var(--bg-panel)]/88 overflow-hidden"
          >
            <div className="w-[356px] h-full">
              <InspectorPanel
                layoutIdPrefix="dock-inspector"
                onClose={() => setRightPanelOpen(false)}
              />
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Persistent Desktop Player Console */}
      <PlayerBar />

      {/* Fullscreen Now Playing Studio */}
      <NowPlayingSheet />

      {/* Overlays & Modals */}
      <CommandPalette />
      <CreatePlaylistModal />
      <SettingsModal />
      <ContextMenu />
      <ToastContainer />
    </div>
    </WelcomeEntrance>
  );
};

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <PlayerProvider>
        <AppShell />
      </PlayerProvider>
    </MotionConfig>
  );
}
