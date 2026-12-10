import { MediaItem } from '../types/media';

export interface MediaSessionCallbacks {
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeekBackward: (offset?: number) => void;
  onSeekForward: (offset?: number) => void;
  onSeekTo: (position: number) => void;
}

class MediaSessionManager {
  private callbacks: MediaSessionCallbacks | null = null;
  private isSupported: boolean = false;

  constructor() {
    this.isSupported = typeof window !== 'undefined' && 'mediaSession' in navigator;
  }

  public registerHandlers(callbacks: MediaSessionCallbacks): void {
    this.callbacks = callbacks;
    if (!this.isSupported) return;

    try {
      navigator.mediaSession.setActionHandler('play', () => {
        this.callbacks?.onPlay();
      });

      navigator.mediaSession.setActionHandler('pause', () => {
        this.callbacks?.onPause();
      });

      navigator.mediaSession.setActionHandler('stop', () => {
        this.callbacks?.onStop();
      });

      navigator.mediaSession.setActionHandler('previoustrack', () => {
        this.callbacks?.onPrev();
      });

      navigator.mediaSession.setActionHandler('nexttrack', () => {
        this.callbacks?.onNext();
      });

      navigator.mediaSession.setActionHandler('seekbackward', (details) => {
        this.callbacks?.onSeekBackward(details.seekOffset || 10);
      });

      navigator.mediaSession.setActionHandler('seekforward', (details) => {
        this.callbacks?.onSeekForward(details.seekOffset || 10);
      });

      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') {
          this.callbacks?.onSeekTo(details.seekTime);
        }
      });
    } catch (e) {
      console.warn('MediaSession handler registration warning:', e);
    }
  }

  public updateMetadata(item: MediaItem): void {
    if (!this.isSupported) return;

    try {
      const defaultArtwork = [
        {
          src: item.artwork || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=512&auto=format&fit=crop&q=80',
          sizes: '512x512',
          type: 'image/jpeg',
        },
      ];

      navigator.mediaSession.metadata = new MediaMetadata({
        title: item.title,
        artist: item.artist || 'VLC Obsidian Media Player',
        album: item.album || (item.type === 'video' ? 'Video Library' : 'Audio Library'),
        artwork: defaultArtwork,
      });
    } catch (e) {
      console.warn('MediaSession metadata update warning:', e);
    }
  }

  public updatePlaybackState(isPlaying: boolean): void {
    if (!this.isSupported) return;

    try {
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
    } catch {
      // Ignore
    }
  }

  public updatePositionState(duration: number, playbackRate: number, position: number): void {
    if (!this.isSupported || !navigator.mediaSession.setPositionState) return;

    try {
      if (duration > 0 && !isNaN(duration) && position >= 0 && position <= duration) {
        navigator.mediaSession.setPositionState({
          duration: Math.max(0, duration),
          playbackRate: Math.max(0.1, playbackRate),
          position: Math.min(Math.max(0, position), duration),
        });
      }
    } catch {
      // Ignore if called too frequently or invalid state
    }
  }
}

export const mediaSessionManager = new MediaSessionManager();
