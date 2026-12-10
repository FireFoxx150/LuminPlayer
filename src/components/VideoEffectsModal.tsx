import React from 'react';
import { VideoEffects } from '../types/media';
import { Film, RotateCcw, RotateCw, FlipHorizontal, Sun, Contrast, Droplets, Sparkles } from 'lucide-react';

interface VideoEffectsModalProps {
  isOpen: boolean;
  onClose: () => void;
  effects: VideoEffects;
  onUpdateEffects: (effects: Partial<VideoEffects>) => void;
  onReset: () => void;
}

export const VideoEffectsModal: React.FC<VideoEffectsModalProps> = ({
  isOpen,
  onClose,
  effects,
  onUpdateEffects,
  onReset,
}) => {
  if (!isOpen) return null;

  const handleRotate = () => {
    const nextAngle = (effects.rotate + 90) % 360;
    onUpdateEffects({ rotate: nextAngle });
  };

  const handleFlip = () => {
    onUpdateEffects({ flipH: !effects.flipH });
  };

  const applyPreset = (preset: 'normal' | 'vivid' | 'noir' | 'vintage' | 'cyber') => {
    if (preset === 'normal') {
      onReset();
    } else if (preset === 'vivid') {
      onUpdateEffects({ brightness: 105, contrast: 120, saturation: 140, hue: 0 });
    } else if (preset === 'noir') {
      onUpdateEffects({ grayscale: 100, contrast: 135, brightness: 95 });
    } else if (preset === 'vintage') {
      onUpdateEffects({ sepia: 40, contrast: 110, saturation: 90, brightness: 105 });
    } else if (preset === 'cyber') {
      onUpdateEffects({ contrast: 130, saturation: 160, hue: 190 });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-xl bg-[#0e121d] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80 bg-[#121726]/60">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-400">
              <Film className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white tracking-tight">Video Effects & Geometry</h2>
              <p className="text-xs text-slate-400">VLC real-time CSS hardware filters, rotation & aspect ratios</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onReset}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-800/60 rounded-lg hover:bg-slate-800 transition-colors border border-slate-700/60"
            >
              <RotateCcw className="w-3.5 h-3.5 text-orange-400" />
              Reset
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Quick Color Presets */}
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Color Grading Presets</span>
            <div className="grid grid-cols-5 gap-2">
              {[
                { id: 'normal', label: 'Default' },
                { id: 'vivid', label: 'Vivid' },
                { id: 'noir', label: 'Noir B&W' },
                { id: 'vintage', label: 'Warm Sepia' },
                { id: 'cyber', label: 'Cyberpunk' },
              ].map((p) => (
                <button
                  key={p.id}
                  onClick={() => applyPreset(p.id as any)}
                  className="py-1.5 px-2 bg-slate-800/60 hover:bg-slate-800 text-slate-300 hover:text-white text-xs font-medium rounded-lg transition-colors border border-slate-700/60"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Color Adjustments */}
          <div className="p-4 bg-slate-900/30 rounded-xl border border-slate-800/60 space-y-4">
            <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-orange-400" />
              Luminance & Saturation
            </div>

            {/* Brightness */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Sun className="w-3.5 h-3.5 text-slate-400" />
                  Brightness
                </span>
                <span className="font-mono text-orange-400">{effects.brightness}%</span>
              </div>
              <input
                type="range"
                min="50"
                max="200"
                step="5"
                value={effects.brightness}
                onChange={(e) => onUpdateEffects({ brightness: parseInt(e.target.value, 10) })}
                className="w-full cursor-pointer accent-orange-500"
              />
            </div>

            {/* Contrast */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Contrast className="w-3.5 h-3.5 text-slate-400" />
                  Contrast
                </span>
                <span className="font-mono text-orange-400">{effects.contrast}%</span>
              </div>
              <input
                type="range"
                min="50"
                max="200"
                step="5"
                value={effects.contrast}
                onChange={(e) => onUpdateEffects({ contrast: parseInt(e.target.value, 10) })}
                className="w-full cursor-pointer accent-orange-500"
              />
            </div>

            {/* Saturation */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Droplets className="w-3.5 h-3.5 text-slate-400" />
                  Saturation
                </span>
                <span className="font-mono text-orange-400">{effects.saturation}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="250"
                step="5"
                value={effects.saturation}
                onChange={(e) => onUpdateEffects({ saturation: parseInt(e.target.value, 10) })}
                className="w-full cursor-pointer accent-orange-500"
              />
            </div>

            {/* Hue Rotate */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Hue Rotate</span>
                <span className="font-mono text-orange-400">{effects.hue}°</span>
              </div>
              <input
                type="range"
                min="0"
                max="360"
                step="10"
                value={effects.hue}
                onChange={(e) => onUpdateEffects({ hue: parseInt(e.target.value, 10) })}
                className="w-full cursor-pointer accent-orange-500"
              />
            </div>
          </div>

          {/* Aspect Ratio & Transform */}
          <div className="p-4 bg-slate-900/30 rounded-xl border border-slate-800/60 space-y-4">
            <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Aspect Ratio & Orientation
            </div>

            {/* Aspect Ratio Options */}
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5">
              {[
                { id: 'auto', label: 'Auto' },
                { id: '16:9', label: '16:9' },
                { id: '4:3', label: '4:3' },
                { id: '21:9', label: '21:9' },
                { id: '1.85:1', label: '1.85:1' },
                { id: '2.35:1', label: '2.35:1' },
                { id: '1:1', label: '1:1' },
                { id: 'fill', label: 'Fill' },
                { id: 'fit', label: 'Fit' },
              ].map((ar) => (
                <button
                  key={ar.id}
                  onClick={() => onUpdateEffects({ aspectRatio: ar.id as any })}
                  className={`py-1.5 text-xs font-medium rounded-lg transition-colors border ${
                    effects.aspectRatio === ar.id
                      ? 'bg-orange-500 text-white border-orange-500'
                      : 'bg-slate-800/60 text-slate-300 border-slate-700/60 hover:text-white'
                  }`}
                >
                  {ar.label}
                </button>
              ))}
            </div>

            {/* Rotate & Flip */}
            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={handleRotate}
                className="flex-1 py-2 px-3 bg-slate-800/60 hover:bg-slate-800 text-slate-200 text-xs font-medium rounded-lg transition-colors border border-slate-700/60 flex items-center justify-center gap-2"
              >
                <RotateCw className="w-3.5 h-3.5 text-orange-400" />
                Rotate 90° ({effects.rotate}°)
              </button>
              <button
                onClick={handleFlip}
                className={`flex-1 py-2 px-3 text-xs font-medium rounded-lg transition-colors border flex items-center justify-center gap-2 ${
                  effects.flipH
                    ? 'bg-orange-500/20 text-orange-400 border-orange-500/40'
                    : 'bg-slate-800/60 text-slate-200 border-slate-700/60 hover:bg-slate-800'
                }`}
              >
                <FlipHorizontal className="w-3.5 h-3.5" />
                Flip Horizontal {effects.flipH ? '(On)' : ''}
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3.5 border-t border-slate-800/80 bg-[#121726]/60">
          <span className="text-xs text-slate-400">
            GPU-accelerated CSS filters applied in real-time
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
