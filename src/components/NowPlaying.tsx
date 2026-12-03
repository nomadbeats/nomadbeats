import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Heart } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { usePlaybackTime } from '../context/PlaybackTimeContext';

function formatTime(seconds: number) {
  if (isNaN(seconds)) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export function NowPlaying() {
  const { currentTrack, displayMode, toggleDiscMode, isPlaying, seek, isFavorite, toggleFavorite, reduceMotion } = useAppContext();
  const { currentTime, duration } = usePlaybackTime();

  if (!currentTrack) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-brand-text-sec">
        <div className="w-64 h-64 md:w-80 md:h-80 rounded-2xl border-2 border-dashed border-brand-border flex items-center justify-center mb-8">
          <span>No track playing</span>
        </div>
      </div>
    );
  }

  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percentage = Math.max(0, Math.min(1, x / rect.width));
    seek(percentage * duration);
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 w-full max-w-2xl mx-auto">

      <div className="relative w-72 h-72 lg:w-96 lg:h-96 mb-8 mt-4 flex items-center justify-center overflow-visible">
        <AnimatePresence mode="wait">
          {displayMode === 'square' ? (
            <motion.div
              key="square"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ duration: 0.4 }}
              className="absolute inset-0 rounded-[32px] overflow-hidden border-4 border-brand-bg-sec shadow-[var(--shadow-neu)]"
            >
              <img
                src={currentTrack.imageUrl}
                alt={currentTrack.title}
                className="w-full h-full object-cover"
              />
            </motion.div>
          ) : (
            <motion.div
              key="circle"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ duration: 0.4 }}
              className="absolute inset-0 rounded-full shadow-[var(--shadow-neu)] flex items-center justify-center bg-brand-bg-sec border border-brand-border transition-shadow"
            >
              <div className="w-[85%] h-[85%] rounded-full shadow-[var(--shadow-neu-inset)] flex items-center justify-center transition-shadow">
                <motion.div
                  animate={{ rotate: isPlaying && !reduceMotion ? 360 : 0 }}
                  transition={{
                    duration: isPlaying && !reduceMotion ? 20 : 0,
                    repeat: isPlaying && !reduceMotion ? Infinity : 0,
                    ease: "linear"
                  }}
                  className="relative w-[85%] h-[85%] rounded-full overflow-hidden shadow-lg border border-brand-border/50"
                >
                  <img
                    src={currentTrack.imageUrl}
                    alt={currentTrack.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-tr from-brand-accent/20 to-transparent pointer-events-none" />

                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 bg-brand-bg rounded-full shadow-[var(--shadow-neu)] flex items-center justify-center border-4 border-brand-bg-sec z-20">
                    <div className="w-3 h-3 bg-brand-bg-sec rounded-full shadow-inner"></div>
                  </div>
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <button
        onClick={toggleDiscMode}
        className="mb-8 px-4 py-1.5 rounded-full text-xs font-semibold tracking-wider bg-brand-bg-sec border border-brand-border text-brand-text-sec hover:text-brand-text hover:border-brand-accent/50 transition-colors uppercase"
      >
        MODE: {displayMode}
      </button>

      <div className="w-full flex-col flex items-center text-center mb-6">
        <div className="flex items-center gap-2 mb-1">
          <h2 className="text-2xl md:text-3xl font-bold line-clamp-1">{currentTrack.title}</h2>
          <button
            onClick={() => toggleFavorite(currentTrack)}
            aria-label={isFavorite(currentTrack.id) ? 'Remove from favorites' : 'Add to favorites'}
            className="flex-shrink-0"
          >
            <Heart
              size={20}
              className={isFavorite(currentTrack.id) ? 'text-pink-accent' : 'text-brand-text-sec'}
              fill={isFavorite(currentTrack.id) ? 'currentColor' : 'none'}
            />
          </button>
        </div>
        <p className="text-brand-accent text-sm md:text-base font-medium mb-1 line-clamp-1">{currentTrack.artist}</p>
      </div>

      <div className="w-full flex flex-col gap-2">
        <div
          className="h-2 bg-brand-bg-sec rounded-full w-full cursor-pointer relative overflow-hidden group shadow-[var(--shadow-neu-inset)]"
          onClick={handleProgressClick}
        >
          <div
            className="absolute top-0 left-0 h-full bg-brand-accent pointer-events-none rounded-full"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-brand-text-sec font-mono">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>
    </div>
  );
}
