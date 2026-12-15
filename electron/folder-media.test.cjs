import { describe, expect, test } from 'bun:test';
const { mediaAfter } = require('./folder-media.cjs');

// A fake directory: a list of [name, kind] pairs, where kind is 'file', 'dir' or 'link'.
function fakeDir(entries) {
  return () =>
    entries.map(([name, kind]) => ({
      name,
      isFile: () => kind === 'file',
    }));
}

describe('mediaAfter', () => {
  test('returns the media files after the picked one, in natural order', () => {
    const readDir = fakeDir([
      ['ep10.mkv', 'file'],
      ['ep2.mkv', 'file'],
      ['ep1.mkv', 'file'],
      ['ep3.mkv', 'file'],
    ]);
    expect(mediaAfter('/shows/ep2.mkv', readDir)).toEqual(['/shows/ep3.mkv', '/shows/ep10.mkv']);
  });

  test('ignores subtitles, images and other non-media files', () => {
    const readDir = fakeDir([
      ['a.mp4', 'file'],
      ['b.srt', 'file'],
      ['c.jpg', 'file'],
      ['d.mp3', 'file'],
    ]);
    expect(mediaAfter('/x/a.mp4', readDir)).toEqual(['/x/d.mp3']);
  });

  test('skips subfolders and symlinks', () => {
    const readDir = fakeDir([
      ['a.mp4', 'file'],
      ['b.mp4', 'dir'],
      ['c.mp4', 'link'],
      ['d.mp4', 'file'],
    ]);
    expect(mediaAfter('/x/a.mp4', readDir)).toEqual(['/x/d.mp4']);
  });

  test('returns nothing when the picked file is the last one', () => {
    const readDir = fakeDir([
      ['a.mp4', 'file'],
      ['z.mp4', 'file'],
    ]);
    expect(mediaAfter('/x/z.mp4', readDir)).toEqual([]);
  });

  test('returns nothing when the folder cannot be read', () => {
    const readDir = () => {
      throw new Error('EACCES');
    };
    expect(mediaAfter('/locked/a.mp4', readDir)).toEqual([]);
  });
});
