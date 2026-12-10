export type RepeatMode = 'off' | 'all' | 'one';

export interface NextIndexOptions {
  shuffle: boolean;
  repeat: RepeatMode;
  random?: () => number;
}

/**
 * Returns the index to play after `current`, or null when playback should not
 * move (empty playlist, repeat-one, or end of a playlist with repeat off).
 */
export function getNextIndex(
  current: number,
  length: number,
  { shuffle, repeat, random = Math.random }: NextIndexOptions,
): number | null {
  if (length === 0 || repeat === 'one') return null;

  if (shuffle && length > 1) {
    let next = Math.floor(random() * length);
    while (next === current) {
      next = Math.floor(random() * length);
    }
    return next;
  }

  if (current < length - 1) return current + 1;
  if (repeat === 'all') return 0;
  return null;
}
