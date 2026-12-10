// Per-file bookmarks, stored in localStorage keyed by the file's URL.
// Local files (blob URLs) are skipped: they do not survive a reload.

export const BOOKMARKS_KEY = 'lumin_bookmarks';
const MERGE_WINDOW = 1; // a bookmark within 1 s of an existing one counts as that one

export type BookmarkMap = Record<string, number[]>;

export function loadBookmarks(storage: Storage = localStorage): BookmarkMap {
  try {
    const raw = storage.getItem(BOOKMARKS_KEY);
    return raw ? (JSON.parse(raw) as BookmarkMap) : {};
  } catch {
    return {};
  }
}

export function saveBookmarks(map: BookmarkMap, storage: Storage = localStorage): void {
  try {
    storage.setItem(BOOKMARKS_KEY, JSON.stringify(map));
  } catch {
    // Storage full or unavailable: bookmarks are a convenience, so ignore
  }
}

/** Adds a bookmark at `time`, or removes the one already there. Returns the new list. */
export function toggleBookmark(times: number[], time: number): number[] {
  const existing = times.find((t) => Math.abs(t - time) <= MERGE_WINDOW);
  if (existing !== undefined) return times.filter((t) => t !== existing);
  return [...times, Math.floor(time)].sort((a, b) => a - b);
}
