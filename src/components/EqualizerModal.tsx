import React, { useState } from 'react';
import { ISO_FREQUENCIES, EQUALIZER_PRESETS, audioEngine } from '../services/audioEngine';
import { AudioSettings } from '../types/media';
import { AudioVisualizer } from './AudioVisualizer';
import { Sliders, Volume2, RotateCcw, Zap, Music2, Eye } from 'lucide-react';

interface EqualizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  audioSettings: AudioSettings;
  onUpdateAudioSettings: (settings: Partial<AudioSettings>) => void;
  isPlaying: boolean;
}

export const EqualizerModal: React.FC<EqualizerModalProps> = ({
  isOpen,
  onClose,
  audioSettings,
  onUpdateAudioSettings,
  isPlaying,
}) => {
  const [currentGains, setCurrentGains] = useState<number[]>(() => audioEngine.getCurrentGains());
  const [selectedPreset, setSelectedPreset] = useState<string>('flat');

  if (!isOpen) return null;

  const handleGainChange = (index: number, value: number) => {
    const newGains = [...currentGains];
    newGains[index] = value;
    setCurrentGains(newGains);
    audioEngine.setBandGain(index, value);
    setSelectedPreset('custom');
  };

  const handlePresetSelect = (presetKey: string) => {
    const preset = EQUALIZER_PRESETS[presetKey];
    if (preset) {
      setSelectedPreset(presetKey);
      setCurrentGains([...preset.gains]);
      audioEngine.applyPreset(preset.gains, preset.preamp);
      onUpdateAudioSettings({ preamp: preset.preamp });
    }
  };

  const handlePreampChange = (val: number) => {
    audioEngine.setPreamp(val);
    onUpdateAudioSettings({ preamp: val });
  };

  const handleReset = () => {
    handlePresetSelect('flat');
  };

  const handleToggleEq = () => {
    const nextState = !audioSettings.isEqEnabled;
    audioEngine.setEqEnabled(nextState);
    onUpdateAudioSettings({ isEqEnabled: nextState });
  };

  const handleToggleBassBoost = () => {
    const nextState = !audioSettings.bassBoost;
    audioEngine.setBassBoost(nextState);
    onUpdateAudioSettings({ bassBoost: nextState });
  };

  const handlePanChange = (pan: number) => {
    audioEngine.setStereoPan(pan);
    onUpdateAudioSettings({ spatialStereo: pan });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-3xl bg-[#0e121d] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80 bg-[#121726]/60">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-400">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white tracking-tight">Audio Equalizer & DSP Effects</h2>
              <p className="text-xs text-slate-400">10-band ISO graphic equalizer with VLC overdrive volume boost</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleToggleEq}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors border ${
                audioSettings.isEqEnabled
                  ? 'bg-orange-500/20 text-orange-400 border-orange-500/40'
                  : 'bg-slate-800/60 text-slate-400 border-slate-700/60 hover:text-slate-200'
              }`}
            >
              {audioSettings.isEqEnabled ? 'EQ: Active' : 'EQ: Bypassed'}
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Live Mini Visualizer Ribbon */}
        <div className="h-14 bg-black/40 border-b border-slate-800/60 relative overflow-hidden">
          <AudioVisualizer
            mode={audioSettings.visualizerMode === 'off' ? 'bars' : audioSettings.visualizerMode}
            theme={audioSettings.visualizerTheme}
            isPlaying={isPlaying}
            className="opacity-70"
          />
          <div className="absolute top-2 right-4 text-[10px] uppercase font-mono text-slate-400/80 tracking-wider">
            Realtime 60fps Audio Analysis
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Presets and Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-900/40 rounded-xl border border-slate-800/60">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-medium text-slate-300">Preset:</span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {Object.keys(EQUALIZER_PRESETS).map((key) => {
                  const preset = EQUALIZER_PRESETS[key];
                  const isActive = selectedPreset === key;
                  return (
                    <button
                      key={key}
                      onClick={() => handlePresetSelect(key)}
                      className={`px-2.5 py-1 text-xs rounded-md font-medium transition-all ${
                        isActive
                          ? 'bg-orange-500 text-white shadow-xs'
                          : 'bg-slate-800/50 text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      {preset.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              onClick={handleReset}
              className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-400 hover:text-slate-200 bg-slate-800/40 rounded-md transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Flat
            </button>
          </div>

          {/* Equalizer Sliders Stage (Preamp + 10 Bands) */}
          <div className={`p-4 bg-slate-900/30 rounded-xl border border-slate-800/60 transition-opacity ${audioSettings.isEqEnabled ? 'opacity-100' : 'opacity-40'}`}>
            <div className="flex items-end justify-between gap-2 h-56 pt-2 pb-1">
              {/* Pre-amp Overdrive Slider */}
              <div className="flex flex-col items-center h-full justify-between pr-3 border-r border-slate-800">
                <span className="text-[11px] font-mono text-orange-400 font-semibold">
                  {Math.round(audioSettings.preamp * 100)}%
                </span>
                <div className="relative flex-1 flex items-center justify-center my-2">
                  <input
                    type="range"
                    min="0.5"
                    max="2.0"
                    step="0.05"
                    value={audioSettings.preamp}
                    onChange={(e) => handlePreampChange(parseFloat(e.target.value))}
                    disabled={!audioSettings.isEqEnabled}
                    className="w-32 -rotate-90 origin-center cursor-pointer accent-orange-500"
                  />
                </div>
                <div className="flex flex-col items-center">
                  <span className="text-[10px] font-bold text-orange-400 tracking-tight">PREAMP</span>
                  <span className="text-[9px] text-slate-400 font-mono">Overdrive</span>
                </div>
              </div>

              {/* 10 ISO Frequency Bands */}
              {ISO_FREQUENCIES.map((freq, index) => {
                const gain = currentGains[index] ?? 0;
                const formattedGain = gain > 0 ? `+${gain.toFixed(1)}` : gain.toFixed(1);
                const freqLabel = freq >= 1000 ? `${freq / 1000}k` : `${freq}`;

                return (
                  <div key={freq} className="flex-1 flex flex-col items-center h-full justify-between">
                    <span className="text-[10px] font-mono tabular-nums text-slate-300">
                      {formattedGain}
                    </span>
                    <div className="relative flex-1 flex items-center justify-center my-2">
                      <input
                        type="range"
                        min="-12"
                        max="12"
                        step="0.5"
                        value={gain}
                        onChange={(e) => handleGainChange(index, parseFloat(e.target.value))}
                        disabled={!audioSettings.isEqEnabled}
                        className="w-32 -rotate-90 origin-center cursor-pointer accent-orange-500"
                      />
                    </div>
                    <div className="flex flex-col items-center">
                      <span className="text-[10px] font-semibold text-slate-300">{freqLabel}</span>
                      <span className="text-[8px] text-slate-400 font-mono">Hz</span>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400 px-1 border-t border-slate-800/40 pt-2">
              <span>-12 dB (Attenuate)</span>
              <span>0 dB (Nominal)</span>
              <span>+12 dB (Boost)</span>
            </div>
          </div>

          {/* Additional DSP Enhancements (Bass Boost, Spatial Stereo, Visualizer Config) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Bass Booster */}
            <div className="p-3.5 bg-slate-900/40 rounded-xl border border-slate-800/60 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${audioSettings.bassBoost ? 'bg-orange-500/20 text-orange-400' : 'bg-slate-800 text-slate-400'}`}>
                  <Zap className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-200">Sub-Bass Booster</div>
                  <div className="text-[10px] text-slate-400">+6 dB deep 80Hz shelf</div>
                </div>
              </div>
              <button
                onClick={handleToggleBassBoost}
                className={`w-10 h-6 rounded-full transition-colors relative p-0.5 ${
                  audioSettings.bassBoost ? 'bg-orange-500' : 'bg-slate-700'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white transition-transform ${
                    audioSettings.bassBoost ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Stereo Panning / Balance */}
            <div className="p-3.5 bg-slate-900/40 rounded-xl border border-slate-800/60 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-slate-400" />
                  <span className="text-xs font-semibold text-slate-200">Stereo Balance</span>
                </div>
                <span className="text-[10px] font-mono text-slate-400">
                  {audioSettings.spatialStereo === 0
                    ? 'Center'
                    : audioSettings.spatialStereo < 0
                    ? `${Math.round(Math.abs(audioSettings.spatialStereo) * 100)}% Left`
                    : `${Math.round(audioSettings.spatialStereo * 100)}% Right`}
                </span>
              </div>
              <input
                type="range"
                min="-1"
                max="1"
                step="0.05"
                value={audioSettings.spatialStereo}
                onChange={(e) => handlePanChange(parseFloat(e.target.value))}
                className="w-full cursor-pointer accent-orange-500"
              />
              <div className="flex justify-between text-[9px] text-slate-400 mt-1">
                <span>L</span>
                <span>Center</span>
                <span>R</span>
              </div>
            </div>

            {/* Visualizer Mode & Theme */}
            <div className="p-3.5 bg-slate-900/40 rounded-xl border border-slate-800/60 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <Eye className="w-4 h-4 text-slate-400" />
                  <span className="text-xs font-semibold text-slate-200">Visualizer Mode</span>
                </div>
              </div>
              <div className="flex items-center gap-1">
                {(['bars', 'wave', 'circle', 'off'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => onUpdateAudioSettings({ visualizerMode: m })}
                    className={`flex-1 py-1 text-[11px] font-medium rounded capitalize transition-colors ${
                      audioSettings.visualizerMode === m
                        ? 'bg-orange-500 text-white'
                        : 'bg-slate-800/60 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3.5 border-t border-slate-800/80 bg-[#121726]/60">
          <span className="text-xs text-slate-400 flex items-center gap-1.5">
            <Music2 className="w-3.5 h-3.5 text-orange-400" />
            Web Audio Dynamics Compressor enabled for distortion-free overdrive
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-white bg-orange-600 hover:bg-orange-500 rounded-lg transition-colors shadow-xs"
          >
            Apply & Close
          </button>
        </div>
      </div>
    </div>
  );
};
