// Recently played media, kept in localStorage. Local files cannot be replayed after a restart
// (the browser keeps no path for them), so they are listed but only reopen through the file picker.

export const RECENT_KEY = 'lumin_recent_files';
const MAX_RECENT = 20;

export type RecentFile = {
  title: string;
  /** Stream URL; empty for local files. */
  src: string;
  isLocal: boolean;
  playedAt: number;
};

export function loadRecent(storage: Storage = localStorage): RecentFile[] {
  try {
    const raw = storage.getItem(RECENT_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as RecentFile[]) : [];
  } catch {
    return [];
  }
}

export function saveRecent(list: RecentFile[], storage: Storage = localStorage): void {
  try {
    storage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    // Storage full or unavailable: the list is a convenience, so ignore
  }
}

/** Identity of a recent entry: the stream URL, or the title for local files. */
export const recentKey = (entry: RecentFile) => (entry.isLocal ? `local:${entry.title}` : entry.src);

/** Puts `entry` at the top, dropping an older entry for the same media, and keeps the newest 20. */
export function addRecent(list: RecentFile[], entry: RecentFile): RecentFile[] {
  return [entry, ...list.filter((item) => recentKey(item) !== recentKey(entry))].slice(0, MAX_RECENT);
}
