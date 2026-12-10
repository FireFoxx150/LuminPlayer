// Remembers where each file was, so reopening it picks up from there.

const STORAGE_KEY = 'lumin_resume_positions';

/** Shorter media is not worth remembering. */
export const MIN_RESUME_DURATION = 30;
/** Positions before this are treated as the start and not saved. */
export const MIN_RESUME_POSITION = 5;
/** Within this many seconds of the end, the file counts as finished. */
export const FINISHED_MARGIN = 10;

export type ResumeMap = Record<string, number>;

export function loadResumeMap(storage: Pick<Storage, 'getItem'> = localStorage): ResumeMap {
  try {
    const parsed = JSON.parse(storage.getItem(STORAGE_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? (parsed as ResumeMap) : {};
  } catch {
    return {};
  }
}

/**
 * Returns the time to resume from, or null when playback should start from
 * the beginning (no saved position, too short, or nearly finished).
 */
export function resumeTarget(saved: number | undefined, duration: number): number | null {
  if (saved === undefined || !Number.isFinite(duration)) return null;
  if (duration < MIN_RESUME_DURATION) return null;
  if (saved < MIN_RESUME_POSITION || saved >= duration - FINISHED_MARGIN) return null;
  return saved;
}

/**
 * Saves the position for `src`, or forgets it once the file is finished.
 * Blob URLs are skipped: they don't survive a reload, so saving them is useless.
 */
export function saveResumePosition(
  src: string,
  time: number,
  duration: number,
  storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage,
): void {
  if (!src || src.startsWith('blob:') || !Number.isFinite(duration)) return;
  if (duration < MIN_RESUME_DURATION) return;

  const map = loadResumeMap(storage);
  if (time >= duration - FINISHED_MARGIN) {
    delete map[src];
  } else if (time >= MIN_RESUME_POSITION) {
    map[src] = Math.floor(time);
  } else {
    return;
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Storage full or unavailable: resume simply won't be remembered.
  }
}
