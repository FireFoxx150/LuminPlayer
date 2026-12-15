// Remembers the audio and subtitle track picked for each file, so it comes back next time.
import { localFilePath } from './localFiles';

const STORAGE_KEY = 'lumin_track_choices';

export type TrackChoice = { audio?: number; subtitle?: number | 'no' };
type TrackChoiceMap = Record<string, TrackChoice>;

/** Where a file's choices are stored, or null for a blob URL with no real path (it won't survive a reload). */
export function trackChoiceKey(src: string): string | null {
  const key = localFilePath(src) ?? src;
  return key.startsWith('blob:') ? null : key;
}

function readMap(storage: Pick<Storage, 'getItem'>): TrackChoiceMap {
  try {
    const parsed = JSON.parse(storage.getItem(STORAGE_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? (parsed as TrackChoiceMap) : {};
  } catch {
    return {};
  }
}

export function loadTrackChoice(key: string, storage: Pick<Storage, 'getItem'> = localStorage): TrackChoice {
  return readMap(storage)[key] ?? {};
}

// shortcut: every file that gets a track choice is kept, upgrade to a cap like resume positions if it grows
export function saveTrackChoice(
  key: string,
  change: TrackChoice,
  storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage,
): void {
  const map = readMap(storage);
  map[key] = { ...map[key], ...change };
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Storage full or unavailable: the choice simply isn't remembered.
  }
}
