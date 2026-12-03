export interface Track {
  id: string;
  videoId: string;
  title: string;
  artist: string;
  duration: number;
  imageUrl: string;
}

export interface SearchResult {
  title: string;
  artist: string;
  videoId: string;
  thumbnail: string;
  url: string;
}

export type PlaybackMode = 'none' | 'repeat-all' | 'repeat-one';
export type DisplayMode = 'square' | 'circle';
export type Page = 'home' | 'search' | 'queue' | 'favorites' | 'profile';

export interface Participant {
  userId: string;
  userName: string;
  status: 'listening' | 'paused' | 'offline';
}

export interface SessionTrack {
  videoId: string;
  title: string;
  channel: string;
  thumb: string;
}

export interface ChatMessage {
  id: string;
  userName: string;
  text: string;
  ts: number;
}

export interface Session {
  current: SessionTrack | null;
  startedAt: number | null;
  positionSec: number;
  isPlaying: boolean;
  isLoop: boolean;
  isShuffle: boolean;
  queue: SessionTrack[];
  joinedUsers?: string[];
  messages?: ChatMessage[];
}
