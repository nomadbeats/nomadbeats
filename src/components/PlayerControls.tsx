import React from 'react';
import { Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, Repeat1 } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

export function PlayerControls() {
  const {
    isPlaying, togglePlayPause,
    handleNext, handlePrevious,
    shuffleEnabled, toggleShuffle,
    repeatMode, cycleRepeatMode,
    currentTrack
  } = useAppContext();

  const disabled = !currentTrack;

  return (
    <div className="w-full flex items-center justify-center gap-4 md:gap-6 pb-6">
      <button
         onClick={toggleShuffle}
         disabled={disabled}
         className={`p-3 rounded-full focus:outline-none transition-all ${disabled ? 'opacity-30 cursor-not-allowed' : 'bg-brand-bg-sec shadow-[var(--shadow-neu)] active:shadow-[var(--shadow-neu-inset)]'} ${shuffleEnabled ? 'text-brand-accent shadow-[var(--shadow-neu-inset)]' : 'text-brand-text-sec'}`}
      >
        <Shuffle size={20} />
      </button>

      <button
         onClick={handlePrevious}
         disabled={disabled}
         className={`p-4 rounded-full focus:outline-none transition-all ${disabled ? 'opacity-30 cursor-not-allowed' : 'text-brand-text bg-brand-bg-sec shadow-[var(--shadow-neu)] active:shadow-[var(--shadow-neu-inset)]'}`}
      >
        <SkipBack size={24} fill="currentColor" />
      </button>

      <button
        onClick={togglePlayPause}
        disabled={disabled}
        className={`w-16 h-16 md:w-20 md:h-20 rounded-full flex items-center justify-center focus:outline-none transition-all
          ${disabled ? 'opacity-30 cursor-not-allowed bg-brand-border' : 'bg-brand-bg-sec text-brand-text shadow-[var(--shadow-neu)] active:shadow-[var(--shadow-neu-inset)]'}
          ${isPlaying ? 'text-brand-accent shadow-[var(--shadow-neu-inset)]' : ''}
        `}
      >
        {isPlaying ? <Pause size={32} fill="currentColor" /> : <Play size={32} fill="currentColor" className="ml-1" />}
      </button>

      <button
         onClick={handleNext}
         disabled={disabled}
         className={`p-4 rounded-full focus:outline-none transition-all ${disabled ? 'opacity-30 cursor-not-allowed' : 'text-brand-text bg-brand-bg-sec shadow-[var(--shadow-neu)] active:shadow-[var(--shadow-neu-inset)]'}`}
      >
        <SkipForward size={24} fill="currentColor" />
      </button>

      <button
         onClick={cycleRepeatMode}
         disabled={disabled}
         className={`p-3 rounded-full focus:outline-none transition-all ${disabled ? 'opacity-30 cursor-not-allowed' : 'bg-brand-bg-sec shadow-[var(--shadow-neu)] active:shadow-[var(--shadow-neu-inset)]'} ${repeatMode !== 'none' ? 'text-brand-accent shadow-[var(--shadow-neu-inset)]' : 'text-brand-text-sec'}`}
      >
        {repeatMode === 'repeat-one' ? <Repeat1 size={20} /> : <Repeat size={20} />}
      </button>
    </div>
  );
}
