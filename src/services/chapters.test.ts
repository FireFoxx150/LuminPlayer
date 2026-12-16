import { describe, expect, test } from 'bun:test';
import { nextChapterTime, previousChapterTime, type Chapter } from './chapters';

const chapters: Chapter[] = [
  { time: 0, title: 'Intro' },
  { time: 60, title: 'Middle' },
  { time: 120, title: 'End' },
];

describe('chapter navigation', () => {
  test('next goes to the first chapter that starts after the current time', () => {
    expect(nextChapterTime(chapters, 10)).toBe(60);
    expect(nextChapterTime(chapters, 59.8)).toBe(60);
    expect(nextChapterTime(chapters, 120)).toBeNull();
  });

  test('previous restarts the chapter after a few seconds, and goes back when near its start', () => {
    expect(previousChapterTime(chapters, 30)).toBe(0);
    expect(previousChapterTime(chapters, 80)).toBe(60);
    expect(previousChapterTime(chapters, 61)).toBe(0);
    expect(previousChapterTime(chapters, 0)).toBe(0);
  });

  test('a file without chapters has nowhere to go', () => {
    expect(nextChapterTime([], 10)).toBeNull();
    expect(previousChapterTime([], 10)).toBeNull();
  });
});
