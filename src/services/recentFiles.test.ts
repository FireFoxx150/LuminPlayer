import { describe, expect, test } from 'bun:test';
import { addRecent, loadRecent, saveRecent, type RecentFile } from './recentFiles';

const stream = (title: string, n = 0): RecentFile => ({ title, src: `https://example.com/${title}.mp4`, isLocal: false, playedAt: n });
const local = (title: string, n = 0): RecentFile => ({ title, src: '', isLocal: true, playedAt: n });

function memory(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  } as unknown as Storage;
}

describe('addRecent', () => {
  test('puts the newest entry first and drops an older one for the same stream', () => {
    const list = addRecent([stream('a'), stream('b')], stream('b', 5));
    expect(list.map((e) => e.title)).toEqual(['b', 'a']);
    expect(list[0].playedAt).toBe(5);
  });

  test('matches local files by title, since their blob URLs change', () => {
    const list = addRecent([local('clip', 1)], local('clip', 2));
    expect(list).toHaveLength(1);
    expect(list[0].playedAt).toBe(2);
  });

  test('keeps only the newest 20 entries', () => {
    let list: RecentFile[] = [];
    for (let i = 0; i < 25; i++) list = addRecent(list, stream(`s${i}`, i));
    expect(list).toHaveLength(20);
    expect(list[0].title).toBe('s24');
    expect(list[19].title).toBe('s5');
  });
});

describe('loadRecent / saveRecent', () => {
  test('round-trips the list', () => {
    const storage = memory();
    saveRecent([stream('a')], storage);
    expect(loadRecent(storage)).toEqual([stream('a')]);
  });

  test('treats corrupt or missing data as an empty list', () => {
    const storage = memory();
    storage.setItem('lumin_recent_files', '{not json');
    expect(loadRecent(storage)).toEqual([]);
    expect(loadRecent(memory())).toEqual([]);
  });
});
