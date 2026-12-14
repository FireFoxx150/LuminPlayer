import React, { useState, useRef } from 'react';
import { SubtitleTrack, SubtitleSettings, SubtitleCue } from '../types/media';
import { parseSubtitleFile, exportToSRT, exportToVTT, formatTimestamp, plainCueText } from '../services/subtitleParser';
import { Subtitles, Upload, Search, Download, Clock, Type, Palette, Layout, Check } from 'lucide-react';

interface SubtitleManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  tracks: SubtitleTrack[];
  settings: SubtitleSettings;
  onUpdateSettings: (settings: Partial<SubtitleSettings>) => void;
  onAddCustomTrack: (track: SubtitleTrack) => void;
  currentTime: number;
  onSeek: (seconds: number) => void;
}

export const SubtitleManagerModal: React.FC<SubtitleManagerModalProps> = ({
  isOpen,
  onClose,
  tracks,
  settings,
  onUpdateSettings,
  onAddCustomTrack,
  currentTime,
  onSeek,
}) => {
  const [activeTab, setActiveTab] = useState<'tracks' | 'sync' | 'style' | 'transcript'>('tracks');
  const [searchQuery, setSearchQuery] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const currentTrack = tracks.find((t) => t.id === settings.selectedTrackId) || tracks[0];

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        const cues = parseSubtitleFile(content, file.name);
        const newTrack: SubtitleTrack = {
          id: `custom-${Date.now()}`,
          label: `${file.name.replace(/\.[^/.]+$/, '')} (Custom)`,
          language: 'custom',
          cues,
          isCustom: true,
        };
        onAddCustomTrack(newTrack);
        onUpdateSettings({ selectedTrackId: newTrack.id, enabled: true });
        setActiveTab('transcript');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const adjustDelay = (deltaMs: number) => {
    onUpdateSettings({ delayMs: settings.delayMs + deltaMs });
  };

  const handleExport = (format: 'srt' | 'vtt') => {
    if (!currentTrack || currentTrack.cues.length === 0) return;
    const content = format === 'srt' ? exportToSRT(currentTrack.cues) : exportToVTT(currentTrack.cues);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentTrack.label.replace(/[^A-Za-z0-9._-]+/g, '_')}.${format}`;
    a.click();
    // Revoke after the browser has had time to start the download.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const filteredCues = currentTrack?.cues.filter((cue) =>
    cue.text.toLowerCase().includes(searchQuery.toLowerCase())
  ) || [];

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
              <Subtitles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white tracking-tight">Subtitle & Transcript Engine</h2>
              <p className="text-xs text-slate-400">Multi-track SRT, WebVTT & ASS parser with sync and live styling</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 px-6 pt-3 border-b border-slate-800/60 bg-[#0e121d]">
          <button
            onClick={() => setActiveTab('tracks')}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors ${
              activeTab === 'tracks'
                ? 'border-orange-500 text-orange-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Tracks & Files ({tracks.length})
          </button>
          <button
            onClick={() => setActiveTab('sync')}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'sync'
                ? 'border-orange-500 text-orange-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Synchronization ({settings.delayMs === 0 ? '0ms' : `${settings.delayMs > 0 ? '+' : ''}${settings.delayMs}ms`})
          </button>
          <button
            onClick={() => setActiveTab('style')}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'style'
                ? 'border-orange-500 text-orange-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            Appearance
          </button>
          <button
            onClick={() => setActiveTab('transcript')}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'transcript'
                ? 'border-orange-500 text-orange-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            Live Transcript
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {/* TRACKS TAB */}
          {activeTab === 'tracks' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3.5 bg-slate-900/40 rounded-xl border border-slate-800/60">
                <div>
                  <div className="text-sm font-medium text-slate-200">Enable Subtitles</div>
                  <div className="text-xs text-slate-400">Display captions overlay over video viewport</div>
                </div>
                <button
                  onClick={() => onUpdateSettings({ enabled: !settings.enabled })}
                  className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                    settings.enabled ? 'bg-orange-500' : 'bg-slate-700'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      settings.enabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Track list */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                  Available Subtitle Tracks
                </div>
                {tracks.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400 bg-slate-900/20 rounded-xl border border-dashed border-slate-800">
                    No subtitle tracks detected. Load an external .srt, .vtt, or .ass file below.
                  </div>
                ) : (
                  tracks.map((t) => {
                    const isSelected = settings.selectedTrackId === t.id;
                    return (
                      <div
                        key={t.id}
                        onClick={() => {
                          onUpdateSettings({ selectedTrackId: t.id, enabled: true });
                        }}
                        className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${
                          isSelected && settings.enabled
                            ? 'bg-orange-500/10 border-orange-500/40 text-white'
                            : 'bg-slate-900/30 border-slate-800 hover:border-slate-700 text-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                              isSelected && settings.enabled
                                ? 'border-orange-500 bg-orange-500 text-white'
                                : 'border-slate-600'
                            }`}
                          >
                            {isSelected && settings.enabled && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </div>
                          <div>
                            <div className="text-xs font-medium">{t.label}</div>
                            <div className="text-xs text-slate-400 font-mono">
                              {t.cues.length} cues · {t.language}
                            </div>
                          </div>
                        </div>
                        {t.isCustom && (
                          <span className="text-xs bg-slate-800 text-slate-300 px-2 py-0.5 rounded">
                            Uploaded
                          </span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Upload External Subtitle File */}
              <div className="pt-2">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  accept=".srt,.vtt,.ass,.ssa,.lrc,.txt"
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-3.5 px-4 border border-dashed border-slate-700 hover:border-orange-500/70 rounded-xl bg-slate-900/30 hover:bg-orange-500/5 text-slate-300 hover:text-white flex items-center justify-center gap-2.5 transition-all text-xs font-medium cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-orange-400" />
                  Load External Subtitle (.srt, .vtt, .ass, .ssa, .lrc)
                </button>
              </div>
            </div>
          )}

          {/* SYNC TAB */}
          {activeTab === 'sync' && (
            <div className="space-y-6">
              <div className="p-4 bg-slate-900/40 rounded-xl border border-slate-800/60 text-center space-y-2">
                <div className="text-xs text-slate-400">Current Synchronization Offset</div>
                <div className="text-3xl font-mono font-bold text-orange-400 tabular-nums">
                  {settings.delayMs === 0 ? '0 ms' : `${settings.delayMs > 0 ? '+' : ''}${settings.delayMs} ms`}
                </div>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  {settings.delayMs > 0
                    ? 'Subtitles are delayed and will display later.'
                    : settings.delayMs < 0
                    ? 'Subtitles are advanced and will display sooner.'
                    : 'Subtitles are perfectly synchronized with the video audio timecode.'}
                </p>
              </div>

              {/* Offset Step Buttons */}
              <div className="space-y-2">
                <span className="text-xs font-medium text-slate-300">Quick Sync Adjustments</span>
                <div className="grid grid-cols-5 gap-2">
                  <button
                    onClick={() => adjustDelay(-500)}
                    className="py-2.5 px-2 bg-slate-800/60 hover:bg-slate-800 text-slate-200 text-xs font-mono font-medium rounded-lg transition-colors border border-slate-700/60"
                  >
                    -500ms
                  </button>
                  <button
                    onClick={() => adjustDelay(-100)}
                    className="py-2.5 px-2 bg-slate-800/60 hover:bg-slate-800 text-slate-200 text-xs font-mono font-medium rounded-lg transition-colors border border-slate-700/60"
                  >
                    -100ms
                  </button>
                  <button
                    onClick={() => onUpdateSettings({ delayMs: 0 })}
                    className="py-2.5 px-2 bg-orange-500/20 hover:bg-orange-500/30 text-orange-400 text-xs font-mono font-medium rounded-lg transition-colors border border-orange-500/40"
                  >
                    Reset (0)
                  </button>
                  <button
                    onClick={() => adjustDelay(100)}
                    className="py-2.5 px-2 bg-slate-800/60 hover:bg-slate-800 text-slate-200 text-xs font-mono font-medium rounded-lg transition-colors border border-slate-700/60"
                  >
                    +100ms
                  </button>
                  <button
                    onClick={() => adjustDelay(500)}
                    className="py-2.5 px-2 bg-slate-800/60 hover:bg-slate-800 text-slate-200 text-xs font-mono font-medium rounded-lg transition-colors border border-slate-700/60"
                  >
                    +500ms
                  </button>
                </div>
              </div>

              {/* Fine tuning slider */}
              <div className="space-y-1.5 p-3.5 bg-slate-900/30 rounded-xl border border-slate-800/60">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span>Fine Slider: -3000ms to +3000ms</span>
                  <span className="font-mono text-orange-400">{settings.delayMs} ms</span>
                </div>
                <input
                  type="range"
                  min="-3000"
                  max="3000"
                  step="50"
                  value={settings.delayMs}
                  onChange={(e) => onUpdateSettings({ delayMs: parseInt(e.target.value, 10) })}
                  className="w-full cursor-pointer accent-orange-500"
                />
              </div>
            </div>
          )}

          {/* STYLE TAB */}
          {activeTab === 'style' && (
            <div className="space-y-5">
              {/* Font Size */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Type className="w-3.5 h-3.5 text-orange-400" />
                    Font Size
                  </span>
                  <span className="font-mono text-orange-400">{settings.fontSize} px</span>
                </div>
                <input
                  type="range"
                  min="16"
                  max="38"
                  step="2"
                  value={settings.fontSize}
                  onChange={(e) => onUpdateSettings({ fontSize: parseInt(e.target.value, 10) })}
                  className="w-full cursor-pointer accent-orange-500"
                />
              </div>

              {/* Font Family */}
              <div className="space-y-1.5">
                <span className="text-xs text-slate-300">Font Family</span>
                <div className="grid grid-cols-4 gap-2">
                  {(['sans', 'serif', 'mono', 'rounded'] as const).map((fam) => (
                    <button
                      key={fam}
                      onClick={() => onUpdateSettings({ fontFamily: fam })}
                      className={`py-2 text-xs rounded-lg font-medium capitalize transition-colors border ${
                        settings.fontFamily === fam
                          ? 'bg-orange-500 text-white border-orange-500'
                          : 'bg-slate-800/60 text-slate-300 border-slate-700/60 hover:text-white'
                      }`}
                    >
                      {fam}
                    </button>
                  ))}
                </div>
              </div>

              {/* Text Color */}
              <div className="space-y-1.5">
                <span className="text-xs text-slate-300">Text Color</span>
                <div className="flex items-center gap-3">
                  {[
                    { color: '#ffffff', label: 'White' },
                    { color: '#facc15', label: 'Yellow' },
                    { color: '#38bdf8', label: 'Cyan' },
                    { color: '#4ade80', label: 'Mint' },
                    { color: '#f472b6', label: 'Pink' },
                  ].map((c) => (
                    <button
                      key={c.color}
                      onClick={() => onUpdateSettings({ textColor: c.color })}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all ${
                        settings.textColor === c.color
                          ? 'border-orange-500 bg-slate-800'
                          : 'border-slate-700 bg-slate-900/40 text-slate-400'
                      }`}
                    >
                      <span className="w-3.5 h-3.5 rounded-full border border-black/40" style={{ backgroundColor: c.color }} />
                      <span style={{ color: c.color }}>{c.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Background Box */}
              <div className="space-y-1.5">
                <span className="text-xs text-slate-300">Background Box</span>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'none', label: 'None (Transparent)' },
                    { id: 'subtle', label: 'Subtle (Semi-Dark)' },
                    { id: 'solid', label: 'Solid (Black)' },
                  ].map((b) => (
                    <button
                      key={b.id}
                      onClick={() => onUpdateSettings({ backgroundColor: b.id as 'none' | 'subtle' | 'solid' })}
                      className={`py-2 text-xs rounded-lg font-medium transition-colors border ${
                        settings.backgroundColor === b.id
                          ? 'bg-orange-500 text-white border-orange-500'
                          : 'bg-slate-800/60 text-slate-300 border-slate-700/60 hover:text-white'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Vertical Position */}
              <div className="space-y-1.5">
                <span className="text-xs text-slate-300">Vertical Screen Position</span>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'bottom', label: 'Bottom (Default)' },
                    { id: 'mid-bottom', label: 'Higher Bottom' },
                    { id: 'top', label: 'Top' },
                  ].map((p) => (
                    <button
                      key={p.id}
                      onClick={() => onUpdateSettings({ verticalPosition: p.id as 'bottom' | 'mid-bottom' | 'top' })}
                      className={`py-2 text-xs rounded-lg font-medium transition-colors border ${
                        settings.verticalPosition === p.id
                          ? 'bg-orange-500 text-white border-orange-500'
                          : 'bg-slate-800/60 text-slate-300 border-slate-700/60 hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* High Contrast Outline */}
              <div className="flex items-center justify-between p-3.5 bg-slate-900/40 rounded-xl border border-slate-800/60">
                <div>
                  <div className="text-xs font-semibold text-slate-200">High Contrast Outline & Drop Shadow</div>
                  <div className="text-xs text-slate-400">Guarantees legibility on bright backgrounds</div>
                </div>
                <button
                  onClick={() => onUpdateSettings({ hasOutline: !settings.hasOutline })}
                  className={`w-10 h-6 rounded-full transition-colors relative p-0.5 ${
                    settings.hasOutline ? 'bg-orange-500' : 'bg-slate-700'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      settings.hasOutline ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          )}

          {/* TRANSCRIPT TAB */}
          {activeTab === 'transcript' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search spoken dialogue in subtitles..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 bg-slate-900/60 border border-slate-800 rounded-lg text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-orange-500/70"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleExport('srt')}
                    className="flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800/60 hover:bg-slate-800 rounded-lg border border-slate-700/60 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-orange-400" />
                    .SRT
                  </button>
                  <button
                    onClick={() => handleExport('vtt')}
                    className="flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800/60 hover:bg-slate-800 rounded-lg border border-slate-700/60 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-orange-400" />
                    .VTT
                  </button>
                </div>
              </div>

              {/* Cue list */}
              <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                {filteredCues.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    No matching subtitle lines found.
                  </div>
                ) : (
                  filteredCues.map((cue) => {
                    const isCurrent = currentTime >= cue.start && currentTime <= cue.end;
                    return (
                      <div
                        key={cue.id}
                        onClick={() => {
                          onSeek(cue.start);
                          onClose();
                        }}
                        className={`p-2.5 rounded-lg border text-left cursor-pointer transition-all flex items-start justify-between gap-3 ${
                          isCurrent
                            ? 'bg-orange-500/15 border-orange-500/50 text-white'
                            : 'bg-slate-900/30 border-slate-800/60 hover:border-slate-700 hover:bg-slate-800/40 text-slate-300'
                        }`}
                      >
                        <p className="text-xs leading-relaxed flex-1">{plainCueText(cue.text)}</p>
                        <span className="text-xs font-mono text-orange-400/90 whitespace-nowrap tabular-nums">
                          {formatTimestamp(cue.start)}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3.5 border-t border-slate-800/80 bg-[#121726]/60">
          <span className="text-xs text-slate-400">
            {currentTrack?.cues.length || 0} subtitle cues loaded in active track
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-white bg-orange-600 hover:bg-orange-500 rounded-lg transition-colors shadow-xs"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
