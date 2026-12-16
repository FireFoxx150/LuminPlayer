// Present only in the Electron desktop build (see electron/preload.cjs).
interface NowPlaying {
  status: 'Playing' | 'Paused' | 'Stopped';
  title: string;
  artist: string;
  duration: number; // seconds
}

// Events from the mpv helper process. Each property event carries the new value.
type MpvEvent =
  | { event: 'ready' | 'file-loaded' | 'exit'; code?: number }
  | { event: 'end-file'; reason: 'eof' | 'stop' | 'quit' | 'error' | 'redirect' | 'unknown' }
  | { event: 'time-pos' | 'duration' | 'volume' | 'speed' | 'width' | 'height'; value: number }
  | { event: 'pause' | 'mute'; value: boolean }
  | { event: 'tracks'; aid: string; sid: string; list: MpvTrack[] }
  | { event: 'chapters'; list: { time: number; title: string }[] };

// One embedded audio, subtitle or video track. id is the track number used by the track command.
interface MpvTrack {
  id: number;
  type: 'video' | 'audio' | 'sub';
  lang: string;
  title: string;
  codec: string;
  external: boolean;
}

type MpvCommand =
  | { type: 'load'; path: string }
  | { type: 'play' | 'pause' | 'quit' }
  | { type: 'seek'; seconds: number }
  | { type: 'rate'; rate: number }
  | { type: 'volume'; volume: number }
  | { type: 'mute'; muted: boolean }
  | { type: 'audio'; gains: number[]; preamp: number; bass: boolean; pan: number }
  | { type: 'visualizer'; mode: 'off' | 'bars' | 'wave' | 'spectrum'; theme: 'amber' | 'cyber' | 'emerald' | 'ice' }
  | {
      type: 'effects';
      brightness: number;
      contrast: number;
      saturation: number;
      hue: number;
      invert: number;
      sepia: number;
      grayscale: number;
      blur: number;
      flip: boolean;
    }
  | { type: 'aspect'; ratio: number; fill: boolean }
  | { type: 'size'; width: number; height: number }
  | { type: 'step'; direction: 'forward' | 'back' }
  | { type: 'track'; kind: 'audio' | 'subtitle'; id: number | 'no' }
  | { type: 'zoom'; level: number; x: number; y: number };

interface LuminDesktop {
  onMenuCommand(callback: (id: string) => void): () => void;
  setNowPlaying(info: NowPlaying): void;
  mpv: {
    command(command: MpvCommand): void;
    onFrame(callback: (width: number, height: number, pixels: Uint8Array<ArrayBuffer>) => void): void;
    onEvent(callback: (event: MpvEvent) => void): void;
  };
  getPathForFile(file: File): string;
  listMediaAfter(filePath: string): Promise<string[]>;
}

interface Window {
  luminDesktop?: LuminDesktop;
}
