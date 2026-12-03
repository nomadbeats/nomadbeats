import React, { createContext, useContext } from 'react';

interface PlaybackTimeState {
  currentTime: number;
  duration: number;
}

const PlaybackTimeContext = createContext<PlaybackTimeState>({ currentTime: 0, duration: 0 });

export function PlaybackTimeProvider({
  currentTime,
  duration,
  children,
}: PlaybackTimeState & { children: React.ReactNode }) {
  return (
    <PlaybackTimeContext.Provider value={{ currentTime, duration }}>
      {children}
    </PlaybackTimeContext.Provider>
  );
}

export function usePlaybackTime() {
  return useContext(PlaybackTimeContext);
}
