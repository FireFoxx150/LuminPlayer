// Present only in the Electron desktop build (see electron/preload.cjs).
interface NowPlaying {
  status: 'Playing' | 'Paused' | 'Stopped';
  title: string;
  artist: string;
  duration: number; // seconds
}

interface LuminDesktop {
  onMenuCommand(callback: (id: string) => void): () => void;
  setNowPlaying(info: NowPlaying): void;
}

interface Window {
  luminDesktop?: LuminDesktop;
}
