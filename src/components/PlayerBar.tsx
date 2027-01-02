import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Heart,
  ListMusic,
  Loader2,
  Maximize2,
  Mic2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { formatTime } from '../lib/format';
import { BOUNCE_SPRING, getPlayerDockOrigin } from '../lib/motion';
import { Artwork } from './Artwork';
import { ShootingStarBar } from './ShootingStarBar';

export const PlayerBar: React.FC = () => {
  const {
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
    settings,
    rightPanelOpen,
    nowPlayingTab,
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
    openNowPlaying,
    dockLandingPulse,
    toggleRightPanelTab,
  } = usePlayer();

  const [volHover, setVolHover] = useState(false);

  const effectiveVol = isMuted ? 0 : volume;
  const volPct = Math.round(effectiveVol * 100);
  const liked = currentTrack ? isLiked(currentTrack.id) : false;

  const panelActive = (tab: 'queue' | 'lyrics' | 'eq') => rightPanelOpen && nowPlayingTab === tab;

  return (
    <footer className="frosted-glass fixed bottom-0 inset-x-0 z-40 h-[88px] bg-[var(--bg-player)]/90 border-t border-[var(--border)] select-none px-5 grid grid-cols-[minmax(240px,1fr)_minmax(380px,1.4fr)_minmax(240px,1fr)] items-center gap-6">
      {/* LEFT: Track identity — exact origin/landing target for fullscreen Now Playing */}
      <div className="flex items-center gap-3.5 min-w-0">
        {currentTrack ? (
          <div
            data-player-origin
            key={`dock-slot-${dockLandingPulse}`}
            className={`flex items-center gap-3.5 min-w-0 max-w-full ${
              dockLandingPulse > 0 ? 'dock-land-bounce' : ''
            }`}
          >
            <motion.button
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.9 }}
              transition={BOUNCE_SPRING}
              onClick={(e) => openNowPlaying(e.currentTarget)}
              className="group relative shrink-0 rounded-lg focus:outline-none"
              title="Open Now Playing (F)"
            >
              <Artwork
                src={currentTrack.artUrl}
                alt={currentTrack.title}
                gradient={currentTrack.artGradient}
                className="w-13 h-13 shadow-[var(--shadow-sm)]"
                rounded="rounded-lg"
              />
            </motion.button>
            <div className="min-w-0">
              <button
                onClick={(e) => openNowPlaying(e.currentTarget.parentElement?.previousElementSibling ?? getPlayerDockOrigin())}
                className="bouncy-tap block max-w-full text-left text-[14px] font-medium text-[var(--ink)] hover:text-[var(--accent)] transition-colors truncate"
              >
                {currentTrack.title}
              </button>
              <div className="flex items-center gap-2 text-[12.5px] text-[var(--ink-secondary)] truncate mt-0.5">
                <span className="truncate">{currentTrack.artist}</span>
              </div>
            </div>
            <motion.button
              whileHover={{ scale: 1.14 }}
              whileTap={{ scale: 0.8 }}
              transition={BOUNCE_SPRING}
              onClick={() => toggleLike(currentTrack.id)}
              aria-label={liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
              title="Like (L)"
              className={`ml-1 p-1.5 rounded-full transition-colors shrink-0 ${
                liked
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              <Heart className={`w-4 h-4 stroke-[1.75] ${liked ? 'fill-current' : ''}`} />
            </motion.button>
          </div>
        ) : (
          <div data-player-origin className="flex items-center gap-3 text-[var(--ink-muted)] text-[13px]">
            <div className="w-13 h-13 rounded-lg border border-dashed border-[var(--border-strong)] flex items-center justify-center">
              <Play className="w-4 h-4 opacity-45" />
            </div>
            <div>
              <div className="font-medium text-[var(--ink-secondary)]">Ready to listen</div>
              <div className="text-[12px]">Pick a track or press Space</div>
            </div>
          </div>
        )}
      </div>

      {/* CENTER: Transport buttons + inline desktop scrubber with flanking timecodes */}
      <div className="flex flex-col items-center justify-center gap-1.5 w-full max-w-[560px] mx-auto">
        <div className="flex items-center gap-3.5">
          <button
            onClick={toggleShuffle}
            aria-label="Toggle shuffle"
            title="Shuffle (S)"
            className={`bouncy-tap p-1.5 rounded-full transition-colors ${
              shuffle
                ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Shuffle className="w-[15px] h-[15px] stroke-[1.8]" />
          </button>

          <button
            onClick={prevTrack}
            aria-label="Previous track"
            title="Previous (Shift+←)"
            className="bouncy-tap p-1.5 rounded-full text-[var(--ink-secondary)] hover:text-[var(--ink)] transition-colors"
          >
            <SkipBack className="w-[17px] h-[17px] fill-current" />
          </button>

          <motion.button
            whileHover={{ scale: 1.09 }}
            whileTap={{ scale: 0.86 }}
            transition={BOUNCE_SPRING}
            onClick={togglePlayPause}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            title="Play / Pause (Space)"
            className="w-9 h-9 rounded-full bg-[var(--ink)] text-[var(--ink-inverse)] flex items-center justify-center shadow-[var(--shadow-xs)] hover:opacity-90 transition-opacity"
          >
            {isBuffering ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </motion.button>

          <button
            onClick={nextTrack}
            aria-label="Next track"
            title="Next (Shift+→)"
            className="bouncy-tap p-1.5 rounded-full text-[var(--ink-secondary)] hover:text-[var(--ink)] transition-colors"
          >
            <SkipForward className="w-[17px] h-[17px] fill-current" />
          </button>

          <button
            onClick={cycleRepeat}
            aria-label={`Repeat: ${repeat}`}
            title="Repeat (R)"
            className={`bouncy-tap p-1.5 rounded-full transition-colors ${
              repeat !== 'off'
                ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            {repeat === 'one' ? (
              <Repeat1 className="w-[15px] h-[15px] stroke-[1.9]" />
            ) : (
              <Repeat className="w-[15px] h-[15px] stroke-[1.8]" />
            )}
          </button>
        </div>

        {/* Inline Orange Shooting-Star Scrubber */}
        <div className="w-full flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleShowRemainingTime}
            title={showRemainingTime ? 'Showing time left — click for elapsed' : 'Showing elapsed time — click for time left'}
            className="font-mono-num text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors w-12 text-right shrink-0"
          >
            {showRemainingTime
              ? `-${formatTime(Math.max(0, duration - currentTime))}`
              : formatTime(currentTime)}
          </button>
          <div className="flex-1 min-w-0">
            <ShootingStarBar
              currentTime={currentTime}
              duration={duration}
              bufferedEnd={bufferedEnd}
              isPlaying={isPlaying}
              onSeek={seekTo}
              compact
            />
          </div>
          <span className="font-mono-num text-[11px] text-[var(--ink-muted)] w-10 text-left shrink-0">
            {duration > 0 ? formatTime(duration) : '0:00'}
          </span>
        </div>
      </div>

      {/* RIGHT: Format telemetry, Docked Right Panel toggles, Filled Volume slider, Expand */}
      <div className="flex items-center justify-end gap-1">
        {currentTrack?.format && (
          <span className="hidden xl:inline-flex font-mono-num text-[10px] tracking-wider px-2 py-0.5 rounded bg-[var(--bg-surface-2)] border border-[var(--border)] text-[var(--ink-muted)] mr-1.5">
            {currentTrack.format}
            {currentTrack.lossless ? ' · HQ' : ''}
          </span>
        )}

        <button
          onClick={() => toggleRightPanelTab('lyrics')}
          title="Lyrics panel"
          className={`bouncy-tap p-2 rounded-lg transition-colors ${
            panelActive('lyrics')
              ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)]'
          }`}
        >
          <Mic2 className="w-[15px] h-[15px] stroke-[1.75]" />
        </button>

        <button
          onClick={() => toggleRightPanelTab('eq')}
          title="Equalizer panel"
          className={`bouncy-tap relative p-2 rounded-lg transition-colors ${
            panelActive('eq')
              ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)]'
          }`}
        >
          <SlidersHorizontal className="w-[15px] h-[15px] stroke-[1.75]" />
          {settings.eqEnabled && (
            <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
          )}
        </button>

        <button
          onClick={() => toggleRightPanelTab('queue')}
          title="Queue panel"
          className={`bouncy-tap p-2 rounded-lg transition-colors ${
            panelActive('queue')
              ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)]'
          }`}
        >
          <ListMusic className="w-[15px] h-[15px] stroke-[1.75]" />
        </button>

        {/* Volume Slider with dynamic active track fill & hover readout */}
        <div
          className="relative flex items-center gap-2 ml-2 w-[132px] shrink-0"
          onMouseEnter={() => setVolHover(true)}
          onMouseLeave={() => setVolHover(false)}
        >
          <button
            onClick={toggleMute}
            aria-label={isMuted ? 'Unmute' : 'Mute'}
            title="Mute (M)"
            className="p-1 text-[var(--ink-secondary)] hover:text-[var(--ink)] transition-colors shrink-0"
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={effectiveVol}
            onChange={(e) => setVolume(parseFloat(e.target.value))}
            aria-label="Volume"
            className="cadence-slider flex-1 min-w-0 w-full"
            style={{
              background: `linear-gradient(to right, var(--ink) 0%, var(--ink) ${volPct}%, var(--border-strong) ${volPct}%, var(--border-strong) 100%)`,
            }}
          />
          <AnimatePresence>
            {volHover && (
              <motion.span
                initial={{ opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="pointer-events-none absolute -top-6 right-0 font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-[var(--ink)] text-[var(--ink-inverse)]"
              >
                {volPct}%
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        <button
          onClick={() => openNowPlaying(getPlayerDockOrigin())}
          aria-label="Expand Now Playing"
          title="Fullscreen Now Playing (F)"
          className="bouncy-tap ml-1 p-2 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)] transition-colors"
        >
          <Maximize2 className="w-[15px] h-[15px] stroke-[1.75]" />
        </button>
      </div>
    </footer>
  );
};
