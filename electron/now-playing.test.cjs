const { test, expect } = require('bun:test');
const { sanitizeNowPlaying } = require('./now-playing.cjs');

test('keeps a well-formed payload', () => {
  expect(sanitizeNowPlaying({ status: 'Playing', title: 'Song', artist: 'Band', duration: 212 })).toEqual({
    status: 'Playing', title: 'Song', artist: 'Band', duration: 212,
  });
});

test('rejects non-object payloads', () => {
  expect(sanitizeNowPlaying(null)).toBeNull();
  expect(sanitizeNowPlaying('Playing')).toBeNull();
  expect(sanitizeNowPlaying(undefined)).toBeNull();
});

test('replaces an unknown status with Stopped', () => {
  expect(sanitizeNowPlaying({ status: 'Hacked' }).status).toBe('Stopped');
  expect(sanitizeNowPlaying({ status: 42 }).status).toBe('Stopped');
});

test('replaces non-string text with empty strings and caps its length', () => {
  const info = sanitizeNowPlaying({ title: { x: 1 }, artist: 'a'.repeat(2000) });
  expect(info.title).toBe('');
  expect(info.artist.length).toBe(500);
});

test('replaces a bad duration with zero', () => {
  expect(sanitizeNowPlaying({ duration: -5 }).duration).toBe(0);
  expect(sanitizeNowPlaying({ duration: NaN }).duration).toBe(0);
  expect(sanitizeNowPlaying({ duration: Infinity }).duration).toBe(0);
  expect(sanitizeNowPlaying({ duration: '12' }).duration).toBe(0);
});
