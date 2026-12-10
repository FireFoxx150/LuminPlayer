import React, { useEffect, useState } from 'react';
import { Keyboard, Radio, Tv } from 'lucide-react';
import {
  ActionId,
  KEY_ACTIONS,
  KeyBindings,
  formatKey,
  isModifierOnly,
  normalizeKey,
} from '../services/keybindings';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
  keyBindings: KeyBindings;
  onChangeBinding: (id: ActionId, combo: string) => void;
  onClearBinding: (id: ActionId) => void;
  onResetBindings: () => void;
}

const HARDWARE_KEYS = [
  { key: '⏯ Play / Pause', desc: 'Hardware media button to play or pause current track' },
  { key: '⏭ Next Track', desc: 'Hardware media button to skip to next track in queue' },
  { key: '⏮ Previous Track', desc: 'Hardware media button to go back to previous track' },
  { key: '⏹ Stop', desc: 'Hardware stop button to halt playback and seek to 0:00' },
  { key: '⏪ ⏩ Fast Seek', desc: 'Hardware seek buttons jump backward/forward 10 seconds' },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({
  isOpen,
  onClose,
  keyBindings,
  onChangeBinding,
  onClearBinding,
  onResetBindings,
}) => {
  const [capturing, setCapturing] = useState<ActionId | null>(null);

  // While a row is waiting for a key, the next press is captured here instead
  // of reaching the player. Escape cancels.
  useEffect(() => {
    if (!capturing) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (isModifierOnly(e.key)) return;
      // Detach now, not when React re-renders: a key pressed before the
      // re-render would otherwise be swallowed by this listener.
      window.removeEventListener('keydown', onKey, true);
      setCapturing(null);
      if (e.key !== 'Escape') onChangeBinding(capturing, normalizeKey(e));
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [capturing, onChangeBinding]);

  if (!isOpen) return null;

  const sections = [
    { title: 'Playback & Navigation Hotkeys', group: 'playback' as const },
    { title: 'Audio, Subtitles & Display', group: 'display' as const },
  ];

  const renderRow = (id: ActionId, label: string) => {
    const keys = keyBindings[id];
    const isCapturing = capturing === id;
    return (
      <div key={id} className="flex items-center justify-between gap-3 p-2.5 text-xs">
        <span className="text-slate-300 flex-1">{label}</span>
        <div className="flex items-center gap-2">
          {isCapturing ? (
            <span className="text-orange-300 animate-pulse">Press a key (Esc cancels)</span>
          ) : (
            <kbd className="px-2.5 py-1 bg-[#161c2d] border border-slate-700/80 rounded font-mono text-[11px] text-orange-300 font-semibold shadow-xs whitespace-nowrap">
              {keys.length ? keys.map(formatKey).join('  /  ') : '—'}
            </kbd>
          )}
          <button
            onClick={() => setCapturing(isCapturing ? null : id)}
            className="px-2 py-1 text-[11px] text-slate-300 border border-slate-700/80 rounded hover:text-white hover:bg-slate-800/60 transition-colors"
          >
            {isCapturing ? 'Cancel' : 'Change'}
          </button>
          {keys.length > 0 && !isCapturing && (
            <button
              onClick={() => onClearBinding(id)}
              className="px-2 py-1 text-[11px] text-slate-500 hover:text-slate-200 transition-colors"
            >
              Clear
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-2xl bg-[#0e121d] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80 bg-[#121726]/60">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-400">
              <Keyboard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white tracking-tight">Keyboard Media Buttons & Hotkeys</h2>
              <p className="text-xs text-slate-400">Click Change to set a new key for any hotkey</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6">
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-orange-400 uppercase tracking-wider flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5" />
              Hardware Keyboard Media Keys & Remote
            </h3>
            <div className="bg-slate-900/40 rounded-xl border border-slate-800/60 divide-y divide-slate-800/50">
              {HARDWARE_KEYS.map((item) => (
                <div key={item.key} className="flex items-center justify-between p-2.5 text-xs">
                  <span className="text-slate-300 flex-1">{item.desc}</span>
                  <kbd className="px-2.5 py-1 bg-[#161c2d] border border-slate-700/80 rounded font-mono text-[11px] text-orange-300 font-semibold shadow-xs whitespace-nowrap ml-3">
                    {item.key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>

          {sections.map((section) => (
            <div key={section.title} className="space-y-2.5">
              <h3 className="text-xs font-semibold text-orange-400 uppercase tracking-wider flex items-center gap-1.5">
                <Tv className="w-3.5 h-3.5" />
                {section.title}
              </h3>
              <div className="bg-slate-900/40 rounded-xl border border-slate-800/60 divide-y divide-slate-800/50">
                {KEY_ACTIONS.filter((action) => action.group === section.group).map((action) =>
                  renderRow(action.id, action.label),
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3.5 border-t border-slate-800/80 bg-[#121726]/60">
          <button
            onClick={onResetBindings}
            className="text-xs text-slate-400 hover:text-white transition-colors"
          >
            Reset to defaults
          </button>
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-white bg-orange-600 hover:bg-orange-500 rounded-lg transition-colors"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
