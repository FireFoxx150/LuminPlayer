export type ActionId =
  | 'play'
  | 'seekBack'
  | 'seekBackFine'
  | 'seekForward'
  | 'seekForwardFine'
  | 'jumpBack'
  | 'jumpForward'
  | 'volumeUp'
  | 'volumeDown'
  | 'mute'
  | 'fullscreen'
  | 'subtitles'
  | 'equalizer'
  | 'pip'
  | 'screenshot'
  | 'snapshotSeries'
  | 'bookmark'
  | 'slower'
  | 'faster'
  | 'resetSpeed'
  | 'next'
  | 'prev'
  | 'loop'
  | 'resetVideo'
  | 'frameForward'
  | 'frameBack'
  | 'chapterPrev'
  | 'chapterNext'
  | 'zoomIn'
  | 'zoomOut'
  | 'resetZoom'
  | 'stats'
  | 'shortcuts';

export type KeyBindings = Record<ActionId, string[]>;

export interface KeyAction {
  id: ActionId;
  label: string;
  group: 'playback' | 'display';
  defaults: string[];
}

export const KEY_ACTIONS: KeyAction[] = [
  { id: 'play', label: 'Play / Pause', group: 'playback', defaults: [' ', 'k'] },
  { id: 'seekBack', label: 'Seek -5 seconds', group: 'playback', defaults: ['ArrowLeft'] },
  { id: 'seekBackFine', label: 'Seek -1 second', group: 'playback', defaults: ['Shift+ArrowLeft'] },
  { id: 'seekForward', label: 'Seek +5 seconds', group: 'playback', defaults: ['ArrowRight'] },
  { id: 'seekForwardFine', label: 'Seek +1 second', group: 'playback', defaults: ['Shift+ArrowRight'] },
  { id: 'jumpBack', label: 'Fast seek -10 seconds', group: 'playback', defaults: ['j'] },
  { id: 'jumpForward', label: 'Fast seek +10 seconds', group: 'playback', defaults: ['l'] },
  { id: 'next', label: 'Next track', group: 'playback', defaults: ['n'] },
  { id: 'prev', label: 'Previous track', group: 'playback', defaults: ['b'] },
  { id: 'slower', label: 'Slower playback (0.1x steps)', group: 'playback', defaults: ['['] },
  { id: 'faster', label: 'Faster playback (0.1x steps)', group: 'playback', defaults: [']'] },
  { id: 'resetSpeed', label: 'Reset speed to 1.0x', group: 'playback', defaults: ['0'] },
  { id: 'loop', label: 'Set A-B loop points', group: 'playback', defaults: ['a'] },
  { id: 'frameForward', label: 'Next video frame (pauses)', group: 'playback', defaults: ['.'] },
  { id: 'frameBack', label: 'Previous video frame (pauses)', group: 'playback', defaults: [','] },
  { id: 'chapterPrev', label: 'Previous chapter', group: 'playback', defaults: ['PageUp'] },
  { id: 'chapterNext', label: 'Next chapter', group: 'playback', defaults: ['PageDown'] },
  { id: 'volumeUp', label: 'Volume up 5%', group: 'display', defaults: ['ArrowUp'] },
  { id: 'volumeDown', label: 'Volume down 5%', group: 'display', defaults: ['ArrowDown'] },
  { id: 'mute', label: 'Mute / unmute', group: 'display', defaults: ['m'] },
  { id: 'equalizer', label: 'Open equaliser and DSP effects', group: 'display', defaults: ['e'] },
  { id: 'subtitles', label: 'Toggle subtitles', group: 'display', defaults: ['c'] },
  { id: 'fullscreen', label: 'Toggle fullscreen', group: 'display', defaults: ['f'] },
  { id: 'pip', label: 'Picture-in-picture mini player', group: 'display', defaults: ['p'] },
  { id: 'screenshot', label: 'Take screenshot', group: 'display', defaults: ['s'] },
  { id: 'snapshotSeries', label: 'Screenshot series (5 frames, 1 s apart)', group: 'display', defaults: ['v'] },
  { id: 'bookmark', label: 'Add or remove bookmark at this time', group: 'playback', defaults: ['x'] },
  { id: 'resetVideo', label: 'Reset video colour and geometry', group: 'display', defaults: ['r'] },
  { id: 'zoomIn', label: 'Zoom video in', group: 'display', defaults: ['+', '='] },
  { id: 'zoomOut', label: 'Zoom video out', group: 'display', defaults: ['-'] },
  { id: 'resetZoom', label: 'Reset zoom to 100%', group: 'display', defaults: ['Ctrl+0'] },
  { id: 'stats', label: 'Playback statistics', group: 'display', defaults: ['Alt+j'] },
  { id: 'shortcuts', label: 'Shortcuts guide', group: 'display', defaults: ['?'] },
];

// Keys that can't be bound: Escape cancels a rebinding.
export const RESERVED_KEYS = ['Escape'];

const MODIFIER_ONLY = ['Shift', 'Control', 'Alt', 'Meta'];

export function defaultKeyBindings(): KeyBindings {
  const bindings = {} as KeyBindings;
  for (const action of KEY_ACTIONS) bindings[action.id] = [...action.defaults];
  return bindings;
}

/**
 * Turns a keyboard event into a binding string such as "k", "Shift+ArrowLeft"
 * or "Ctrl+j". Letters are lowercased so Shift+letter matches the plain key.
 */
export function normalizeKey(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'altKey' | 'shiftKey'>): string {
  let key = e.key;
  if (key.length === 1 && /[a-z]/i.test(key)) key = key.toLowerCase();
  const named = key.length > 1;
  let prefix = '';
  if (e.ctrlKey) prefix += 'Ctrl+';
  if (e.altKey) prefix += 'Alt+';
  if (e.shiftKey && named) prefix += 'Shift+';
  return prefix + key;
}

/** True when the event is only a modifier press, which can't be bound. */
export function isModifierOnly(key: string): boolean {
  return MODIFIER_ONLY.includes(key);
}

export function findAction(bindings: KeyBindings, combo: string): ActionId | undefined {
  return KEY_ACTIONS.find((action) => bindings[action.id].includes(combo))?.id;
}

/**
 * Gives `combo` to `id`. Any other action that had it loses it, so each key
 * drives at most one action.
 */
export function setBinding(bindings: KeyBindings, id: ActionId, combo: string): KeyBindings {
  const next = {} as KeyBindings;
  for (const action of KEY_ACTIONS) {
    next[action.id] = action.id === id
      ? [combo]
      : bindings[action.id].filter((k) => k !== combo);
  }
  return next;
}

const ARROW_SYMBOLS: Record<string, string> = {
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
};

/** Human-readable label for a binding, e.g. "Shift+ArrowLeft" -> "Shift+←". */
export function formatKey(combo: string): string {
  if (combo === ' ') return 'Space';
  return combo.replace(/Arrow(Left|Right|Up|Down)/g, (name) => ARROW_SYMBOLS[name]);
}

const STORAGE_KEY = 'lumin_keybindings';

/** Loads saved bindings, keeping defaults for any action the saved data lacks. */
export function loadKeyBindings(storage: Pick<Storage, 'getItem'> = localStorage): KeyBindings {
  const bindings = defaultKeyBindings();
  try {
    const saved = JSON.parse(storage.getItem(STORAGE_KEY) || '{}') as Partial<Record<ActionId, unknown>>;
    for (const action of KEY_ACTIONS) {
      const value = saved[action.id];
      if (Array.isArray(value) && value.every((k) => typeof k === 'string')) {
        bindings[action.id] = value;
      }
    }
  } catch {
    // Corrupt data: fall back to defaults.
  }
  return bindings;
}

export function saveKeyBindings(bindings: KeyBindings, storage: Pick<Storage, 'setItem'> = localStorage): void {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(bindings));
  } catch {
    // Storage full or unavailable: bindings stay in memory for this session.
  }
}
