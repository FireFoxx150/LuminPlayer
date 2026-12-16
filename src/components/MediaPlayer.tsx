import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  MediaItem,
  SubtitleSettings,
  AudioSettings,
  VideoEffects,
  PlaybackState,
} from '../types/media';
import { audioEngine } from '../services/audioEngine';
import { mpvVideo, sendMpv, type MpvTracks } from '../services/mpvVideo';
import { mediaSessionManager } from '../services/mediaSession';
import { formatTimestamp } from '../services/subtitleParser';
import { KeyBindings, findAction, normalizeKey } from '../services/keybindings';
import { loadBookmarks, saveBookmarks, toggleBookmark } from '../services/bookmarks';
import {
  loadResumeMap,
  resumeTarget,
  saveResumePosition,
} from '../services/resumePositions';
import { loadTrackChoice, saveTrackChoice, trackChoiceKey } from '../services/trackChoices';
import { nextChapterTime, previousChapterTime, type Chapter } from '../services/chapters';
import { SubtitleOverlay } from './SubtitleOverlay';
import {
  Play,
  Pause,
  Square,
  SkipBack,
  SkipForward,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Volume1,
  Maximize,
  Minimize,
  Sliders,
  Subtitles,
  Film,
  Camera,
  PictureInPicture,
  Repeat,
  Radio,
  Music,
  Tv,
} from 'lucide-react';

interface StatsSnapshot {
  dropped: number;
  total: number;
  bufferAhead: number;
  resolution: string;
}

interface MediaPlayerProps {
  currentTrack: MediaItem | null;
  playlist: MediaItem[];
  onNextTrack: () => void;
  onPrevTrack: () => void;
  onOpenPlaylist: () => void;
  onOpenEqualizer: () => void;
  onOpenSubtitles: () => void;
  onOpenVideoEffects: () => void;
  onOpenMediaInfo: () => void;
  onOpenShortcuts: () => void;
  subtitleSettings: SubtitleSettings;
  audioSettings: AudioSettings;
  videoEffects: VideoEffects;
  onUpdateSubtitleSettings: (settings: Partial<SubtitleSettings>) => void;
  onCurrentTimeChange?: (time: number) => void;
  seekToRef?: React.MutableRefObject<((time: number) => void) | null>;
  keyBindings: KeyBindings;
  onResetVideoEffects: () => void;
}

// mpv applies the aspect ratio itself; 0 means the picture's own ratio.
function aspectRatioValue(aspect: VideoEffects['aspectRatio']): number {
  switch (aspect) {
    case '16:9': return 16 / 9;
    case '4:3': return 4 / 3;
    case '21:9': return 21 / 9;
    case '1.85:1': return 1.85;
    case '2.35:1': return 2.35;
    case '1:1': return 1;
    default: return 0;
  }
}

export const MediaPlayer: React.FC<MediaPlayerProps> = ({
  currentTrack,
  playlist,
  onNextTrack,
  onPrevTrack,
  onOpenPlaylist,
  onOpenEqualizer,
  onOpenSubtitles,
  onOpenVideoEffects,
  onOpenMediaInfo,
  onOpenShortcuts,
  subtitleSettings,
  audioSettings,
  videoEffects,
  onUpdateSubtitleSettings,
  onCurrentTimeChange,
  seekToRef,
  keyBindings,
  onResetVideoEffects,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const frameCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controlsTimeoutRef = useRef<number | null>(null);

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1.0); // 0.0 to 1.0 (with preamp giving up to 200%)
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [showControls, setShowControls] = useState(true);
  const [showRemainingTime, setShowRemainingTime] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [loopPointA, setLoopPointA] = useState<number | null>(null);
  const [loopPointB, setLoopPointB] = useState<number | null>(null);
  const [bookmarks, setBookmarks] = useState<number[]>([]);
  // A second, muted element decodes frames for the hover preview on the scrub bar.
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Playback statistics overlay (toggled by the stats shortcut)
  const [showStats, setShowStats] = useState(false);
  const [statsSnapshot, setStatsSnapshot] = useState<StatsSnapshot | null>(null);
  const lastResumeSaveRef = useRef(0);
  const [tracks, setTracks] = useState<MpvTracks>(mpvVideo.tracks);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  // The file whose saved track choices were already applied, so they don't fight the user's later picks.
  const appliedTracksRef = useRef<string | null>(null);

  // Playback runs in the mpv helper. The mpv stand-in takes the element's place and draws into the frame canvas.
  useEffect(() => {
    videoRef.current = mpvVideo as unknown as HTMLVideoElement;
    mpvVideo.attachCanvas(frameCanvasRef.current);
    return () => mpvVideo.attachCanvas(null);
  }, []);

  // When a file's tracks arrive, apply the choice remembered for it, once per file.
  useEffect(() => {
    const onTracks = () => {
      setTracks(mpvVideo.tracks);
      const { list, aid, sid } = mpvVideo.tracks;
      if (list.length === 0) {
        appliedTracksRef.current = null;
        return;
      }
      const key = trackChoiceKey(mpvVideo.currentSrc);
      if (!key || appliedTracksRef.current === key) return;
      appliedTracksRef.current = key;
      const saved = loadTrackChoice(key);
      if (saved.audio !== undefined && String(saved.audio) !== aid && list.some((t) => t.type === 'audio' && t.id === saved.audio)) {
        sendMpv({ type: 'track', kind: 'audio', id: saved.audio });
      }
      const subtitleOk = saved.subtitle === 'no' || list.some((t) => t.type === 'sub' && t.id === saved.subtitle);
      if (saved.subtitle !== undefined && String(saved.subtitle) !== sid && subtitleOk) {
        sendMpv({ type: 'track', kind: 'subtitle', id: saved.subtitle });
      }
    };
    mpvVideo.addEventListener('trackschange', onTracks);
    return () => mpvVideo.removeEventListener('trackschange', onTracks);
  }, []);

  useEffect(() => {
    const onChapters = () => setChapters(mpvVideo.chapters);
    mpvVideo.addEventListener('chapterschange', onChapters);
    return () => mpvVideo.removeEventListener('chapterschange', onChapters);
  }, []);

  // Picks an embedded audio or subtitle track now and remembers the pick for this file.
  const pickTrack = (kind: 'audio' | 'subtitle', id: number | 'no') => {
    sendMpv({ type: 'track', kind, id });
    const key = trackChoiceKey(mpvVideo.currentSrc);
    if (key) saveTrackChoice(key, kind === 'audio' ? { audio: id as number } : { subtitle: id });
  };

  // The picture is rendered at the stage's size (capped at 1920x1080), so it stays sharp when the
  // window or fullscreen changes. mpv letterboxes inside the frame, so the canvas never distorts it.
  useEffect(() => {
    const stage = frameCanvasRef.current?.parentElement;
    if (!stage) return;
    let timer: number | null = null;
    let lastSize = '';
    const send = () => {
      const dpr = window.devicePixelRatio || 1;
      const width = Math.min(1920, Math.max(320, Math.round((stage.clientWidth * dpr) / 2) * 2));
      const height = Math.min(1080, Math.max(180, Math.round((stage.clientHeight * dpr) / 2) * 2));
      const key = `${width}x${height}`;
      if (key === lastSize) return;
      lastSize = key;
      sendMpv({ type: 'size', width, height });
    };
    const observer = new ResizeObserver(() => {
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(send, 120);
    });
    observer.observe(stage);
    send();
    return () => {
      observer.disconnect();
      if (timer !== null) window.clearTimeout(timer);
    };
  }, []);

  // Equalizer, visualizer, picture effects and aspect run in mpv. The settings are sent on start and on change.
  useEffect(() => {
    audioEngine.sync();
  }, []);
  useEffect(() => {
    sendMpv({ type: 'visualizer', mode: audioSettings.visualizerMode, theme: audioSettings.visualizerTheme });
  }, [audioSettings.visualizerMode, audioSettings.visualizerTheme]);
  useEffect(() => {
    sendMpv({
      type: 'effects',
      brightness: videoEffects.brightness,
      contrast: videoEffects.contrast,
      saturation: videoEffects.saturation,
      hue: videoEffects.hue,
      invert: videoEffects.invert,
      sepia: videoEffects.sepia,
      grayscale: videoEffects.grayscale,
      blur: videoEffects.blur,
      flip: videoEffects.flipH,
    });
    sendMpv({
      type: 'aspect',
      ratio: aspectRatioValue(videoEffects.aspectRatio),
      fill: videoEffects.aspectRatio === 'fill',
    });
  }, [videoEffects]);

  // OSD (On-Screen Display) Banner State
  const [osdMessage, setOsdMessage] = useState<string | null>(null);
  const [osdIcon, setOsdIcon] = useState<string>('info');
  const osdTimeoutRef = useRef<number | null>(null);

  // Scrub bar hover state
  const [scrubHoverTime, setScrubHoverTime] = useState<number | null>(null);
  const [scrubHoverPercent, setScrubHoverPercent] = useState<number>(0);

  // Trigger OSD notification
  const showOsd = useCallback((message: string, icon: string = 'info') => {
    setOsdMessage(message);
    setOsdIcon(icon);
    if (osdTimeoutRef.current) {
      window.clearTimeout(osdTimeoutRef.current);
    }
    osdTimeoutRef.current = window.setTimeout(() => {
      setOsdMessage(null);
    }, 1600);
  }, []);

  // Controls auto-hide on inactivity
  const resetControlsTimeout = useCallback(() => {
    setShowControls(true);
    if (controlsTimeoutRef.current) {
      window.clearTimeout(controlsTimeoutRef.current);
    }
    controlsTimeoutRef.current = window.setTimeout(() => {
      if (isPlaying) {
        setShowControls(false);
      }
    }, 3200);
  }, [isPlaying]);

  // Handle Play/Pause
  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      video.play().then(() => {
        setIsPlaying(true);
        mediaSessionManager.updatePlaybackState(true);
        showOsd('Play', 'play');
      }).catch((err) => {
        console.warn('Playback error:', err);
      });
    } else {
      video.pause();
      setIsPlaying(false);
      mediaSessionManager.updatePlaybackState(false);
      showOsd('Pause', 'pause');
    }
  }, [showOsd]);

  // Handle Stop
  const handleStop = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    video.currentTime = 0;
    setIsPlaying(false);
    setCurrentTime(0);
    mediaSessionManager.updatePlaybackState(false);
    showOsd('Stop', 'stop');
  }, [showOsd]);

  // Seek relative
  const seekRelative = useCallback((seconds: number) => {
    const video = videoRef.current;
    if (!video) return;
    const target = Math.max(0, Math.min(video.duration || 0, video.currentTime + seconds));
    video.currentTime = target;
    setCurrentTime(target);
    showOsd(`${seconds > 0 ? '+' : ''}${seconds}s (${formatTimestamp(target)})`, 'seek');
  }, [showOsd]);

  // Seek to absolute position
  const seekTo = useCallback((seconds: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = seconds;
    setCurrentTime(seconds);
  }, []);

  useEffect(() => {
    if (seekToRef) {
      seekToRef.current = seekTo;
    }
  }, [seekToRef, seekTo]);

  // Volume & Overdrive handling
  const handleVolumeChange = useCallback((newVol: number) => {
    const video = videoRef.current;
    if (!video) return;
    
    // mpv applies volume up to 200% (VLC-style overdrive)
    const clamped = Math.max(0, Math.min(2.0, newVol));
    setVolume(clamped);
    video.volume = clamped;

    if (clamped === 0) {
      setIsMuted(true);
      video.muted = true;
    } else if (isMuted) {
      setIsMuted(false);
      video.muted = false;
    }

    const pct = Math.round(clamped * 100);
    showOsd(pct > 100 ? `Volume: ${pct}% (VLC Overdrive)` : `Volume: ${pct}%`, 'volume');
  }, [isMuted, showOsd]);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const nextMute = !isMuted;
    setIsMuted(nextMute);
    video.muted = nextMute;
    showOsd(nextMute ? 'Mute' : `Volume: ${Math.round(volume * 100)}%`, nextMute ? 'mute' : 'volume');
  }, [isMuted, volume, showOsd]);

  // Playback Rate
  const changePlaybackRate = useCallback((delta: number) => {
    const video = videoRef.current;
    if (!video) return;
    const newRate = Math.max(0.25, Math.min(4.0, Math.round((video.playbackRate + delta) * 10) / 10));
    video.playbackRate = newRate;
    setPlaybackRate(newRate);
    showOsd(`Speed: ${newRate}x`, 'speed');
  }, [showOsd]);

  // Zoom is kept as a log2 level (0 = 100%), in quarter steps from 50% to 800%.
  // The focus point (0 to 1 across the picture) is where a zoomed picture is looked at; dragging moves it.
  const zoomRef = useRef(0);
  const focusRef = useRef({ x: 0.5, y: 0.5 });
  const suppressClickRef = useRef(false);
  const applyZoom = useCallback((level: number) => {
    const next = Math.min(3, Math.max(-1, Math.round(level * 4) / 4));
    zoomRef.current = next;
    if (next <= 0) focusRef.current = { x: 0.5, y: 0.5 };
    sendMpv({ type: 'zoom', level: next, x: focusRef.current.x, y: focusRef.current.y });
    const stage = frameCanvasRef.current?.parentElement;
    if (stage) stage.style.cursor = next > 0 ? 'grab' : '';
    showOsd(`Zoom ${Math.round(Math.pow(2, next) * 100)}%`, 'info');
  }, [showOsd]);

  const stepFrame = useCallback((direction: 'forward' | 'back') => {
    sendMpv({ type: 'step', direction });
    showOsd(direction === 'forward' ? 'Next frame' : 'Previous frame', 'info');
  }, [showOsd]);

  // Ctrl+wheel zooms the picture instead of the page.
  useEffect(() => {
    const stage = frameCanvasRef.current?.parentElement;
    if (!stage) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      applyZoom(zoomRef.current + (e.deltaY < 0 ? 0.25 : -0.25));
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, [applyZoom]);

  // Dragging a zoomed picture pans it. A drag is not a click, so releasing it does not toggle playback.
  useEffect(() => {
    const stage = frameCanvasRef.current?.parentElement;
    if (!stage) return;
    let start: { x: number; y: number } | null = null;
    let last: { x: number; y: number } | null = null;
    let moved = false;
    let frame = 0;
    const sendFocus = () => {
      frame = 0;
      sendMpv({ type: 'zoom', level: zoomRef.current, x: focusRef.current.x, y: focusRef.current.y });
    };
    const onDown = (e: MouseEvent) => {
      suppressClickRef.current = false;
      if (e.button !== 0 || zoomRef.current <= 0) return;
      start = { x: e.clientX, y: e.clientY };
      last = start;
      moved = false;
    };
    const onMove = (e: MouseEvent) => {
      if (!start || !last) return;
      if (!moved) {
        if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 4) return;
        moved = true;
      }
      const dx = e.clientX - last.x;
      const dy = e.clientY - last.y;
      last = { x: e.clientX, y: e.clientY };
      // Dragging right moves the picture right, so the visible part moves left across the source.
      const f = Math.pow(2, zoomRef.current);
      const span = 1 - 1 / f;
      const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
      focusRef.current = {
        x: clamp01(focusRef.current.x - dx / (stage.clientWidth * f) / span),
        y: clamp01(focusRef.current.y - dy / (stage.clientHeight * f) / span),
      };
      if (!frame) frame = requestAnimationFrame(sendFocus);
    };
    const onUp = () => {
      if (moved) suppressClickRef.current = true;
      start = null;
      last = null;
      moved = false;
    };
    stage.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      stage.removeEventListener('mousedown', onDown);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const setExactPlaybackRate = useCallback((rate: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.playbackRate = rate;
    setPlaybackRate(rate);
    showOsd(`Speed: ${rate}x`, 'speed');
  }, [showOsd]);

  // Fullscreen toggle
  const toggleFullscreen = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    if (!document.fullscreenElement) {
      container.requestFullscreen().then(() => {
        setIsFullscreen(true);
        showOsd('Fullscreen', 'fullscreen');
      }).catch((err) => {
        console.warn('Fullscreen request error:', err);
      });
    } else {
      document.exitFullscreen().then(() => {
        setIsFullscreen(false);
        showOsd('Exit Fullscreen', 'fullscreen');
      }).catch((err) => {
        console.warn('Fullscreen exit error:', err);
      });
    }
  }, [showOsd]);

  // Picture in Picture
  const togglePiP = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;

    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
        showOsd('Exit Picture-in-Picture', 'pip');
      } else if (document.pictureInPictureEnabled) {
        await video.requestPictureInPicture();
        showOsd('Picture-in-Picture Active', 'pip');
      }
    } catch (e) {
      console.warn('PiP error:', e);
    }
  }, [showOsd]);

  // Frame Capture / Screenshot
  const takeScreenshot = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    if (!(video instanceof HTMLVideoElement)) {
      showOsd('Snapshots are not available with mpv playback yet', 'camera');
      return;
    }

    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Apply video effects filter if applicable
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        // Include hundredths so a series of frames taken in one second get distinct names.
        const filename = `${(currentTrack?.title || 'video').replace(/[^a-z0-9_-]/gi, '_')}_${formatTimestamp(video.currentTime).replace(/:/g, '-')}_${video.currentTime.toFixed(2).replace('.', '-')}.png`;
        a.href = url;
        a.download = filename;
        a.click();
        // Revoke after the browser has had time to start the download.
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        showOsd(`Snapshot Captured (${video.videoWidth}x${video.videoHeight})`, 'camera');
      }, 'image/png');
    } catch (e) {
      console.warn('Screenshot error:', e);
    }
  }, [currentTrack, showOsd]);

  // Five frames, one second apart, for a quick look at a moment's motion.
  const snapshotTimerRef = useRef<number | null>(null);
  const stopSnapshotSeries = useCallback(() => {
    if (snapshotTimerRef.current !== null) {
      window.clearInterval(snapshotTimerRef.current);
      snapshotTimerRef.current = null;
    }
  }, []);
  const takeSnapshotSeries = useCallback(() => {
    stopSnapshotSeries();
    takeScreenshot();
    let taken = 1;
    snapshotTimerRef.current = window.setInterval(() => {
      takeScreenshot();
      taken++;
      if (taken >= 5) stopSnapshotSeries();
    }, 1000);
  }, [takeScreenshot, stopSnapshotSeries]);
  // A series belongs to the file it started on: stop it when the track changes or the player unmounts.
  useEffect(() => () => stopSnapshotSeries(), [currentTrack, stopSnapshotSeries]);

  // Bookmarks belong to a file. Local files are only kept for this session.
  const bookmarkKey = currentTrack?.src ?? null;
  const isLocalBookmarkKey = !!bookmarkKey && bookmarkKey.startsWith('blob:');
  useEffect(() => {
    setBookmarks(bookmarkKey && !isLocalBookmarkKey ? loadBookmarks()[bookmarkKey] ?? [] : []);
  }, [bookmarkKey, isLocalBookmarkKey]);

  const handleToggleBookmark = useCallback(() => {
    const video = videoRef.current;
    if (!video || !bookmarkKey) return;
    const next = toggleBookmark(bookmarks, video.currentTime);
    setBookmarks(next);
    if (!isLocalBookmarkKey) {
      const map = loadBookmarks();
      if (next.length > 0) map[bookmarkKey] = next;
      else delete map[bookmarkKey];
      saveBookmarks(map);
    }
    const added = next.length > bookmarks.length;
    showOsd(added ? `Bookmark added at ${formatTimestamp(video.currentTime)}` : 'Bookmark removed');
  }, [bookmarkKey, bookmarks, isLocalBookmarkKey, showOsd]);

  // Scrub preview: only for files with video. Streams are skipped to avoid a second live connection.
  const canPreviewFrames = !!currentTrack && currentTrack.type === 'video' && !currentTrack.src.includes('.m3u8');
  useEffect(() => {
    const pv = previewVideoRef.current;
    if (!pv) return;
    if (canPreviewFrames && currentTrack) {
      pv.src = currentTrack.src;
    } else {
      pv.removeAttribute('src');
    }
  }, [currentTrack, canPreviewFrames]);

  useEffect(() => {
    const pv = previewVideoRef.current;
    if (!pv) return;
    const drawFrame = () => {
      const canvas = previewCanvasRef.current;
      if (!canvas || !pv.videoWidth) return;
      canvas.height = Math.round((canvas.width * pv.videoHeight) / pv.videoWidth);
      canvas.getContext('2d')?.drawImage(pv, 0, 0, canvas.width, canvas.height);
    };
    pv.addEventListener('seeked', drawFrame);
    return () => pv.removeEventListener('seeked', drawFrame);
  }, []);

  useEffect(() => {
    const pv = previewVideoRef.current;
    if (scrubHoverTime === null || !pv || !pv.src) return;
    pv.currentTime = scrubHoverTime;
  }, [scrubHoverTime]);

  // A-B Loop Point Handling
  const handleToggleLoopPoint = useCallback(() => {
    if (loopPointA === null) {
      setLoopPointA(currentTime);
      showOsd(`Loop Point A set: ${formatTimestamp(currentTime)}`, 'loop');
    } else if (loopPointB === null) {
      if (currentTime > loopPointA) {
        setLoopPointB(currentTime);
        showOsd(`Loop A-B Active: ${formatTimestamp(loopPointA)} ➔ ${formatTimestamp(currentTime)}`, 'loop');
      } else {
        setLoopPointA(currentTime);
        showOsd(`Loop Point A reset: ${formatTimestamp(currentTime)}`, 'loop');
      }
    } else {
      setLoopPointA(null);
      setLoopPointB(null);
      showOsd('A-B Loop Cleared', 'loop');
    }
  }, [loopPointA, loopPointB, currentTime, showOsd]);

  // Setup Media Source and HLS Stream Decoder
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    // Queue emptied: stop the element so the last track doesn't keep playing.
    if (!currentTrack) {
      video.pause();
      video.removeAttribute('src');
      setIsPlaying(false);
      return;
    }

    // mpv opens local files, HTTP and HLS streams alike.
    video.src = currentTrack.src;
    video.play().then(() => setIsPlaying(true)).catch(() => {});
    mediaSessionManager.updateMetadata(currentTrack);

    setLoopPointA(null);
    setLoopPointB(null);
  }, [currentTrack]);

  // Desktop menu bar commands that belong to the player (see App.tsx for the others)
  useEffect(() => {
    const onMenu = (e: Event) => {
      switch ((e as CustomEvent<string>).detail) {
        case 'play':
          togglePlay();
          break;
        case 'fullscreen':
          toggleFullscreen();
          break;
        case 'screenshot':
          takeScreenshot();
          break;
        case 'snapshotSeries':
          takeSnapshotSeries();
          break;
        case 'stats':
          setShowStats((v) => !v);
          break;
      }
    };
    window.addEventListener('lumin-menu', onMenu);
    return () => window.removeEventListener('lumin-menu', onMenu);
  }, [togglePlay, toggleFullscreen, takeScreenshot, takeSnapshotSeries]);

  // Register Hardware Keyboard Media Session handlers
  useEffect(() => {
    mediaSessionManager.registerHandlers({
      onPlay: () => {
        videoRef.current?.play();
        setIsPlaying(true);
        showOsd('Play (Media Key)', 'play');
      },
      onPause: () => {
        videoRef.current?.pause();
        setIsPlaying(false);
        showOsd('Pause (Media Key)', 'pause');
      },
      onStop: () => {
        handleStop();
      },
      onPrev: () => {
        onPrevTrack();
        showOsd('Previous Track', 'prev');
      },
      onNext: () => {
        onNextTrack();
        showOsd('Next Track', 'next');
      },
      onSeekBackward: (offset = 10) => {
        seekRelative(-offset);
      },
      onSeekForward: (offset = 10) => {
        seekRelative(offset);
      },
      onSeekTo: (pos) => {
        seekTo(pos);
      },
    });
  }, [handleStop, onPrevTrack, onNextTrack, seekRelative, seekTo, showOsd]);

  // Video Event Listeners (timeupdate, progress, ended, A-B loop check)
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleTimeUpdate = () => {
      setCurrentTime(video.currentTime);
      onCurrentTimeChange?.(video.currentTime);
      mediaSessionManager.updatePositionState(video.duration, video.playbackRate, video.currentTime);

      // Remember the position every few seconds, but not while a seek is landing.
      const now = Date.now();
      if (!video.seeking && now - lastResumeSaveRef.current > 2000) {
        lastResumeSaveRef.current = now;
        saveResumePosition(video.currentSrc, video.currentTime, video.duration);
      }

      // Check A-B loop
      if (loopPointA !== null && loopPointB !== null) {
        if (video.currentTime >= loopPointB || video.currentTime < loopPointA) {
          video.currentTime = loopPointA;
        }
      }
    };

    const handleLoadedMetadata = () => {
      setDuration(video.duration || 0);
      setPlaybackRate(video.playbackRate || 1.0);

      const target = resumeTarget(loadResumeMap()[video.currentSrc], video.duration);
      if (target !== null) {
        video.currentTime = target;
        showOsd(`Resumed at ${formatTimestamp(target)}`, 'play');
      }
    };

    const handlePause = () => {
      if (!video.seeking) {
        saveResumePosition(video.currentSrc, video.currentTime, video.duration);
      }
    };

    // Cached files may never fire `progress`, so also refresh on load events,
    // and reset to 0 when a new file empties the buffer.
    const handleProgress = () => {
      setBuffered(
        video.buffered.length > 0 ? video.buffered.end(video.buffered.length - 1) : 0,
      );
    };

    const handleEnded = () => {
      setIsPlaying(false);
      mediaSessionManager.updatePlaybackState(false);
      // Finished files are forgotten, so they start over next time.
      saveResumePosition(video.currentSrc, video.duration, video.duration);
      onNextTrack();
    };

    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    const handleDuration = () => setDuration(video.duration || 0);
    const handlePlay = () => {
      setIsPlaying(true);
      mediaSessionManager.updatePlaybackState(true);
    };
    const handlePauseState = () => {
      setIsPlaying(false);
      mediaSessionManager.updatePlaybackState(false);
    };

    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('durationchange', handleDuration);
    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePauseState);
    const bufferEvents = ['progress', 'emptied', 'loadedmetadata', 'loadeddata', 'canplaythrough', 'seeked'] as const;
    bufferEvents.forEach((name) => video.addEventListener(name, handleProgress));
    video.addEventListener('ended', handleEnded);
    video.addEventListener('pause', handlePause);
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    return () => {
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('durationchange', handleDuration);
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePauseState);
      bufferEvents.forEach((name) => video.removeEventListener(name, handleProgress));
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('pause', handlePause);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [loopPointA, loopPointB, onNextTrack]);

  // Global Keyboard Shortcuts Listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if typing in an input or textarea
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) {
        return;
      }

      const action = findAction(keyBindings, normalizeKey(e));
      if (!action) return;
      e.preventDefault();

      switch (action) {
        case 'play':
          togglePlay();
          break;
        case 'seekBack':
          seekRelative(-5);
          break;
        case 'seekBackFine':
          seekRelative(-1);
          break;
        case 'seekForward':
          seekRelative(5);
          break;
        case 'seekForwardFine':
          seekRelative(1);
          break;
        case 'jumpBack':
          seekRelative(-10);
          break;
        case 'jumpForward':
          seekRelative(10);
          break;
        case 'chapterPrev': {
          const time = previousChapterTime(mpvVideo.chapters, mpvVideo.currentTime);
          if (time !== null) seekTo(time);
          break;
        }
        case 'chapterNext': {
          const time = nextChapterTime(mpvVideo.chapters, mpvVideo.currentTime);
          if (time !== null) seekTo(time);
          break;
        }
        case 'volumeUp':
          handleVolumeChange(volume + 0.05);
          break;
        case 'volumeDown':
          handleVolumeChange(volume - 0.05);
          break;
        case 'mute':
          toggleMute();
          break;
        case 'fullscreen':
          toggleFullscreen();
          break;
        case 'subtitles':
          onUpdateSubtitleSettings({ enabled: !subtitleSettings.enabled });
          showOsd(subtitleSettings.enabled ? 'Subtitles: Off' : 'Subtitles: On', 'subtitles');
          break;
        case 'equalizer':
          onOpenEqualizer();
          break;
        case 'pip':
          togglePiP();
          break;
        case 'screenshot':
          takeScreenshot();
          break;
        case 'snapshotSeries':
          takeSnapshotSeries();
          break;
        case 'bookmark':
          handleToggleBookmark();
          break;
        case 'slower':
          changePlaybackRate(-0.1);
          break;
        case 'faster':
          changePlaybackRate(0.1);
          break;
        case 'resetSpeed':
          setExactPlaybackRate(1.0);
          break;
        case 'next':
          onNextTrack();
          break;
        case 'prev':
          onPrevTrack();
          break;
        case 'loop':
          handleToggleLoopPoint();
          break;
        case 'resetVideo':
          onResetVideoEffects();
          applyZoom(0);
          showOsd('Video effects reset', 'info');
          break;
        case 'frameForward':
          stepFrame('forward');
          break;
        case 'frameBack':
          stepFrame('back');
          break;
        case 'zoomIn':
          applyZoom(zoomRef.current + 0.25);
          break;
        case 'zoomOut':
          applyZoom(zoomRef.current - 0.25);
          break;
        case 'resetZoom':
          applyZoom(0);
          break;
        case 'stats':
          setShowStats((visible) => !visible);
          break;
        case 'shortcuts':
          onOpenShortcuts();
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    keyBindings,
    applyZoom,
    stepFrame,
    togglePlay,
    seekRelative,
    seekTo,
    volume,
    handleVolumeChange,
    toggleMute,
    toggleFullscreen,
    subtitleSettings.enabled,
    onUpdateSubtitleSettings,
    onOpenEqualizer,
    togglePiP,
    takeScreenshot,
    takeSnapshotSeries,
    handleToggleBookmark,
    changePlaybackRate,
    setExactPlaybackRate,
    onNextTrack,
    onPrevTrack,
    handleToggleLoopPoint,
    onResetVideoEffects,
    onOpenShortcuts,
    showOsd,
  ]);

  // Refresh the statistics overlay twice a second while it is visible
  useEffect(() => {
    if (!showStats) return;
    const update = () => {
      const video = videoRef.current;
      if (!video) return;
      const quality = video.getVideoPlaybackQuality();
      // Read the element's own ranges: cached media may never fire a progress
      // event, so the `buffered` state can stay at 0 while the file is fully loaded.
      let bufferedEnd = video.currentTime;
      for (let i = 0; i < video.buffered.length; i++) {
        if (video.buffered.start(i) <= video.currentTime && video.currentTime <= video.buffered.end(i)) {
          bufferedEnd = video.buffered.end(i);
        }
      }
      setStatsSnapshot({
        dropped: quality.droppedVideoFrames,
        total: quality.totalVideoFrames,
        bufferAhead: Math.max(0, bufferedEnd - video.currentTime),
        resolution: video.videoWidth ? `${video.videoWidth} x ${video.videoHeight}` : 'audio only',
      });
    };
    update();
    const id = window.setInterval(update, 500);
    return () => window.clearInterval(id);
  }, [showStats]);

  // Compute active subtitle cues
  const activeTrack =
    currentTrack?.subtitleTracks.find((t) => t.id === subtitleSettings.selectedTrackId) ||
    currentTrack?.subtitleTracks[0];

  // Rotation stays a CSS transform on the frame canvas; mpv cannot rotate its fixed-size frame.
  const videoTransformStyle = `rotate(${videoEffects.rotate}deg)`;

  // Scrub bar hover handler
  const handleScrubMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setScrubHoverPercent(pos * 100);
    setScrubHoverTime(pos * (duration || 0));
  };

  const handleScrubClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const target = pos * (duration || 0);
    seekTo(target);
  };

  const currentPercent = duration > 0 ? (currentTime / duration) * 100 : 0;
  const bufferedPercent = duration > 0 ? (buffered / duration) * 100 : 0;

  return (
    <div
      ref={containerRef}
      onMouseMove={resetControlsTimeout}
      onClick={resetControlsTimeout}
      className={`relative w-full h-full bg-[#07080d] select-none overflow-hidden flex flex-col justify-between ${
        isFullscreen ? 'fixed inset-0 z-50' : ''
      }`}
    >
      {/* 1. TOP BAR (Auto-hiding in video) */}
      <div
        className={`absolute top-0 inset-x-0 z-30 flex items-center justify-between px-6 py-4 bg-gradient-to-b from-black/85 via-black/40 to-transparent transition-opacity duration-300 ${
          showControls || !isPlaying ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Left: Brand & Track Info */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-sm font-bold tracking-tight text-white hidden sm:inline">
              Lumin <span className="text-orange-400 font-normal">Player</span>
            </span>
          </div>

          <span className="text-slate-600 hidden sm:inline">/</span>

          <div className="min-w-0">
            <h1 className="text-sm font-medium text-slate-100 truncate max-w-xs sm:max-w-md lg:max-w-xl">
              {currentTrack?.title || 'No Media Loaded'}
            </h1>
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <span className="font-mono text-slate-300">{currentTrack?.format || 'VLC ENGINE'}</span>
              <span>·</span>
              <span>{currentTrack?.artist || 'Ready'}</span>
              {currentTrack?.resolution && (
                <>
                  <span>·</span>
                  <span className="font-mono text-slate-400">{currentTrack.resolution}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right: Quick Action Modals Trigger */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onOpenMediaInfo}
            title="Media & Codec Information (Ctrl+I)"
            className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors text-xs font-medium flex items-center gap-1.5"
          >
            <Tv className="w-4 h-4 text-slate-400" />
            <span className="hidden md:inline">Codec Info</span>
          </button>

          <button
            onClick={onOpenPlaylist}
            title="Open Playlist / Queue"
            className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors text-xs font-medium flex items-center gap-1.5"
          >
            <Music className="w-4 h-4 text-orange-400" />
            <span className="hidden md:inline">Playlist ({playlist.length})</span>
          </button>
        </div>
      </div>

      {/* 2. CENTER STAGE (Video viewport or Audio Vinyl Disc) */}
      <div
        className="relative flex-1 w-full h-full flex items-center justify-center overflow-hidden cursor-pointer"
        onClick={() => {
          if (suppressClickRef.current) {
            suppressClickRef.current = false;
            return;
          }
          togglePlay();
        }}
      >
        {/* Frames from the mpv helper process are drawn into this canvas (also the audio visualizer) */}
        <canvas
          ref={frameCanvasRef}
          className={
            currentTrack?.type === 'audio'
              ? audioSettings.visualizerMode === 'off'
                ? 'hidden'
                : 'absolute inset-0 w-full h-full object-contain opacity-40 pointer-events-none'
              : 'w-full h-full object-contain'
          }
          style={{ transform: videoTransformStyle }}
        />

        {/* Audio Mode Graphic (Vinyl record + Ambient Spectrum) */}
        {currentTrack?.type === 'audio' && (
          <div className="relative flex flex-col items-center justify-center gap-6 p-6 z-10 w-full max-w-2xl text-center">
            {/* Vinyl Record */}
            <div className="relative group">
              <div
                className={`w-52 h-52 sm:w-64 sm:h-64 rounded-full bg-[#111420] border-4 border-[#1e2436] shadow-2xl flex items-center justify-center p-2 transition-transform ${
                  isPlaying ? 'animate-[spin_12s_linear_infinite]' : ''
                }`}
              >
                {/* Vinyl Grooves */}
                <div className="w-full h-full rounded-full border border-slate-800/80 flex items-center justify-center">
                  <div className="w-3/4 h-3/4 rounded-full border border-slate-800/60 flex items-center justify-center">
                    {/* Album Art Center Label */}
                    <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-2 border-orange-500/60 shadow-inner relative">
                      <img
                        src={currentTrack.artwork || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&auto=format&fit=crop&q=80'}
                        alt={currentTrack.title}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/20" />
                      <div className="absolute inset-0 m-auto w-3.5 h-3.5 bg-black rounded-full border border-slate-700" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Audio Info */}
            <div className="space-y-1.5 z-10">
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                {currentTrack.title}
              </h2>
              <div className="text-sm text-slate-300">
                {currentTrack.artist} — {currentTrack.album}
              </div>
              <div className="flex items-center justify-center gap-2 text-xs text-orange-400/90 font-mono">
                <span>{currentTrack.codec || currentTrack.format}</span>
                <span>·</span>
                <span>{currentTrack.sampleRate || '48,000 Hz'}</span>
                <span>·</span>
                <span>{currentTrack.audioChannels || 'Stereo 2.0'}</span>
              </div>
            </div>
          </div>
        )}

        {/* Subtitle Overlay Engine */}
        {activeTrack && (
          <SubtitleOverlay
            cues={activeTrack.cues}
            currentTime={currentTime}
            settings={subtitleSettings}
          />
        )}

        {/* OSD (On Screen Display) Flash Banner */}
        {showStats && (
          <div className="absolute top-3 left-3 z-20 pointer-events-none bg-black/75 rounded-lg px-3 py-2 font-mono text-xs leading-relaxed text-slate-200 space-y-0.5">
            <div className="text-orange-400 font-semibold mb-1">Playback statistics</div>
            <div>Source: {currentTrack?.format || '-'} ({currentTrack?.type || '-'})</div>
            <div>Resolution: {statsSnapshot?.resolution ?? '-'}</div>
            <div>File size: {currentTrack?.fileSize || 'unknown'}</div>
            <div>Dropped frames: {statsSnapshot ? `${statsSnapshot.dropped} of ${statsSnapshot.total}` : '-'}</div>
            <div>Buffered ahead: {statsSnapshot ? `${statsSnapshot.bufferAhead.toFixed(1)} s` : '-'}</div>
            <div>Speed: {playbackRate.toFixed(2)}x · Volume: {Math.round(volume * 100)}%</div>
            <div>Equaliser: {audioSettings.isEqEnabled ? 'on' : 'off'} · Preamp: {audioSettings.preamp.toFixed(2)}</div>
          </div>
        )}

        {osdMessage && (
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-40 animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-3 bg-black/85 border border-slate-700/80 backdrop-blur-md rounded-2xl shadow-2xl flex items-center gap-3 text-white">
              <div className="w-7 h-7 rounded-lg bg-orange-500/20 text-orange-400 flex items-center justify-center shrink-0">
                {osdIcon === 'play' && <Play className="w-4 h-4 fill-current" />}
                {osdIcon === 'pause' && <Pause className="w-4 h-4 fill-current" />}
                {osdIcon === 'stop' && <Square className="w-4 h-4 fill-current" />}
                {osdIcon === 'volume' && <Volume2 className="w-4 h-4" />}
                {osdIcon === 'mute' && <VolumeX className="w-4 h-4" />}
                {osdIcon === 'camera' && <Camera className="w-4 h-4" />}
                {osdIcon === 'fullscreen' && <Maximize className="w-4 h-4" />}
                {osdIcon === 'loop' && <Repeat className="w-4 h-4" />}
                {osdIcon === 'subtitles' && <Subtitles className="w-4 h-4" />}
                {!['play', 'pause', 'stop', 'volume', 'mute', 'camera', 'fullscreen', 'loop', 'subtitles'].includes(osdIcon) && (
                  <Sliders className="w-4 h-4" />
                )}
              </div>
              <span className="text-sm font-semibold tracking-wide font-mono">{osdMessage}</span>
            </div>
          </div>
        )}
      </div>

      {/* 3. BOTTOM CONTROL BAR (Auto-hiding in video) */}
      <div
        className={`relative z-30 bg-gradient-to-t from-black/95 via-black/80 to-transparent px-6 pt-4 pb-5 space-y-3 transition-opacity duration-300 ${
          showControls || !isPlaying ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Scrub Bar / Timeline with Buffer & A-B markers */}
        <div
          className="relative h-6 flex items-center cursor-pointer group"
          onMouseMove={handleScrubMouseMove}
          onMouseLeave={() => setScrubHoverTime(null)}
          onClick={handleScrubClick}
        >
          {/* Hidden decoder for the hover preview (muted, never shown) */}
          <video ref={previewVideoRef} muted preload="metadata" className="hidden" />

          {/* Background Rail */}
          <div className="relative w-full h-1.5 group-hover:h-2.5 bg-slate-800/80 rounded-full overflow-hidden transition-all duration-150">
            {/* Buffered Progress */}
            <div
              className="absolute top-0 bottom-0 left-0 bg-slate-600/50 rounded-full"
              style={{ width: `${bufferedPercent}%` }}
            />
            {/* Playback Progress */}
            <div
              className="absolute top-0 bottom-0 left-0 bg-gradient-to-r from-orange-600 to-orange-400 rounded-full"
              style={{ width: `${currentPercent}%` }}
            />
          </div>

          {/* Scrubber Knob */}
          <div
            className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-white shadow-md border-2 border-orange-500 scale-0 group-hover:scale-100 transition-transform pointer-events-none"
            style={{ left: `calc(${currentPercent}% - 7px)` }}
          />

          {/* A-B Loop Indicators on timeline */}
          {loopPointA !== null && duration > 0 && (
            <div
              className="absolute top-0 bottom-0 w-1 bg-emerald-400 pointer-events-none"
              style={{ left: `${(loopPointA / duration) * 100}%` }}
              title={`Loop Point A: ${formatTimestamp(loopPointA)}`}
            />
          )}
          {loopPointB !== null && duration > 0 && (
            <div
              className="absolute top-0 bottom-0 w-1 bg-emerald-400 pointer-events-none"
              style={{ left: `${(loopPointB / duration) * 100}%` }}
              title={`Loop Point B: ${formatTimestamp(loopPointB)}`}
            />
          )}

          {/* Bookmark markers: click to jump */}
          {duration > 0 &&
            bookmarks.map((t) => (
              <button
                key={t}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  seekTo(t);
                }}
                className="absolute top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-amber-300 border border-black/60 hover:scale-150 transition-transform z-10"
                style={{ left: `calc(${(t / duration) * 100}% - 4px)` }}
                title={`Bookmark at ${formatTimestamp(t)} (click to jump)`}
              />
            ))}

          {/* Chapter markers */}
          {duration > 0 &&
            chapters.map((c, i) =>
              c.time > 0 ? (
                <div
                  key={`chapter-${i}`}
                  className="absolute top-1/2 -translate-y-1/2 w-px h-3 bg-white/70 pointer-events-none z-10"
                  style={{ left: `${(c.time / duration) * 100}%` }}
                />
              ) : null,
            )}

          {/* Frame preview above the hover time */}
          {scrubHoverTime !== null && canPreviewFrames && (
            <canvas
              ref={previewCanvasRef}
              width={160}
              height={90}
              className="absolute bottom-8 -translate-x-1/2 rounded border border-slate-700 bg-black pointer-events-none shadow-lg"
              style={{ left: `${scrubHoverPercent}%` }}
            />
          )}

          {/* Hover Time Tooltip */}
          {scrubHoverTime !== null && (
            <div
              className="absolute -top-7 -translate-x-1/2 px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-xs font-mono text-white pointer-events-none shadow-lg tabular-nums"
              style={{ left: `${scrubHoverPercent}%` }}
            >
              {formatTimestamp(scrubHoverTime)}
            </div>
          )}
        </div>

        {/* Primary Controls Row */}
        <div className="flex items-center justify-between gap-4">
          {/* Left Controls: Transport buttons + Volume + Time */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Prev Track */}
            <button
              onClick={onPrevTrack}
              title="Previous Track (B or Media Key)"
              className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            >
              <SkipBack className="w-4 h-4" />
            </button>

            {/* Seek -10s */}
            <button
              onClick={() => seekRelative(-10)}
              title="Seek -10s (J)"
              className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors text-xs font-mono"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            {/* Big Play / Pause */}
            <button
              onClick={togglePlay}
              title="Play/Pause (Space)"
              className="w-10 h-10 rounded-xl bg-orange-500 hover:bg-orange-400 text-white flex items-center justify-center shadow-md transition-all active:scale-95 glow-orange"
            >
              {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
            </button>

            {/* Seek +10s */}
            <button
              onClick={() => seekRelative(10)}
              title="Seek +10s (L)"
              className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors text-xs font-mono"
            >
              <RotateCw className="w-4 h-4" />
            </button>

            {/* Next Track */}
            <button
              onClick={onNextTrack}
              title="Next Track (N or Media Key)"
              className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            >
              <SkipForward className="w-4 h-4" />
            </button>

            {/* Stop */}
            <button
              onClick={handleStop}
              title="Stop Playback"
              className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors hidden sm:block"
            >
              <Square className="w-4 h-4" />
            </button>

            {/* Volume Control with Overdrive (up to 200%) */}
            <div className="flex items-center gap-1.5 ml-2 group relative">
              <button
                onClick={toggleMute}
                title="Mute / Unmute (M)"
                className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : volume > 1.0 ? (
                  <Volume2 className="w-4 h-4 text-orange-400" />
                ) : volume < 0.5 ? (
                  <Volume1 className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>

              <div className="w-20 sm:w-24 flex items-center">
                <input
                  type="range"
                  min="0"
                  max="2.0"
                  step="0.05"
                  value={isMuted ? 0 : volume}
                  onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                  className="w-full cursor-pointer accent-orange-500 h-1.5"
                  title={`Volume: ${Math.round(volume * 100)}% (Drag past 100% for VLC Overdrive)`}
                />
              </div>

              <span
                className={`text-xs font-mono tabular-nums w-8 hidden sm:inline ${
                  volume > 1.0 ? 'text-orange-400 font-bold' : 'text-slate-400'
                }`}
              >
                {isMuted ? '0%' : `${Math.round(volume * 100)}%`}
              </span>
            </div>

            {/* Time Stamp (Click to toggle elapsed vs remaining) */}
            <div
              onClick={() => setShowRemainingTime(!showRemainingTime)}
              className="text-xs font-mono text-slate-300 tabular-nums ml-2 cursor-pointer hover:text-white select-none whitespace-nowrap"
              title="Click to toggle time remaining"
            >
              <span>{formatTimestamp(currentTime)}</span>
              <span className="text-slate-500 mx-1">/</span>
              <span className="text-slate-400">
                {showRemainingTime
                  ? `-${formatTimestamp(Math.max(0, duration - currentTime))}`
                  : formatTimestamp(duration)}
              </span>
            </div>
          </div>

          {/* Right Controls: Speed, A-B, Subtitles, EQ, Video FX, PiP, Fullscreen */}
          <div className="flex items-center gap-1 sm:gap-2">
            {/* Playback Speed selector */}
            <div className="relative group">
              <button
                className="px-2 py-1 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-mono font-medium rounded-lg border border-slate-700/60 transition-colors"
                title="Playback Speed ([ / ])"
              >
                {playbackRate}x
              </button>
              <div className="absolute bottom-full right-0 mb-2 hidden group-hover:flex flex-col bg-[#121622] border border-slate-800 rounded-xl p-1 shadow-2xl z-40 min-w-24">
                {[0.5, 0.75, 1.0, 1.25, 1.5, 2.0].map((rate) => (
                  <button
                    key={rate}
                    onClick={() => setExactPlaybackRate(rate)}
                    className={`px-3 py-1.5 text-xs font-mono text-left rounded-md transition-colors ${
                      playbackRate === rate
                        ? 'bg-orange-500 text-white font-bold'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
            </div>

            {/* Chapters from the file (PageUp and PageDown step through them) */}
            {chapters.length > 0 && (
              <div className="relative group">
                <button
                  className="px-2 py-1 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg border border-slate-700/60 transition-colors"
                  title="Chapters (PageUp / PageDown)"
                >
                  Chapters
                </button>
                <div className="absolute bottom-full right-0 mb-2 hidden group-hover:flex flex-col bg-[#121622] border border-slate-800 rounded-xl p-1 shadow-2xl z-40 min-w-48 max-h-72 overflow-y-auto">
                  {chapters.map((c, i) => (
                    <button
                      key={i}
                      onClick={() => seekTo(c.time)}
                      className="px-3 py-1.5 text-xs text-left rounded-md text-slate-300 hover:bg-slate-800 truncate"
                    >
                      <span className="font-mono text-slate-500 mr-2">{formatTimestamp(c.time)}</span>
                      {c.title || `Chapter ${i + 1}`}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Audio and subtitle tracks from the file itself (shown only when there is a choice) */}
            {(() => {
              // The audio visualizer on an audio-only file reads the first track, so audio picks have no effect there.
              const audioLocked = audioSettings.visualizerMode !== 'off' && !tracks.list.some((t) => t.type === 'video');
              const audioTracks = audioLocked ? [] : tracks.list.filter((t) => t.type === 'audio');
              const subtitleTracks = tracks.list.filter((t) => t.type === 'sub');
              if (audioTracks.length < 2 && subtitleTracks.length === 0) return null;
              const trackName = (t: MpvTrack) => [t.lang, t.title].filter(Boolean).join(' - ') || `Track ${t.id}`;
              const option = (label: string, active: boolean, onPick: () => void) => (
                <button
                  key={label}
                  onClick={onPick}
                  className={`px-3 py-1.5 text-xs text-left rounded-md transition-colors ${
                    active ? 'bg-orange-500 text-white font-bold' : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {label}
                </button>
              );
              return (
                <div className="relative group">
                  <button
                    className="px-2 py-1 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg border border-slate-700/60 transition-colors"
                    title="Audio and subtitle tracks"
                  >
                    Tracks
                  </button>
                  <div className="absolute bottom-full right-0 mb-2 hidden group-hover:flex flex-col bg-[#121622] border border-slate-800 rounded-xl p-1 shadow-2xl z-40 min-w-48 max-h-72 overflow-y-auto">
                    {audioTracks.length > 1 && (
                      <p className="px-3 pt-1 pb-0.5 text-[11px] text-slate-500">Audio</p>
                    )}
                    {audioTracks.length > 1 &&
                      audioTracks.map((t) =>
                        option(trackName(t), String(t.id) === tracks.aid, () => pickTrack('audio', t.id)),
                      )}
                    {subtitleTracks.length > 0 && (
                      <p className="px-3 pt-1 pb-0.5 text-[11px] text-slate-500">Subtitles</p>
                    )}
                    {subtitleTracks.length > 0 &&
                      option('Off', tracks.sid === 'no', () => pickTrack('subtitle', 'no'))}
                    {subtitleTracks.map((t) =>
                      option(trackName(t), String(t.id) === tracks.sid, () => pickTrack('subtitle', t.id)),
                    )}
                  </div>
                </div>
              );
            })()}

            {/* A-B Loop Button */}
            <button
              onClick={handleToggleLoopPoint}
              title="A-B Loop Repeater (A)"
              className={`p-2 rounded-lg transition-colors border text-xs font-mono font-bold flex items-center gap-0.5 ${
                loopPointA !== null
                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                  : 'text-slate-300 hover:text-white border-transparent hover:bg-white/10'
              }`}
            >
              <span>A-B</span>
              {loopPointA !== null && !loopPointB && <span className="text-xs animate-pulse">·</span>}
            </button>

            {/* Subtitles Button */}
            <button
              onClick={onOpenSubtitles}
              title="Subtitle & Transcript Engine (C)"
              className={`p-2 rounded-lg transition-colors relative ${
                subtitleSettings.enabled
                  ? 'text-orange-400 bg-orange-500/15'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <Subtitles className="w-4 h-4" />
              {subtitleSettings.enabled && (
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-orange-500" />
              )}
            </button>

            {/* Audio Equalizer Button */}
            <button
              onClick={onOpenEqualizer}
              title="10-Band Audio Equalizer (E)"
              className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            >
              <Sliders className="w-4 h-4 text-orange-400" />
            </button>

            {/* Video Effects Button */}
            {currentTrack?.type !== 'audio' && (
              <button
                onClick={onOpenVideoEffects}
                title="Video Color & Aspect Ratio Effects"
                className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors hidden sm:block"
              >
                <Film className="w-4 h-4 text-slate-400" />
              </button>
            )}

            {/* Frame Snapshot */}
            {currentTrack?.type !== 'audio' && (
              <button
                onClick={takeScreenshot}
                title="Take Video Snapshot / Screenshot (S)"
                className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors hidden md:block"
              >
                <Camera className="w-4 h-4" />
              </button>
            )}

            {/* Picture-in-Picture */}
            {currentTrack?.type !== 'audio' && (
              <button
                onClick={togglePiP}
                title="Picture-in-Picture Mini Player (P)"
                className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors hidden sm:block"
              >
                <PictureInPicture className="w-4 h-4" />
              </button>
            )}

            {/* Fullscreen */}
            <button
              onClick={toggleFullscreen}
              title="Fullscreen Mode (F)"
              className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            >
              {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
