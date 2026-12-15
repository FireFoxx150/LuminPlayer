import { describe, expect, test } from 'bun:test';
const { isAllowedLoad } = require('./mpv-access.cjs');

describe('isAllowedLoad', () => {
  const picked = new Set(['/home/user/Videos/clip.mp4']);

  test('allows files the user picked', () => {
    expect(isAllowedLoad('/home/user/Videos/clip.mp4', picked)).toBe(true);
  });

  test('allows http and https URLs', () => {
    expect(isAllowedLoad('https://example.com/stream.m3u8', picked)).toBe(true);
    expect(isAllowedLoad('http://example.com/a.mp4', picked)).toBe(true);
  });

  test('refuses other local paths the user did not pick', () => {
    expect(isAllowedLoad('/etc/passwd', picked)).toBe(false);
    expect(isAllowedLoad('/home/user/Videos/other.mp4', picked)).toBe(false);
  });

  test('refuses other schemes', () => {
    expect(isAllowedLoad('file:///etc/passwd', picked)).toBe(false);
    expect(isAllowedLoad('ftp://example.com/a.mp4', picked)).toBe(false);
    expect(isAllowedLoad('data:text/plain,hi', picked)).toBe(false);
  });

  test('refuses empty or non-string input', () => {
    expect(isAllowedLoad('', picked)).toBe(false);
    expect(isAllowedLoad(undefined, picked)).toBe(false);
  });
});
