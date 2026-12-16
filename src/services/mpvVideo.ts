// Stands in for an HTMLVideoElement while playback runs in the mpv helper process.
// It implements the parts of the element API the player uses, sends each call to mpv, and turns
// mpv's events back into the DOM events the player already listens for.
import { localFilePath } from './localFiles';
import type { Chapter } from './chapters';

type Listener = (event: Event) => void;

export type MpvTracks = { list: MpvTrack[]; aid: string; sid: string };

const emptyRanges = {
  length: 0,
  start: () => 0,
  end: () => 0,
} as unknown as TimeRanges;

class MpvVideo {
  paused = true;
  duration = 0;
  seeking = false;
  videoWidth = 0;
  videoHeight = 0;
  readonly buffered = emptyRanges;

  private source = '';
  private position = 0;
  private level = 1;
  private isMuted = false;
  private rate = 1;
  private listeners = new Map<string, Set<Listener>>();
  private canvas: HTMLCanvasElement | null = null;
  private lastFrame: { width: number; height: number; pixels: Uint8Array<ArrayBuffer> } | null = null;
  private lastTimeUpdate = 0;
  /** Embedded tracks and the selected audio and subtitle ids ('no' or 'auto' when none). */
  tracks: MpvTracks = { list: [], aid: 'auto', sid: 'auto' };
  chapters: Chapter[] = [];

  get src(): string {
    return this.source;
  }

  set src(value: string) {
    this.source = value;
    // Local files are opened by their real path; streams and remote files are passed through.
    this.send({ type: 'load', path: localFilePath(value) ?? value });
  }

  get currentSrc(): string {
    return this.source;
  }

  load(): void {
    // Loading happens when src is set.
  }

  removeAttribute(name: string): void {
    if (name === 'src') {
      this.send({ type: 'pause' });
      this.source = '';
    }
  }

  play(): Promise<void> {
    // mpv keeps a finished file open and ignores play until it is sought back, so start it over.
    if (this.duration > 0 && this.position >= this.duration - 0.05) this.currentTime = 0;
    this.send({ type: 'play' });
    return Promise.resolve();
  }

  pause(): void {
    this.send({ type: 'pause' });
  }

  get currentTime(): number {
    return this.position;
  }

  // The player seeks by assigning currentTime.
  set currentTime(seconds: number) {
    if (!Number.isFinite(seconds) || seconds < 0) return;
    this.send({ type: 'seek', seconds });
    this.position = seconds;
  }

  get volume(): number {
    return this.level;
  }

  set volume(value: number) {
    // mpv applies volume above 100% (overdrive), up to 200%.
    const clamped = Math.max(0, Math.min(2, value));
    this.level = clamped;
    this.send({ type: 'volume', volume: Math.round(clamped * 100) });
  }

  get muted(): boolean {
    return this.isMuted;
  }

  set muted(value: boolean) {
    this.isMuted = value;
    this.send({ type: 'mute', muted: value });
  }

  get playbackRate(): number {
    return this.rate;
  }

  set playbackRate(value: number) {
    this.rate = value;
    this.send({ type: 'rate', rate: value });
  }

  requestPictureInPicture(): Promise<never> {
    return Promise.reject(new Error('Picture-in-picture is not available with the mpv engine.'));
  }

  getVideoPlaybackQuality() {
    return { totalVideoFrames: 0, droppedVideoFrames: 0 };
  }

  addEventListener(type: string, listener: Listener): void {
    let set = this.listeners.get(type);
    if (!set) this.listeners.set(type, (set = new Set()));
    set.add(listener);
  }

  removeEventListener(type: string, listener: Listener): void {
    this.listeners.get(type)?.delete(listener);
  }

  attachCanvas(canvas: HTMLCanvasElement | null): void {
    this.canvas = canvas;
    if (canvas && this.lastFrame) this.draw(this.lastFrame.width, this.lastFrame.height, this.lastFrame.pixels);
  }

  onFrame(width: number, height: number, pixels: Uint8Array<ArrayBuffer>): void {
    this.lastFrame = { width, height, pixels };
    this.draw(width, height, pixels);
  }

  onEvent(event: MpvEvent): void {
    switch (event.event) {
      case 'time-pos': {
        this.position = event.value;
        // mpv reports every frame; the player only needs a few updates a second.
        const now = Date.now();
        if (now - this.lastTimeUpdate >= 250) {
          this.lastTimeUpdate = now;
          this.dispatch('timeupdate');
        }
        break;
      }
      case 'duration':
        this.duration = event.value;
        this.dispatch('durationchange');
        break;
      case 'file-loaded':
        this.dispatch('loadedmetadata');
        this.dispatch('loadeddata');
        this.dispatch('canplay');
        break;
      case 'pause':
        this.paused = event.value;
        this.dispatch(event.value ? 'pause' : 'play');
        if (!event.value) this.dispatch('playing');
        break;
      case 'end-file':
        // Only a real end of the file counts; replacing or stopping a file does not.
        if (event.reason === 'eof') {
          this.paused = true;
          this.dispatch('ended');
          this.dispatch('pause');
        }
        break;
      case 'volume':
        this.level = event.value / 100;
        this.dispatch('volumechange');
        break;
      case 'mute':
        this.isMuted = event.value;
        this.dispatch('volumechange');
        break;
      case 'speed':
        this.rate = event.value;
        this.dispatch('ratechange');
        break;
      case 'width':
        this.videoWidth = event.value;
        this.dispatch('resize');
        break;
      case 'height':
        this.videoHeight = event.value;
        this.dispatch('resize');
        break;
      case 'tracks':
        this.tracks = { list: event.list, aid: event.aid, sid: event.sid };
        this.dispatch('trackschange');
        break;
      case 'chapters':
        // mpv can report a chapter a hair before the start of the file.
        this.chapters = event.list.map((c) => ({ time: Math.max(0, c.time), title: c.title }));
        this.dispatch('chapterschange');
        break;
      default:
        break;
    }
  }

  private draw(width: number, height: number, pixels: Uint8Array<ArrayBuffer>): void {
    const canvas = this.canvas;
    if (!canvas) return;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const bytes = new Uint8ClampedArray(pixels.buffer, pixels.byteOffset, pixels.byteLength);
    ctx.putImageData(new ImageData(bytes, width, height), 0, 0);
  }

  private send(command: MpvCommand): void {
    const bridge = window.luminDesktop?.mpv;
    if (!bridge) return;
    bridge.command(command);
  }

  private dispatch(type: string): void {
    const set = this.listeners.get(type);
    if (!set) return;
    const event = new Event(type);
    for (const listener of set) listener(event);
  }
}

export const mpvVideo = new MpvVideo();

// Sends a command straight to the helper, for settings that are not tied to the element.
export function sendMpv(command: MpvCommand): void {
  window.luminDesktop?.mpv.command(command);
}

// Receive frames and events from the helper process, once, when the desktop bridge is present.
const bridge = window.luminDesktop?.mpv;
if (bridge) {
  bridge.onFrame((width, height, pixels) => mpvVideo.onFrame(width, height, pixels));
  bridge.onEvent((event) => mpvVideo.onEvent(event));
}
