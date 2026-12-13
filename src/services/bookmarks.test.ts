import { describe, expect, test } from 'bun:test';
import { loadBookmarks, saveBookmarks, toggleBookmark, BOOKMARKS_KEY } from './bookmarks';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
    key: () => null,
    get length() { return data.size; },
  } as Storage;
}

describe('toggleBookmark', () => {
  test('adds a bookmark, keeping times sorted', () => {
    expect(toggleBookmark([90], 30)).toEqual([30, 90]);
  });

  test('removes a bookmark set within a second of the same spot', () => {
    expect(toggleBookmark([30, 90], 30.4)).toEqual([90]);
  });
});

describe('bookmark storage', () => {
  test('round-trips per-file bookmarks', () => {
    const storage = memoryStorage();
    saveBookmarks({ 'https://example.com/a.mp4': [12, 40] }, storage);
    expect(loadBookmarks(storage)).toEqual({ 'https://example.com/a.mp4': [12, 40] });
  });

  test('malformed storage falls back to none', () => {
    const storage = memoryStorage();
    storage.setItem(BOOKMARKS_KEY, '{not json');
    expect(loadBookmarks(storage)).toEqual({});
  });
});
