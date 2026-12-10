import { describe, expect, test } from 'bun:test';
import { getNextIndex } from './playlistNavigation';

describe('getNextIndex, sequential', () => {
  test('advances to the next track', () => {
    expect(getNextIndex(0, 3, { shuffle: false, repeat: 'off' })).toBe(1);
    expect(getNextIndex(1, 3, { shuffle: false, repeat: 'off' })).toBe(2);
  });

  test('stops at the end when repeat is off', () => {
    expect(getNextIndex(2, 3, { shuffle: false, repeat: 'off' })).toBeNull();
  });

  test('wraps to the start when repeat is all', () => {
    expect(getNextIndex(2, 3, { shuffle: false, repeat: 'all' })).toBe(0);
  });

  test('does not move when repeat is one', () => {
    expect(getNextIndex(1, 3, { shuffle: false, repeat: 'one' })).toBeNull();
  });

  test('does nothing for an empty playlist', () => {
    expect(getNextIndex(0, 0, { shuffle: false, repeat: 'all' })).toBeNull();
  });

  test('a single track wraps onto itself when repeat is all', () => {
    expect(getNextIndex(0, 1, { shuffle: false, repeat: 'all' })).toBe(0);
  });
});

describe('getNextIndex, shuffle', () => {
  test('picks the random index', () => {
    expect(getNextIndex(0, 4, { shuffle: true, repeat: 'off', random: () => 0.6 })).toBe(2);
  });

  test('re-rolls when the random pick is the current track', () => {
    const rolls = [0.1, 0.6];
    const random = () => rolls.shift() ?? 0.6;
    // First roll 0.1 maps to index 0, the current track, so it rolls again to 0.6 -> index 2.
    expect(getNextIndex(0, 4, { shuffle: true, repeat: 'off', random })).toBe(2);
  });

  test('falls back to sequential order for a single track', () => {
    expect(getNextIndex(0, 1, { shuffle: true, repeat: 'off', random: () => 0.9 })).toBeNull();
    expect(getNextIndex(0, 1, { shuffle: true, repeat: 'all', random: () => 0.9 })).toBe(0);
  });
});
