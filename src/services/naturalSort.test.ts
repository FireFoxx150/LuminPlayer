import { describe, expect, test } from 'bun:test';
import { naturalCompare } from './naturalSort';

describe('naturalCompare', () => {
  test('orders numbers by value, not character', () => {
    const names = ['Episode 10.mp4', 'Episode 2.mp4', 'Episode 1.mp4'];
    expect([...names].sort(naturalCompare)).toEqual([
      'Episode 1.mp4',
      'Episode 2.mp4',
      'Episode 10.mp4',
    ]);
  });

  test('ignores letter case', () => {
    expect(naturalCompare('intro.mp4', 'Intro.mp4')).toBe(0);
  });
});
