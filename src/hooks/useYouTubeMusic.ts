import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from '../game/soundEngine';
import type { YouTubeMusicState } from '../types/game';

interface ParsedYouTubeSource {
  videoId?: string;
  listId?: string;
}

interface YTPlayerInstance {
  mute: () => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (volume: number) => void;
  unMute: () => void;
  loadVideoById: (videoId: string) => void;
  loadPlaylist: (opts: { list: string; listType: 'playlist' }) => void;
  getVideoData?: () => { title?: string; video_id?: string };
  getCurrentTime?: () => number;
  getDuration?: () => number;
  getPlayerState?: () => number;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    el: HTMLElement | string,
    opts: {
      width?: number | string;
      height?: number | string;
      videoId?: string;
      playerVars?: Record<string, string | number | undefined>;
      events?: {
        onReady?: () => void;
        onStateChange?: (event: { data: number }) => void;
        onError?: (event: { data: number }) => void;
      };
    },
  ) => YTPlayerInstance;
  PlayerState: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export function parseYouTubeSource(raw: string): ParsedYouTubeSource | null {
  const input = raw.trim();
  if (!input) return null;

  // Allow raw 11-character video ID directly
  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) {
    return { videoId: input };
  }

  let url: URL;
  try {
    url = new URL(input.startsWith('http') ? input : `https://${input}`);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^www\./, '').toLowerCase();
  if (
    host !== 'youtube.com' &&
    host !== 'm.youtube.com' &&
    host !== 'music.youtube.com' &&
    host !== 'youtu.be' &&
    host !== 'youtube-nocookie.com'
  ) {
    return null;
  }

  const listId = url.searchParams.get('list') || undefined;
  let videoId: string | undefined;

  if (host === 'youtu.be') {
    const seg = url.pathname.split('/').filter(Boolean)[0];
    if (seg && /^[a-zA-Z0-9_-]{11}$/.test(seg)) {
      videoId = seg;
    }
  } else {
    const vParam = url.searchParams.get('v');
    if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) {
      videoId = vParam;
    } else {
      const parts = url.pathname.split('/').filter(Boolean);
      if (
        parts.length >= 2 &&
        (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') &&
        /^[a-zA-Z0-9_-]{11}$/.test(parts[1])
      ) {
        videoId = parts[1];
      }
    }
  }

  if (!videoId && !listId) return null;
  return { videoId, listId };
}

let ytApiPromise: Promise<YTNamespace> | null = null;

export function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Browser required'));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    let settled = false;
    const timeoutId = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      ytApiPromise = null;
      reject(new Error('YouTube API timeout'));
    }, 10000);

    const finishResolve = () => {
      if (settled) return;
      if (window.YT?.Player) {
        settled = true;
        window.clearTimeout(timeoutId);
        resolve(window.YT);
      }
    };

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      finishResolve();
    };

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src*="youtube.com/iframe_api"]',
    );
    if (existing) {
      // Poll briefly in case script already loaded before callback hooked
      const pollId = window.setInterval(() => {
        if (window.YT?.Player) {
          window.clearInterval(pollId);
          finishResolve();
        } else if (settled) {
          window.clearInterval(pollId);
        }
      }, 100);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      ytApiPromise = null;
      reject(new Error('YouTube API blocked'));
    };
    document.head.appendChild(script);
  });

  return ytApiPromise;
}

const INITIAL_MUSIC_STATE: YouTubeMusicState = {
  hasSource: false,
  sourceUrl: '',
  title: '',
  isPlaying: false,
  isBuffering: false,
  needsInteraction: false,
  volume: 55,
  loop: true,
  currentTime: 0,
  duration: 0,
  error: null,
};

export function useYouTubeMusic() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const readyRef = useRef(false);
  const creatingRef = useRef(false);
  const pendingSourceRef = useRef<ParsedYouTubeSource | null>(null);
  const watchdogRef = useRef<number | null>(null);

  const volumeRef = useRef(INITIAL_MUSIC_STATE.volume);
  const loopRef = useRef(INITIAL_MUSIC_STATE.loop);
  const isPlayingRef = useRef(false);
  const hasSourceRef = useRef(false);

  const [state, setState] = useState<YouTubeMusicState>(INITIAL_MUSIC_STATE);

  const clearWatchdog = useCallback(() => {
    if (watchdogRef.current !== null) {
      window.clearTimeout(watchdogRef.current);
      watchdogRef.current = null;
    }
  }, []);

  const armAutoplayWatchdog = useCallback(() => {
    clearWatchdog();
    watchdogRef.current = window.setTimeout(() => {
      watchdogRef.current = null;
      if (!hasSourceRef.current || isPlayingRef.current) return;
      setState((prev) => {
        if (!prev.hasSource || prev.isPlaying || prev.error) return prev;
        return {
          ...prev,
          isBuffering: false,
          needsInteraction: true,
        };
      });
    }, 2200);
  }, [clearWatchdog]);

  // Automatically soften game SFX whenever YouTube background music plays
  useEffect(() => {
    soundEngine.setMusicDucking(state.isPlaying);
    return () => {
      soundEngine.setMusicDucking(false);
    };
  }, [state.isPlaying]);

  // Poll playback progress & refreshed video title while playing
  useEffect(() => {
    if (!state.isPlaying) return;
    const id = window.setInterval(() => {
      const player = playerRef.current;
      if (!player) return;
      const currentTime = player.getCurrentTime?.() ?? 0;
      const duration = player.getDuration?.() ?? 0;
      const videoTitle = player.getVideoData?.()?.title?.trim();
      setState((prev) => ({
        ...prev,
        currentTime,
        duration: duration > 0 ? duration : prev.duration,
        title: videoTitle || prev.title,
      }));
    }, 500);
    return () => window.clearInterval(id);
  }, [state.isPlaying]);

  const playParsedSource = useCallback(
    (player: YTPlayerInstance, parsed: ParsedYouTubeSource) => {
      player.unMute();
      player.setVolume(volumeRef.current);
      if (parsed.videoId) {
        player.loadVideoById(parsed.videoId);
      } else if (parsed.listId) {
        player.loadPlaylist({ list: parsed.listId, listType: 'playlist' });
      }
      player.playVideo();
      armAutoplayWatchdog();
    },
    [armAutoplayWatchdog],
  );

  const initPlayer = useCallback(async () => {
    if (playerRef.current || creatingRef.current) return;
    const hostEl = hostRef.current;
    if (!hostEl) return;

    creatingRef.current = true;
    try {
      const YT = await loadYouTubeIframeApi();
      if (playerRef.current || !hostRef.current) return;

      // Mount inside a fresh child element so hostRef.current is never replaced by YT
      hostEl.innerHTML = '';
      const target = document.createElement('div');
      target.style.width = '100%';
      target.style.height = '100%';
      hostEl.appendChild(target);

      const player = new YT.Player(target, {
        width: '100%',
        height: '100%',
        playerVars: {
          autoplay: 1,
          controls: 1,
          disablekb: 1,
          fs: 0,
          iv_load_policy: 3,
          modestbranding: 1,
          rel: 0,
          playsinline: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: () => {
            readyRef.current = true;
            player.unMute();
            player.setVolume(volumeRef.current);
            const nextPending = pendingSourceRef.current;
            pendingSourceRef.current = null;
            if (nextPending) {
              playParsedSource(player, nextPending);
            }
          },
          onStateChange: (evt) => {
            const YTState = window.YT?.PlayerState;
            if (!YTState) return;

            const videoTitle = player.getVideoData?.()?.title?.trim();
            const duration = player.getDuration?.() ?? 0;

            if (evt.data === YTState.PLAYING) {
              clearWatchdog();
              isPlayingRef.current = true;
              setState((prev) => ({
                ...prev,
                isPlaying: true,
                isBuffering: false,
                needsInteraction: false,
                error: null,
                title: videoTitle || prev.title || 'YouTube Müzik',
                duration: duration > 0 ? duration : prev.duration,
              }));
            } else if (evt.data === YTState.PAUSED) {
              clearWatchdog();
              isPlayingRef.current = false;
              setState((prev) => ({
                ...prev,
                isPlaying: false,
                isBuffering: false,
              }));
            } else if (evt.data === YTState.BUFFERING) {
              setState((prev) => ({
                ...prev,
                isBuffering: true,
                title: videoTitle || prev.title,
              }));
            } else if (evt.data === YTState.CUED) {
              isPlayingRef.current = false;
              setState((prev) => ({
                ...prev,
                isPlaying: false,
                isBuffering: false,
                title: videoTitle || prev.title,
              }));
            } else if (evt.data === YTState.ENDED) {
              isPlayingRef.current = false;
              if (loopRef.current) {
                player.seekTo(0, true);
                player.playVideo();
              } else {
                setState((prev) => ({
                  ...prev,
                  isPlaying: false,
                  isBuffering: false,
                  currentTime: prev.duration,
                }));
              }
            }
          },
          onError: (evt) => {
            clearWatchdog();
            isPlayingRef.current = false;
            let msg = 'YouTube videosu oynatılamadı.';
            if (evt.data === 101 || evt.data === 150) {
              msg = 'Bu video harici oynatmaya kapalı; başka bir YouTube linki deneyin.';
            } else if (evt.data === 100) {
              msg = 'Video bulunamadı veya gizli.';
            } else if (evt.data === 2) {
              msg = 'Geçersiz YouTube adresi.';
            }
            setState((prev) => ({
              ...prev,
              isPlaying: false,
              isBuffering: false,
              needsInteraction: false,
              error: msg,
            }));
          },
        },
      });

      playerRef.current = player;
    } catch {
      if (hasSourceRef.current) {
        setState((prev) => ({
          ...prev,
          isPlaying: false,
          isBuffering: false,
          error: 'YouTube oynatıcısı yüklenemedi (bağlantı veya reklam engelleyici kontrol edin).',
        }));
      }
    } finally {
      creatingRef.current = false;
    }
  }, [clearWatchdog, playParsedSource]);

  // Preload YouTube IFrame API & pre-warm player on mount so first Play preserves user gesture
  useEffect(() => {
    void initPlayer();
    return () => {
      clearWatchdog();
      try {
        playerRef.current?.destroy();
      } catch {
        // Ignore teardown issues
      }
      playerRef.current = null;
      readyRef.current = false;
    };
  }, [clearWatchdog, initPlayer]);

  const loadUrl = useCallback(
    (rawUrl: string): boolean => {
      const parsed = parseYouTubeSource(rawUrl);
      if (!parsed) {
        setState((prev) => ({
          ...prev,
          error: 'Geçerli bir YouTube video veya liste adresi girin.',
        }));
        return false;
      }

      hasSourceRef.current = true;
      isPlayingRef.current = false;
      setState((prev) => ({
        ...prev,
        hasSource: true,
        sourceUrl: rawUrl.trim(),
        title: parsed.videoId ? `YouTube · ${parsed.videoId}` : 'YouTube Çalma Listesi',
        isPlaying: false,
        isBuffering: true,
        needsInteraction: false,
        currentTime: 0,
        duration: 0,
        error: null,
      }));

      if (playerRef.current && readyRef.current) {
        pendingSourceRef.current = null;
        playParsedSource(playerRef.current, parsed);
      } else {
        pendingSourceRef.current = parsed;
        void initPlayer();
      }
      return true;
    },
    [initPlayer, playParsedSource],
  );

  const togglePlay = useCallback(() => {
    const player = playerRef.current;
    if (!player || !readyRef.current || !hasSourceRef.current) return;

    if (isPlayingRef.current) {
      player.pauseVideo();
    } else {
      player.unMute();
      player.setVolume(volumeRef.current);
      player.playVideo();
      armAutoplayWatchdog();
    }
  }, [armAutoplayWatchdog]);

  const stop = useCallback(() => {
    clearWatchdog();
    hasSourceRef.current = false;
    isPlayingRef.current = false;
    pendingSourceRef.current = null;
    try {
      playerRef.current?.stopVideo();
    } catch {
      // Ignore stop error if not yet initialized
    }
    setState((prev) => ({
      ...prev,
      hasSource: false,
      sourceUrl: '',
      title: '',
      isPlaying: false,
      isBuffering: false,
      needsInteraction: false,
      currentTime: 0,
      duration: 0,
      error: null,
    }));
  }, [clearWatchdog]);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(vol)));
    volumeRef.current = clamped;
    if (playerRef.current && readyRef.current) {
      playerRef.current.unMute();
      playerRef.current.setVolume(clamped);
    }
    setState((prev) => ({ ...prev, volume: clamped }));
  }, []);

  const toggleLoop = useCallback(() => {
    setState((prev) => {
      const next = !prev.loop;
      loopRef.current = next;
      return { ...prev, loop: next };
    });
  }, []);

  return {
    hostRef,
    music: state,
    loadUrl,
    togglePlay,
    stop,
    setVolume,
    toggleLoop,
  };
}
