import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Session, SessionTrack, Track } from '../types';
import { resolveGroupId, getTelegramUser } from '../utils/telegram';

const API_BASE = '/api/session';

function toTrack(t: SessionTrack | null): Track | null {
  if (!t) return null;
  return {
    id: t.videoId,
    videoId: t.videoId,
    title: t.title || 'Unknown',
    artist: t.channel || 'Unknown',
    duration: 0,
    imageUrl: t.thumb || `https://i.ytimg.com/vi/${t.videoId}/hqdefault.jpg`,
  };
}

declare global {
  interface Window {
    onYouTubeIframeAPIReady?: () => void;
    YT?: any;
  }
}

export function usePlaybackEngine() {
  const groupIdRef = useRef<string>('default');
  const [session, setSessionState] = useState<Session | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [needsUnlock, setNeedsUnlock] = useState(false);

  const ytPlayerRef = useRef<any>(null);
  const ytApiReadyRef = useRef(false);
  const ytReadyRef = useRef(false);
  const containerIdRef = useRef('nb-yt-frame');
  const currentVideoIdRef = useRef<string | null>(null);
  const pendingVideoId = useRef<string | null>(null);
  const pendingSeek = useRef<number | null>(null);
  const lastSessionRef = useRef<Session | null>(null);
  const emptyPollStreakRef = useRef(0);
  const isActionPending = useRef(false);
  const unlockedRef = useRef(false);
  const playerCreatedAtRef = useRef(0);
  const endedRecoveryAttempts = useRef(0);

  useEffect(() => {
    const container = document.createElement('div');
    container.id = containerIdRef.current;
    container.style.cssText = 'position:fixed;bottom:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none;';
    document.body.appendChild(container);

    if (window.YT?.Player) {
      ytApiReadyRef.current = true;
    } else {
      window.onYouTubeIframeAPIReady = () => {
        ytApiReadyRef.current = true;
      };
      if (!document.getElementById('yt-iframe-api-script')) {
        const s = document.createElement('script');
        s.id = 'yt-iframe-api-script';
        s.src = 'https://www.youtube.com/iframe_api';
        document.head.appendChild(s);
      }
    }

    return () => {
      container.remove();
    };
  }, []);

  function createPlayer(initialVideoId: string, seekSec: number) {
    endedRecoveryAttempts.current = 0;
    playerCreatedAtRef.current = Date.now();
    ytPlayerRef.current = new window.YT.Player(containerIdRef.current, {
      height: '1',
      width: '1',
      videoId: initialVideoId,
      playerVars: {
        autoplay: 1,
        controls: 0,
        disablekb: 1,
        rel: 0,
        fs: 0,
        iv_load_policy: 3,
        playsinline: 1,
        origin: window.location.origin,
        enablejsapi: 1,
        modestbranding: 1,
        start: Math.floor(seekSec),
      },
      events: {
        onReady: () => {
          ytReadyRef.current = true;
          try {
            ytPlayerRef.current?.setPlaybackQuality?.('tiny');
          } catch {}
          if (pendingVideoId.current && pendingVideoId.current !== initialVideoId) {
            loadAndPlay(pendingVideoId.current, pendingSeek.current ?? 0);
            pendingVideoId.current = null;
          }
        },
        onStateChange: (e: any) => {
          const YT = window.YT;
          if (e.data === YT.PlayerState.ENDED) {
            const player = ytPlayerRef.current;
            const dur = player?.getDuration?.() || 0;
            const pos = player?.getCurrentTime?.() || 0;
            const looksPremature = dur === 0 || pos < 3 || pos < dur - 5;
            if (looksPremature && endedRecoveryAttempts.current < 3) {
              endedRecoveryAttempts.current += 1;
              try {
                player.seekTo(Math.floor(pos), true);
                player.playVideo();
                return;
              } catch {}
            }
            endedRecoveryAttempts.current = 0;
            sendAction('ended', { endedVideoId: currentVideoIdRef.current });
          }
        },
        onError: (e: any) => {
          if (e.data === 101 || e.data === 150) {
            setError('This track is blocked from playback here — skipping…');
            setTimeout(() => sendAction('ended', { endedVideoId: currentVideoIdRef.current }), 1500);
          } else if (e.data === 2) {
            sendAction('ended', { endedVideoId: currentVideoIdRef.current });
          } else {
            setError('Playback error, retrying…');
          }
        },
      },
    });
    currentVideoIdRef.current = initialVideoId || null;
  }

  function loadAndPlay(videoId: string, seekSec = 0) {
    endedRecoveryAttempts.current = 0;
    const player = ytPlayerRef.current;

    if (!player) {
      pendingVideoId.current = videoId;
      pendingSeek.current = seekSec;
      setNeedsUnlock(true);
      return;
    }

    if (!ytReadyRef.current || !player.loadVideoById) {
      pendingVideoId.current = videoId;
      pendingSeek.current = seekSec;
      return;
    }
    try {
      player.loadVideoById({ videoId, startSeconds: Math.floor(seekSec), suggestedQuality: 'tiny' });
      player.setPlaybackQuality?.('tiny');
    } catch {
      setError('Failed to load track.');
    }
  }

  const unlockPlayback = useCallback(() => {
    setNeedsUnlock(false);

    if (!ytPlayerRef.current) {
      if (!ytApiReadyRef.current || !window.YT?.Player) {
        return;
      }
      const videoId = pendingVideoId.current || lastSessionRef.current?.current?.videoId || '';
      const seekSec = pendingSeek.current ?? lastSessionRef.current?.positionSec ?? 0;
      createPlayer(videoId, seekSec);
      pendingVideoId.current = null;
      unlockedRef.current = true;
      return;
    }

    const player = ytPlayerRef.current;
    try {
      player.unMute?.();
      unlockedRef.current = true;
    } catch {}
  }, []);

  useEffect(() => {
    const groupId = resolveGroupId();
    groupIdRef.current = groupId;

    if (groupId !== 'default') {
      const { userId, userName, chatTitle } = getTelegramUser();
      fetch(`${API_BASE}?groupId=${encodeURIComponent(groupId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'join', user: userName, userId, chatTitle }),
      }).catch(() => {});
    }
  }, []);

  const poll = useCallback(async () => {
    try {
      const r = await fetch(`${API_BASE}?groupId=${encodeURIComponent(groupIdRef.current)}`, { cache: 'no-store' });
      if (!r.ok) return;
      const s: Session = await r.json();
      syncSession(s);
      setSessionState(s);
      lastSessionRef.current = s;
      setOptimisticPlaying((prev) => (prev !== null && prev === s.isPlaying ? null : prev));
    } catch {}
  }, []);

  function syncSession(s: Session) {
    const player = ytPlayerRef.current;

    if (!s.current) {
      emptyPollStreakRef.current += 1;
      if (emptyPollStreakRef.current < 2) return;

      if (player?.stopVideo) player.stopVideo();
      currentVideoIdRef.current = null;
      pendingVideoId.current = null;
      setNeedsUnlock(false);
      setCurrentTime(0);
      setDuration(0);
      return;
    }
    emptyPollStreakRef.current = 0;

    const { videoId } = s.current;
    const positionSec = s.positionSec || 0;

    if (videoId !== currentVideoIdRef.current) {
      currentVideoIdRef.current = videoId;
      if (s.isPlaying) {
        loadAndPlay(videoId, positionSec);
      } else if (ytReadyRef.current && player?.cueVideoById) {
        player.cueVideoById({ videoId, startSeconds: Math.floor(positionSec), suggestedQuality: 'tiny' });
      } else {
        pendingVideoId.current = videoId;
        pendingSeek.current = positionSec;
      }
      return;
    }

    if (player) {
      const YT = window.YT;
      const state = player.getPlayerState?.();
      if (s.isPlaying && state === YT?.PlayerState?.PAUSED && player.playVideo) {
        player.playVideo();
      }
      if (!s.isPlaying && state === YT?.PlayerState?.PLAYING && player.pauseVideo) {
        player.pauseVideo();
      }
      if (s.isPlaying && player.getCurrentTime) {
        const sinceCreated = Date.now() - playerCreatedAtRef.current;
        const inStartupGrace = sinceCreated < 3000;
        const localPos = player.getCurrentTime() || 0;
        if (!inStartupGrace && Math.abs(localPos - positionSec) > 3 && player.seekTo) {
          player.seekTo(Math.floor(positionSec), true);
        }
      }
    }
  }

  useEffect(() => {
    poll();
    const pollInterval = setInterval(poll, 1000);

    const progressInterval = setInterval(() => {
      const player = ytPlayerRef.current;
      if (player?.getCurrentTime) {
        const cur = player.getCurrentTime() || 0;
        const dur = player.getDuration() || 0;
        setCurrentTime(cur);
        if (dur > 0) setDuration(dur);
      }
    }, 1000);

    const watchdog = setInterval(() => {
      const s = lastSessionRef.current;
      const player = ytPlayerRef.current;
      if (!s || !player || !ytReadyRef.current || !player.getPlayerState) return;
      const YT = window.YT;
      const state = player.getPlayerState();
      const isYtPlaying = state === YT?.PlayerState?.PLAYING || state === YT?.PlayerState?.BUFFERING;
      if (!s.current) {
        if (isYtPlaying) player.stopVideo?.();
      } else if (!s.isPlaying) {
        if (isYtPlaying) player.pauseVideo?.();
      } else if (s.isPlaying && state === YT?.PlayerState?.PAUSED) {
        player.playVideo?.();
      }
      if (s.isPlaying && isYtPlaying && player.isMuted?.()) {
        player.unMute?.();
      }
    }, 500);

    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      poll();
      const player = ytPlayerRef.current;
      if (player?.isMuted?.()) player.unMute?.();
      if (lastSessionRef.current?.isPlaying && player?.playVideo) {
        player.playVideo();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      clearInterval(pollInterval);
      clearInterval(progressInterval);
      clearInterval(watchdog);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [poll]);

  const [optimisticPlaying, setOptimisticPlaying] = useState<boolean | null>(null);

  const sendAction = useCallback(async (action: string, extra: Record<string, any> = {}) => {
    try {
      await fetch(`${API_BASE}?groupId=${encodeURIComponent(groupIdRef.current)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...extra }),
      });
      await poll();
    } catch {}
  }, [poll]);

  const togglePlayPause = useCallback(() => {
    if (isActionPending.current) return;
    isActionPending.current = true;
    setTimeout(() => { isActionPending.current = false; }, 500);

    unlockPlayback();
    const current = lastSessionRef.current;
    if (!current?.current) return;
    const wasPlaying = optimisticPlaying !== null ? optimisticPlaying : current.isPlaying;
    setOptimisticPlaying(!wasPlaying);
    setTimeout(() => setOptimisticPlaying(null), 4000);
    sendAction(wasPlaying ? 'stop' : 'resume');
  }, [sendAction, unlockPlayback, optimisticPlaying]);

  const skip = useCallback(() => sendAction('skip'), [sendAction]);
  const toggleLoop = useCallback(() => sendAction('loop'), [sendAction]);
  const toggleShuffle = useCallback(() => sendAction('shuffle'), [sendAction]);
  const endSession = useCallback(() => sendAction('end_all'), [sendAction]);

  const removeFromQueue = useCallback(
    (index: number) => sendAction('remove_from_queue', { index }),
    [sendAction]
  );

  const seek = useCallback((sec: number) => {
    const player = ytPlayerRef.current;
    if (player?.seekTo) player.seekTo(Math.max(0, sec), true);
    setCurrentTime(sec);
  }, []);

  const sendChatMessage = useCallback(async (text: string, userName: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    try {
      await fetch(`${API_BASE}?groupId=${encodeURIComponent(groupIdRef.current)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'chat', text: trimmed, userName }),
      });
      await poll();
    } catch {}
  }, [poll]);

  const queueTrack = useCallback(
    (track: Track) => {
      unlockPlayback();
      sendAction('queue', {
        videoId: track.videoId,
        title: track.title,
        channel: track.artist,
        thumb: track.imageUrl,
      });
    },
    [sendAction, unlockPlayback]
  );

  const playNow = useCallback(
    (track: Track) => {
      unlockPlayback();
      sendAction('play', {
        videoId: track.videoId,
        title: track.title,
        channel: track.artist,
        thumb: track.imageUrl,
      });
    },
    [sendAction, unlockPlayback]
  );

  const restartTrack = useCallback(() => {
    seek(0);
  }, [seek]);

  const setVolume = useCallback((vol: number) => {
    ytPlayerRef.current?.setVolume?.(vol);
  }, []);

  const currentTrackKey = session?.current ? JSON.stringify(session.current) : null;
  const queueKey = session?.queue ? JSON.stringify(session.queue) : null;
  const messagesKey = session?.messages ? JSON.stringify(session.messages) : null;

  const currentTrack = useMemo(() => toTrack(session?.current ?? null), [currentTrackKey]);
  const queue = useMemo(
    () => (session?.queue ?? []).map((t) => toTrack(t)!) as Track[],
    [queueKey]
  );
  const messages = useMemo(() => session?.messages ?? [], [messagesKey]);

  return {
    groupId: groupIdRef.current,
    session,
    currentTrack,
    queue,
    isPlaying: optimisticPlaying !== null ? optimisticPlaying : !!session?.isPlaying,
    isLoop: !!session?.isLoop,
    isShuffle: !!session?.isShuffle,
    currentTime,
    duration,
    error,
    clearError: () => setError(null),
    togglePlayPause,
    skip,
    restartTrack,
    toggleLoop,
    toggleShuffle,
    endSession,
    removeFromQueue,
    seek,
    queueTrack,
    playNow,
    setVolume,
    needsUnlock,
    unlockPlayback,
    messages,
    sendChatMessage,
  };
}
