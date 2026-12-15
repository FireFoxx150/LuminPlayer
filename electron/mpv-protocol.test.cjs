import { describe, expect, test } from 'bun:test';
const { formatCommand, parseLine } = require('./mpv-protocol.cjs');

describe('formatCommand', () => {
  test('formats each command as one line', () => {
    expect(formatCommand({ type: 'load', path: '/music/a b.mp3' })).toBe('load /music/a b.mp3');
    expect(formatCommand({ type: 'play' })).toBe('play');
    expect(formatCommand({ type: 'pause' })).toBe('pause');
    expect(formatCommand({ type: 'seek', seconds: 12.5 })).toBe('seek 12.5');
    expect(formatCommand({ type: 'rate', rate: 1.5 })).toBe('rate 1.5');
    expect(formatCommand({ type: 'volume', volume: 80 })).toBe('volume 80');
    expect(formatCommand({ type: 'mute', muted: true })).toBe('mute 1');
    expect(formatCommand({ type: 'quit' })).toBe('quit');
  });

  test('formats a frame size and rejects sizes out of range', () => {
    expect(formatCommand({ type: 'size', width: 1280, height: 720 })).toBe('size 1280 720');
    expect(() => formatCommand({ type: 'size', width: 100, height: 720 })).toThrow();
    expect(() => formatCommand({ type: 'size', width: 1280.5, height: 720 })).toThrow();
  });

  test('formats track choices and rejects bad ones', () => {
    expect(formatCommand({ type: 'track', kind: 'audio', id: 2 })).toBe('track audio 2');
    expect(formatCommand({ type: 'track', kind: 'subtitle', id: 3 })).toBe('track sub 3');
    expect(formatCommand({ type: 'track', kind: 'subtitle', id: 'no' })).toBe('track sub no');
    expect(() => formatCommand({ type: 'track', kind: 'audio', id: 'no' })).toThrow();
    expect(() => formatCommand({ type: 'track', kind: 'audio', id: 0 })).toThrow();
    expect(() => formatCommand({ type: 'track', kind: 'video', id: 1 })).toThrow();
  });

  test('formats frame steps and zoom, and rejects bad values', () => {
    expect(formatCommand({ type: 'step', direction: 'forward' })).toBe('step forward');
    expect(formatCommand({ type: 'step', direction: 'back' })).toBe('step back');
    expect(() => formatCommand({ type: 'step', direction: 'sideways' })).toThrow();
    expect(formatCommand({ type: 'zoom', level: 0.5, x: 0.25, y: 0.75 })).toBe('zoom 0.5 0.25 0.75');
    expect(() => formatCommand({ type: 'zoom', level: 4, x: 0.5, y: 0.5 })).toThrow();
    expect(() => formatCommand({ type: 'zoom', level: 1, x: 1.5, y: 0.5 })).toThrow();
    expect(() => formatCommand({ type: 'zoom', level: NaN })).toThrow();
  });

  test('rejects a path that would start a second command', () => {
    expect(() => formatCommand({ type: 'load', path: 'a.mp4\nquit' })).toThrow();
    expect(() => formatCommand({ type: 'load', path: '' })).toThrow();
  });

  test('rejects numbers that are not finite or out of range', () => {
    expect(() => formatCommand({ type: 'seek', seconds: NaN })).toThrow();
    expect(() => formatCommand({ type: 'seek', seconds: -1 })).toThrow();
    expect(() => formatCommand({ type: 'rate', rate: 0 })).toThrow();
    expect(() => formatCommand({ type: 'rate', rate: 5 })).toThrow();
    expect(() => formatCommand({ type: 'volume', volume: 201 })).toThrow();
    expect(() => formatCommand({ type: 'volume', volume: 1.5 })).toThrow();
  });

  test('rejects unknown command types', () => {
    expect(() => formatCommand({ type: 'shell', cmd: 'rm -rf /' })).toThrow();
    expect(() => formatCommand(null)).toThrow();
  });
});

describe('formatCommand for audio, visualizer, effects and aspect', () => {
  const flat = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

  test('formats the audio chain state', () => {
    expect(formatCommand({ type: 'audio', gains: flat, preamp: 1, bass: false, pan: 0 }))
      .toBe('audio 0 0 0 0 0 0 0 0 0 0 1 0 0');
    expect(formatCommand({ type: 'audio', gains: [6, 5, 4, 2, 0, 0, 0, 0, 0, -3], preamp: 1.05, bass: true, pan: -0.5 }))
      .toBe('audio 6 5 4 2 0 0 0 0 0 -3 1.05 1 -0.5');
  });

  test('rejects audio values that are out of range or malformed', () => {
    expect(() => formatCommand({ type: 'audio', gains: [0, 0, 0], preamp: 1, bass: false, pan: 0 })).toThrow();
    expect(() => formatCommand({ type: 'audio', gains: [13, ...flat.slice(1)], preamp: 1, bass: false, pan: 0 })).toThrow();
    expect(() => formatCommand({ type: 'audio', gains: flat, preamp: 3, bass: false, pan: 0 })).toThrow();
    expect(() => formatCommand({ type: 'audio', gains: flat, preamp: 1, bass: 1, pan: 0 })).toThrow();
    expect(() => formatCommand({ type: 'audio', gains: flat, preamp: 1, bass: false, pan: 2 })).toThrow();
  });

  test('accepts only known visualizer modes and themes', () => {
    expect(formatCommand({ type: 'visualizer', mode: 'spectrum', theme: 'ice' })).toBe('visualizer spectrum ice');
    expect(() => formatCommand({ type: 'visualizer', mode: 'circle', theme: 'ice' })).toThrow();
    expect(() => formatCommand({ type: 'visualizer', mode: 'bars', theme: 'neon' })).toThrow();
  });

  test('formats effects and rejects out-of-range values', () => {
    const base = { type: 'effects', brightness: 100, contrast: 100, saturation: 100, hue: 0, invert: 0, sepia: 0, grayscale: 0, blur: 0, flip: false };
    expect(formatCommand(base)).toBe('effects 100 100 100 0 0 0 0 0 0');
    expect(formatCommand({ ...base, grayscale: 100, flip: true })).toBe('effects 100 100 100 0 0 0 100 0 1');
    expect(() => formatCommand({ ...base, hue: 400 })).toThrow();
    expect(() => formatCommand({ ...base, blur: 11 })).toThrow();
    expect(() => formatCommand({ ...base, flip: 'yes' })).toThrow();
  });

  test('formats aspect and refuses bad input', () => {
    expect(formatCommand({ type: 'aspect', ratio: 1.7778, fill: false })).toBe('aspect 1.7778 0');
    expect(formatCommand({ type: 'aspect', ratio: 0, fill: true })).toBe('aspect 0 1');
    expect(() => formatCommand({ type: 'aspect', ratio: -1, fill: false })).toThrow();
  });
});

describe('parseLine', () => {
  test('parses events and logs', () => {
    expect(parseLine('EVT {"event":"time-pos","value":4.5}')).toEqual({ kind: 'event', event: 'time-pos', value: 4.5 });
    expect(parseLine('LOG unknown command: x')).toEqual({ kind: 'log', text: 'unknown command: x' });
  });

  test('ignores malformed or unrelated lines', () => {
    expect(parseLine('EVT {not json')).toBeNull();
    expect(parseLine('EVT {"value":1}')).toBeNull();
    expect(parseLine('hello')).toBeNull();
    expect(parseLine(42)).toBeNull();
  });
});
