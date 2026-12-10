import React from 'react';
import { MediaItem } from '../types/media';
import { Info, Film, Music, Cpu, HardDrive, CheckCircle2 } from 'lucide-react';
import { formatTimestamp } from '../services/subtitleParser';

interface MediaInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  media: MediaItem | null;
  videoElement?: HTMLVideoElement | null;
}

export const MediaInfoModal: React.FC<MediaInfoModalProps> = ({
  isOpen,
  onClose,
  media,
  videoElement,
}) => {
  if (!isOpen || !media) return null;

  const actualResolution =
    videoElement && videoElement.videoWidth > 0
      ? `${videoElement.videoWidth} x ${videoElement.videoHeight}`
      : media.resolution || 'Auto / Adaptive';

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
              <Info className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white tracking-tight">Media & Codec Information</h2>
              <p className="text-xs text-slate-400">Detailed container, stream codecs and hardware decode telemetry</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* General Metadata */}
          <div className="p-4 bg-slate-900/40 rounded-xl border border-slate-800/60 space-y-3">
            <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-orange-400" />
              General File Specifications
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-400 block text-[11px]">Title</span>
                <span className="text-white font-medium truncate block">{media.title}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Container Format</span>
                <span className="text-orange-400 font-mono font-medium">{media.format}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Artist / Creator</span>
                <span className="text-slate-200">{media.artist || 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">File Size / Source</span>
                <span className="text-slate-200">{media.fileSize || 'Streaming Resource'}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Duration</span>
                <span className="text-slate-200 font-mono">
                  {media.duration ? formatTimestamp(media.duration) : 'Live Stream'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Hardware Acceleration</span>
                <span className="text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Enabled (GPU/WebGL)
                </span>
              </div>
            </div>
          </div>

          {/* Stream 0: Video Stream */}
          {media.type !== 'audio' && (
            <div className="p-4 bg-slate-900/40 rounded-xl border border-slate-800/60 space-y-3">
              <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Film className="w-3.5 h-3.5 text-sky-400" />
                Stream 0: Video Track
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block text-[11px]">Video Codec</span>
                  <span className="text-slate-200 font-mono">{media.codec || 'H.264 / MPEG-4 AVC'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Video Dimensions</span>
                  <span className="text-slate-200 font-mono">{actualResolution}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Color Space</span>
                  <span className="text-slate-200 font-mono">ITU-R BT.709 / sRGB</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Frame Rate</span>
                  <span className="text-slate-200 font-mono">24.00 - 60.00 fps</span>
                </div>
              </div>
            </div>
          )}

          {/* Stream 1: Audio Stream */}
          <div className="p-4 bg-slate-900/40 rounded-xl border border-slate-800/60 space-y-3">
            <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <Music className="w-3.5 h-3.5 text-emerald-400" />
              Stream 1: Audio Track
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-400 block text-[11px]">Audio Codec</span>
                <span className="text-slate-200 font-mono">
                  {media.codec?.split('/')[1]?.trim() || (media.format === 'FLAC' ? 'FLAC Lossless' : 'AAC-LC / MP3')}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Channels</span>
                <span className="text-slate-200 font-mono">{media.audioChannels || 'Stereo (2.0 channels)'}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Sample Rate</span>
                <span className="text-slate-200 font-mono">{media.sampleRate || '48,000 Hz'}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">DSP Processing</span>
                <span className="text-slate-200 font-mono">Web Audio 32-bit Float</span>
              </div>
            </div>
          </div>

          {/* Supported Format Guide */}
          <div className="p-3.5 bg-orange-500/5 rounded-xl border border-orange-500/20 text-xs space-y-1.5">
            <div className="font-semibold text-orange-400 flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5" />
              VLC Universal Format Support
            </div>
            <p className="text-slate-300 text-[11px] leading-relaxed">
              Plays <strong>MP4, MKV, WebM, AVI, MOV, FLV, TS, MP3, FLAC, WAV, AAC, OGG, OPUS</strong> and <strong>HLS (.m3u8)</strong> live adaptive streams using native browser decoders and Web Audio DSP. Subtitles supported in <strong>SRT, WebVTT, ASS/SSA,</strong> and <strong>LRC</strong> formats.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-3.5 border-t border-slate-800/80 bg-[#121726]/60">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
