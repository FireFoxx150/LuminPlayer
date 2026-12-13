import React, { useMemo } from 'react';
import { SubtitleCue, SubtitleSettings } from '../types/media';

interface SubtitleOverlayProps {
  cues: SubtitleCue[];
  currentTime: number;
  settings: SubtitleSettings;
}

export const SubtitleOverlay: React.FC<SubtitleOverlayProps> = ({
  cues,
  currentTime,
  settings,
}) => {
  if (!settings.enabled || cues.length === 0) return null;

  // Apply sync delay offset
  const effectiveTime = currentTime - (settings.delayMs / 1000);

  // Find currently active cues
  const activeCues = useMemo(() => {
    return cues.filter((cue) => effectiveTime >= cue.start && effectiveTime <= cue.end);
  }, [cues, effectiveTime]);

  if (activeCues.length === 0) return null;

  // Positioning classes
  const positionClass =
    settings.verticalPosition === 'top'
      ? 'top-8 md:top-12'
      : settings.verticalPosition === 'mid-bottom'
      ? 'bottom-20 md:bottom-28'
      : 'bottom-12 md:bottom-16';

  // Font family styles
  const fontFamilyStyle =
    settings.fontFamily === 'serif'
      ? 'Georgia, Cambria, "Times New Roman", serif'
      : settings.fontFamily === 'mono'
      ? '"JetBrains Mono", monospace'
      : settings.fontFamily === 'rounded'
      ? '"Outfit", "Plus Jakarta Sans", sans-serif'
      : '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';

  // Background box style
  const bgStyle =
    settings.backgroundColor === 'solid'
      ? 'bg-black/95 px-4 py-1.5 rounded'
      : settings.backgroundColor === 'subtle'
      ? 'bg-black/65 px-3 py-1 rounded backdrop-blur-xs'
      : 'bg-transparent px-2 py-0.5';

  return (
    <div
      className={`absolute inset-x-0 ${positionClass} flex flex-col items-center justify-center pointer-events-none z-20 px-4 transition-all duration-150`}
    >
      <div className="flex flex-col items-center gap-1 max-w-4xl text-center">
        {activeCues.map((cue) => (
          <div
            key={cue.id}
            className={`${bgStyle} transition-all duration-100 ease-out`}
            style={{
              fontSize: `${settings.fontSize}px`,
              fontFamily: fontFamilyStyle,
              color: settings.textColor,
              lineHeight: 1.35,
              fontWeight: 600,
            }}
          >
            <span
              className={settings.hasOutline ? 'text-shadow-subtitles' : ''}
              dangerouslySetInnerHTML={{ __html: formatCueHtml(cue.text) }}
            />
          </div>
        ))}
      </div>
    </div>
  );
};

// Safe formatter for basic <i> and <b> tags in subtitles
function formatCueHtml(text: string): string {
  // Convert newlines to breaks
  let formatted = text.replace(/\n/g, '<br />');
  // Allow safe basic tags
  formatted = formatted
    .replace(/\[([^\]]+)\]/g, '<span class="opacity-80 italic">[$1]</span>')
    .replace(/“([^”]+)”/g, '“<span class="font-bold">$1</span>”')
    .replace(/★([^★]+)★/g, '<span class="text-amber-400">★$1★</span>')
    .replace(/【([^】]+)】/g, '<span class="text-sky-400 font-bold">【$1】</span>');
  return formatted;
}
