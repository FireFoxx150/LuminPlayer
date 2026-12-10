import { describe, expect, test } from 'bun:test';
import {
  KEY_ACTIONS,
  defaultKeyBindings,
  findAction,
  formatKey,
  loadKeyBindings,
  normalizeKey,
  saveKeyBindings,
  setBinding,
} from './keybindings';

const ev = (key: string, mods: Partial<Record<'ctrlKey' | 'altKey' | 'shiftKey', boolean>> = {}) => ({
  key,
  ctrlKey: !!mods.ctrlKey,
  altKey: !!mods.altKey,
  shiftKey: !!mods.shiftKey,
});

describe('normalizeKey', () => {
  test('lowercases letters so Shift+letter matches the plain key', () => {
    expect(normalizeKey(ev('K', { shiftKey: true }))).toBe('k');
    expect(normalizeKey(ev('k'))).toBe('k');
  });

  test('adds Shift only to named keys, not to symbols', () => {
    expect(normalizeKey(ev('ArrowLeft', { shiftKey: true }))).toBe('Shift+ArrowLeft');
    expect(normalizeKey(ev('?', { shiftKey: true }))).toBe('?');
  });

  test('builds Ctrl and Alt prefixes', () => {
    expect(normalizeKey(ev('j', { ctrlKey: true }))).toBe('Ctrl+j');
    expect(normalizeKey(ev('J', { ctrlKey: true, shiftKey: true }))).toBe('Ctrl+j');
  });
});

describe('findAction with the defaults', () => {
  const bindings = defaultKeyBindings();

  test('finds the action for a default key', () => {
    expect(findAction(bindings, ' ')).toBe('play');
    expect(findAction(bindings, 'k')).toBe('play');
    expect(findAction(bindings, 'Shift+ArrowLeft')).toBe('seekBackFine');
    expect(findAction(bindings, 'Ctrl+j')).toBe('stats');
  });

  test('keeps plain j as fast seek, not statistics', () => {
    expect(findAction(bindings, 'j')).toBe('jumpBack');
  });

  test('returns undefined for an unbound key', () => {
    expect(findAction(bindings, 'x')).toBeUndefined();
  });

  test('every default key belongs to exactly one action', () => {
    const seen = new Map<string, string>();
    for (const action of KEY_ACTIONS) {
      for (const key of bindings[action.id]) {
        expect(seen.has(key)).toBe(false);
        seen.set(key, action.id);
      }
    }
  });
});

describe('setBinding', () => {
  test('moves a key from one action to another', () => {
    const next = setBinding(defaultKeyBindings(), 'mute', 'x');
    expect(findAction(next, 'x')).toBe('mute');
    expect(next.mute).toEqual(['x']);
  });

  test('removes the key from the action that had it', () => {
    const next = setBinding(defaultKeyBindings(), 'mute', 'f');
    expect(next.fullscreen).toEqual([]);
    expect(findAction(next, 'f')).toBe('mute');
  });

  test('does not change the input', () => {
    const before = defaultKeyBindings();
    setBinding(before, 'mute', 'x');
    expect(before.mute).toEqual(['m']);
  });
});

describe('formatKey', () => {
  test('shows space and arrows readably', () => {
    expect(formatKey(' ')).toBe('Space');
    expect(formatKey('ArrowLeft')).toBe('←');
    expect(formatKey('Shift+ArrowRight')).toBe('Shift+→');
    expect(formatKey('Ctrl+j')).toBe('Ctrl+j');
  });
});

describe('load and save', () => {
  const memory = () => {
    const data = new Map<string, string>();
    return {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    };
  };

  test('round-trips saved bindings', () => {
    const store = memory();
    const changed = setBinding(defaultKeyBindings(), 'mute', 'x');
    saveKeyBindings(changed, store);
    expect(loadKeyBindings(store).mute).toEqual(['x']);
  });

  test('falls back to defaults for corrupt data', () => {
    const store = memory();
    store.setItem('lumin_keybindings', '{not json');
    expect(loadKeyBindings(store)).toEqual(defaultKeyBindings());
  });

  test('ignores malformed entries and keeps defaults for the rest', () => {
    const store = memory();
    store.setItem('lumin_keybindings', JSON.stringify({ mute: 'x', play: ['space'] }));
    const loaded = loadKeyBindings(store);
    expect(loaded.mute).toEqual(['m']);
    expect(loaded.play).toEqual(['space']);
  });
});
