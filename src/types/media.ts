export type MediaType = 'video' | 'audio' | 'stream';

export interface SubtitleCue {
  id: string | number;
  start: number; // in seconds
  end: number;   // in seconds
  text: string;
  rawText?: string;
  style?: Record<string, string>;
}

export interface SubtitleTrack {
  id: string;
  label: string;
  language: string;
  kind?: 'subtitles' | 'captions';
  src?: string;
  cues: SubtitleCue[];
  isCustom?: boolean;
}

export interface SubtitleSettings {
  enabled: boolean;
  selectedTrackId: string | null;
  fontSize: number; // in px, e.g. 24
  fontFamily: 'sans' | 'serif' | 'mono' | 'rounded';
  textColor: string; // e.g. '#ffffff', '#facc15', '#38bdf8', '#4ade80'
  backgroundColor: 'none' | 'subtle' | 'solid';
  hasOutline: boolean;
  verticalPosition: 'bottom' | 'mid-bottom' | 'top';
  delayMs: number; // subtitle sync adjustment in ms (-5000 to +5000)
}

export interface EqualizerBand {
  frequency: number; // Hz: 32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000
  gain: number;      // -12 to +12 dB
}

export interface EqualizerPreset {
  name: string;
  gains: number[]; // 10 values
  preamp: number;  // gain value (0.5 to 2.0)
}

export interface AudioSettings {
  preamp: number;           // 0.5 to 2.0 (2.0 = 200% VLC overdrive)
  bassBoost: boolean;       // +6dB low shelf
  spatialStereo: number;    // -1.0 (left) to 1.0 (right), 0 is centered
  visualizerMode: 'bars' | 'wave' | 'spectrum' | 'off';
  visualizerTheme: 'amber' | 'cyber' | 'emerald' | 'ice';
  isEqEnabled: boolean;
}

export interface VideoEffects {
  brightness: number; // 50 to 200 (100 is default)
  contrast: number;   // 50 to 200 (100 is default)
  saturation: number; // 0 to 250 (100 is default)
  hue: number;        // 0 to 360 (0 is default)
  invert: number;     // 0 to 100 (0 is default)
  sepia: number;      // 0 to 100 (0 is default)
  grayscale: number;  // 0 to 100 (0 is default)
  blur: number;       // 0 to 10px (0 is default)
  flipH: boolean;     // horizontal flip
  rotate: number;     // 0, 90, 180, 270 degrees
  aspectRatio: 'auto' | '16:9' | '4:3' | '21:9' | '1.85:1' | '2.35:1' | '1:1' | 'fill' | 'fit';
}

export interface MediaItem {
  id: string;
  title: string;
  artist?: string;
  album?: string;
  duration?: number; // seconds
  src: string;
  type: MediaType;
  format: string; // 'mp4' | 'mkv' | 'webm' | 'avi' | 'mp3' | 'flac' | 'wav' | 'm3u8' | 'aac' | 'ogg' | string
  artwork?: string;
  fileSize?: string;
  resolution?: string; // e.g. "3840x2160 (4K)", "1920x1080 (FHD)"
  codec?: string;      // e.g. "H.264 / AAC", "VP9 / Opus", "FLAC 24-bit 96kHz"
  audioChannels?: string; // "Stereo 2.0", "5.1 Surround"
  sampleRate?: string; // "48,000 Hz", "96,000 Hz"
  subtitleTracks: SubtitleTrack[];
  isStream?: boolean;
}

export interface PlaybackState {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  buffered: number;
  volume: number; // 0 to 1
  isMuted: boolean;
  playbackRate: number; // 0.25 to 4.0
  repeatMode: 'off' | 'all' | 'one';
  isShuffled: boolean;
  loopPointA: number | null;
  loopPointB: number | null;
  isPip: boolean;
  isFullscreen: boolean;
}
