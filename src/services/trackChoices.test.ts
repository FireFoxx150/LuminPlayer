import { describe, expect, test } from 'bun:test';
import { loadTrackChoice, saveTrackChoice } from './trackChoices';

function memoryStorage(initial?: string) {
  const data = new Map<string, string>(initial ? [['lumin_track_choices', initial]] : []);
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

describe('track choices', () => {
  test('saves audio and subtitle choices for a file and merges them', () => {
    const storage = memoryStorage();
    saveTrackChoice('/films/a.mkv', { audio: 2 }, storage);
    saveTrackChoice('/films/a.mkv', { subtitle: 'no' }, storage);
    expect(loadTrackChoice('/films/a.mkv', storage)).toEqual({ audio: 2, subtitle: 'no' });
    expect(loadTrackChoice('/films/b.mkv', storage)).toEqual({});
  });

  test('treats unreadable storage as empty', () => {
    expect(loadTrackChoice('/films/a.mkv', memoryStorage('not json'))).toEqual({});
    expect(loadTrackChoice('/films/a.mkv', memoryStorage('[1,2]'))).toEqual({});
  });
});
