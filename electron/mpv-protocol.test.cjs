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
