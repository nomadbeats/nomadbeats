import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { Track, PlaybackMode, DisplayMode, Page, ChatMessage } from '../types';
import { usePlaybackEngine } from '../hooks/usePlaybackEngine';
import { PlaybackTimeProvider } from './PlaybackTimeContext';

interface AppState {
  currentTrack: Track | null;
  queue: Track[];
  isPlaying: boolean;
  repeatMode: PlaybackMode;
  shuffleEnabled: boolean;
  volume: number;
  reduceMotion: boolean;
  setReduceMotion: (value: boolean) => void;
  playbackError: string | null;
  joinedUserCount: number;
  needsUnlock: boolean;
  unlockPlayback: () => void;
  favorites: Track[];
  isFavorite: (id: string) => boolean;
  toggleFavorite: (track: Track) => void;
  messages: ChatMessage[];
  sendChatMessage: (text: string, userName: string) => void;

  displayMode: DisplayMode;
  queueVisible: boolean;
  settingsVisible: boolean;
  searchVisible: boolean;
  socialVisible: boolean;
  currentPage: Page;

  togglePlayPause: () => void;
  playTrack: (track: Track) => void;
  playNow: (track: Track) => void;
  handleNext: () => void;
  handlePrevious: () => void;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
  handleVolumeChange: (val: number) => void;
  seek: (time: number) => void;
  removeFromQueue: (index: number) => void;
  endSession: () => void;
  toggleDiscMode: () => void;
  toggleQueuePanel: () => void;
  toggleSettingsPanel: () => void;
  toggleSearchPanel: () => void;
  toggleSocialPanel: () => void;
  navigateTo: (page: Page) => void;
}

const AppContext = createContext<AppState | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const engine = usePlaybackEngine();

  const [volume, setVolume] = useState(80);
  const [reduceMotion, setReduceMotionState] = useState(() => {
    try {
      return localStorage.getItem('nb_reduce_motion') === '1';
    } catch {
      return false;
    }
  });

  const setReduceMotion = useCallback((value: boolean) => {
    setReduceMotionState(value);
    try {
      localStorage.setItem('nb_reduce_motion', value ? '1' : '0');
    } catch {}
  }, []);
  const [displayMode, setDisplayMode] = useState<DisplayMode>('circle');
  const [queueVisible, setQueueVisible] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [searchVisible, setSearchVisible] = useState(false);
  const [socialVisible, setSocialVisible] = useState(false);
  const [currentPage, setCurrentPage] = useState<Page>('home');

  const [favorites, setFavorites] = useState<Track[]>(() => {
    try {
      const raw = localStorage.getItem('nb_favorites');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('nb_favorites', JSON.stringify(favorites));
    } catch {}
  }, [favorites]);

  const isFavorite = useCallback((id: string) => favorites.some((t) => t.id === id), [favorites]);

  const toggleFavorite = useCallback((track: Track) => {
    setFavorites((prev) =>
      prev.some((t) => t.id === track.id) ? prev.filter((t) => t.id !== track.id) : [track, ...prev]
    );
  }, []);

  const repeatMode: PlaybackMode = engine.isLoop ? 'repeat-one' : 'none';

  const cycleRepeatMode = useCallback(() => {
    engine.toggleLoop();
  }, [engine]);

  const handleVolumeChange = useCallback((val: number) => {
    setVolume(val);
    engine.setVolume(val);
  }, [engine]);

  const togglePlayPause = engine.togglePlayPause;

  const toggleDiscMode = useCallback(() => setDisplayMode((p) => (p === 'square' ? 'circle' : 'square')), []);
  const toggleQueuePanel = useCallback(() => setQueueVisible((p) => !p), []);
  const toggleSettingsPanel = useCallback(() => setSettingsVisible((p) => !p), []);
  const toggleSearchPanel = useCallback(() => setSearchVisible((p) => !p), []);
  const toggleSocialPanel = useCallback(() => setSocialVisible((p) => !p), []);
  const navigateTo = useCallback((page: Page) => setCurrentPage(page), []);

  const joinedUserCount = engine.session?.joinedUsers?.length ?? 0;

  const value = useMemo<AppState>(
    () => ({
      currentTrack: engine.currentTrack,
      queue: engine.queue,
      isPlaying: engine.isPlaying,
      repeatMode,
      shuffleEnabled: engine.isShuffle,
      volume,
      reduceMotion,
      setReduceMotion,
      playbackError: engine.error,
      joinedUserCount,
      needsUnlock: engine.needsUnlock,
      unlockPlayback: engine.unlockPlayback,
      favorites,
      isFavorite,
      toggleFavorite,
      messages: engine.messages,
      sendChatMessage: engine.sendChatMessage,

      displayMode,
      queueVisible,
      settingsVisible,
      searchVisible,
      socialVisible,
      currentPage,

      togglePlayPause,
      playTrack: engine.queueTrack,
      playNow: engine.playNow,
      handleNext: engine.skip,
      handlePrevious: engine.restartTrack,
      toggleShuffle: engine.toggleShuffle,
      cycleRepeatMode,
      handleVolumeChange,
      seek: engine.seek,
      removeFromQueue: engine.removeFromQueue,
      endSession: engine.endSession,
      toggleDiscMode,
      toggleQueuePanel,
      toggleSettingsPanel,
      toggleSearchPanel,
      toggleSocialPanel,
      navigateTo,
    }),
    [
      engine.currentTrack,
      engine.queue,
      engine.isPlaying,
      engine.isShuffle,
      engine.error,
      joinedUserCount,
      engine.needsUnlock,
      engine.unlockPlayback,
      engine.queueTrack,
      engine.playNow,
      engine.skip,
      engine.restartTrack,
      engine.toggleShuffle,
      engine.seek,
      engine.removeFromQueue,
      engine.endSession,
      engine.messages,
      engine.sendChatMessage,
      repeatMode,
      volume,
      reduceMotion,
      setReduceMotion,
      favorites,
      isFavorite,
      toggleFavorite,
      displayMode,
      queueVisible,
      settingsVisible,
      searchVisible,
      socialVisible,
      currentPage,
      togglePlayPause,
      cycleRepeatMode,
      handleVolumeChange,
      toggleDiscMode,
      toggleQueuePanel,
      toggleSettingsPanel,
      toggleSearchPanel,
      toggleSocialPanel,
      navigateTo,
    ]
  );

  return (
    <AppContext.Provider value={value}>
      <PlaybackTimeProvider currentTime={engine.currentTime} duration={engine.duration}>
        {children}
      </PlaybackTimeProvider>
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useAppContext must be used within AppProvider');
  return context;
}
