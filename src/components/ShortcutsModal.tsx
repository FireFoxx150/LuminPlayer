import React from 'react';
import { Keyboard, Radio, Tv } from 'lucide-react';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const keyboardSections = [
    {
      title: 'Hardware Keyboard Media Keys & Remote',
      items: [
        { key: '⏯ Play / Pause', desc: 'Hardware media button to play or pause current track' },
        { key: '⏭ Next Track', desc: 'Hardware media button to skip to next track in queue' },
        { key: '⏮ Previous Track', desc: 'Hardware media button to go back to previous track' },
        { key: '⏹ Stop', desc: 'Hardware stop button to halt playback and seek to 0:00' },
        { key: '⏪ ⏩ Fast Seek', desc: 'Hardware seek buttons jump backward/forward 10 seconds' },
      ],
    },
    {
      title: 'Playback & Navigation Hotkeys',
      items: [
        { key: 'Space  or  K', desc: 'Toggle Play / Pause' },
        { key: '←  /  →', desc: 'Seek -5 seconds / +5 seconds' },
        { key: 'J  /  L', desc: 'Fast Seek -10 seconds / +10 seconds' },
        { key: 'N  /  B', desc: 'Next track / Previous track' },
        { key: '[  /  ]', desc: 'Decrease / Increase playback speed by 0.1x (0.25x - 4.0x)' },
        { key: '0', desc: 'Reset playback speed to normal 1.0x' },
        { key: 'A', desc: 'Set A-B Loop Points (Click once for A, once for B, once to clear)' },
      ],
    },
    {
      title: 'Audio, Subtitles & Display',
      items: [
        { key: '↑  /  ↓', desc: 'Volume Up / Down by 5% (Supports up to 200% VLC Overdrive)' },
        { key: 'M', desc: 'Mute / Unmute audio' },
        { key: 'E', desc: 'Open 10-Band Graphic Equalizer & DSP Effects' },
        { key: 'C', desc: 'Toggle Subtitles On / Off' },
        { key: 'F', desc: 'Toggle Fullscreen Mode' },
        { key: 'P', desc: 'Toggle Picture-in-Picture (PiP) mini player' },
        { key: 'S', desc: 'Take Screenshot snapshot of active video frame (PNG download)' },
        { key: 'R', desc: 'Reset all video color & geometry effects' },
        { key: '?', desc: 'Toggle this Shortcuts & Media Keys guide' },
      ],
    },
  ];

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
              <p className="text-xs text-slate-400">Complete guide to hardware buttons, OS media integration and hotkeys</p>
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
          {keyboardSections.map((sec, idx) => (
            <div key={idx} className="space-y-2.5">
              <h3 className="text-xs font-semibold text-orange-400 uppercase tracking-wider flex items-center gap-1.5">
                {idx === 0 ? <Radio className="w-3.5 h-3.5" /> : <Tv className="w-3.5 h-3.5" />}
                {sec.title}
              </h3>
              <div className="bg-slate-900/40 rounded-xl border border-slate-800/60 divide-y divide-slate-800/50">
                {sec.items.map((item, itemIdx) => (
                  <div key={itemIdx} className="flex items-center justify-between p-2.5 text-xs">
                    <span className="text-slate-300 flex-1">{item.desc}</span>
                    <kbd className="px-2.5 py-1 bg-[#161c2d] border border-slate-700/80 rounded font-mono text-[11px] text-orange-300 font-semibold shadow-xs whitespace-nowrap ml-3">
                      {item.key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3.5 border-t border-slate-800/80 bg-[#121726]/60">
          <span className="text-xs text-slate-400">
            Hardware keys automatically integrate with Windows, macOS, Linux & Android media controls
          </span>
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
