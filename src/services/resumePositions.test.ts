import { describe, expect, test } from 'bun:test';
import { loadResumeMap, resumeTarget, saveResumePosition } from './resumePositions';

const memory = () => {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
};

describe('resumeTarget', () => {
  test('resumes a saved position in the middle of a file', () => {
    expect(resumeTarget(120, 600)).toBe(120);
  });

  test('starts from the beginning when nothing is saved', () => {
    expect(resumeTarget(undefined, 600)).toBeNull();
  });

  test('ignores positions near the start', () => {
    expect(resumeTarget(3, 600)).toBeNull();
  });

  test('ignores positions near the end, which count as finished', () => {
    expect(resumeTarget(595, 600)).toBeNull();
  });

  test('ignores short files and unknown durations', () => {
    expect(resumeTarget(20, 25)).toBeNull();
    expect(resumeTarget(120, Infinity)).toBeNull();
    expect(resumeTarget(120, NaN)).toBeNull();
  });
});

describe('saveResumePosition', () => {
  test('saves the position and reads it back', () => {
    const store = memory();
    saveResumePosition('https://example.com/a.mp4', 123.9, 600, store);
    expect(loadResumeMap(store)['https://example.com/a.mp4']).toBe(123);
  });

  test('forgets a file once it is finished', () => {
    const store = memory();
    saveResumePosition('https://example.com/a.mp4', 120, 600, store);
    saveResumePosition('https://example.com/a.mp4', 598, 600, store);
    expect(loadResumeMap(store)['https://example.com/a.mp4']).toBeUndefined();
  });

  test('does not overwrite a saved position with a near-zero time', () => {
    const store = memory();
    saveResumePosition('https://example.com/a.mp4', 300, 600, store);
    saveResumePosition('https://example.com/a.mp4', 0.4, 600, store);
    expect(loadResumeMap(store)['https://example.com/a.mp4']).toBe(300);
  });

  test('never saves blob URLs, which do not survive a reload', () => {
    const store = memory();
    saveResumePosition('blob:http://localhost/abc', 120, 600, store);
    expect(loadResumeMap(store)).toEqual({});
  });

  test('skips short files and streams with unknown duration', () => {
    const store = memory();
    saveResumePosition('https://example.com/short.mp3', 10, 20, store);
    saveResumePosition('https://example.com/live.m3u8', 10, Infinity, store);
    expect(loadResumeMap(store)).toEqual({});
  });
});
