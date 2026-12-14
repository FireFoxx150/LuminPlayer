import { SubtitleCue } from '../types/media';

/**
 * Converts timestamp strings into seconds.
 * Supports:
 * - "00:01:23,456" / "00:01:23.456" (SRT/VTT)
 * - "01:23.456" (VTT short)
 * - "0:01:23.45" (ASS/SSA)
 */
export function parseTimestamp(timeStr: string): number {
  const clean = timeStr.trim().replace(',', '.');
  const parts = clean.split(':');

  if (parts.length === 3) {
    const hours = parseFloat(parts[0]);
    const minutes = parseFloat(parts[1]);
    const seconds = parseFloat(parts[2]);
    return hours * 3600 + minutes * 60 + seconds;
  } else if (parts.length === 2) {
    const minutes = parseFloat(parts[0]);
    const seconds = parseFloat(parts[1]);
    return minutes * 60 + seconds;
  } else if (parts.length === 1) {
    return parseFloat(parts[0]) || 0;
  }
  return 0;
}

export function formatTimestamp(seconds: number, format: 'srt' | 'vtt' | 'display' = 'display'): string {
  if (isNaN(seconds) || seconds < 0) seconds = 0;
  // Round to whole milliseconds first; truncating (seconds % 1) * 1000 drops
  // a millisecond when the float is slightly below the value (1.001 -> .000).
  const totalMs = Math.round(seconds * 1000);
  const hrs = Math.floor(totalMs / 3_600_000);
  const mins = Math.floor((totalMs % 3_600_000) / 60_000);
  const secs = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;

  if (format === 'display') {
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  const separator = format === 'srt' ? ',' : '.';
  return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}${separator}${ms.toString().padStart(3, '0')}`;
}

/**
 * Parses SRT content into SubtitleCue[]
 */
export function parseSRT(content: string): SubtitleCue[] {
  const cues: SubtitleCue[] = [];
  const normalized = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const blocks = normalized.split(/\n\s*\n/);

  let idCounter = 1;
  for (const block of blocks) {
    const lines = block.trim().split('\n');
    if (lines.length < 2) continue;

    // Line 0 is usually the index number, but sometimes index is missing
    let timeLineIndex = 0;
    if (lines[0].includes('-->')) {
      timeLineIndex = 0;
    } else if (lines[1] && lines[1].includes('-->')) {
      timeLineIndex = 1;
    } else {
      continue;
    }

    const timeLine = lines[timeLineIndex];
    const match = timeLine.match(/([\d:,.]+)\s*-->\s*([\d:,.]+)/);
    if (!match) continue;

    const start = parseTimestamp(match[1]);
    const end = parseTimestamp(match[2]);
    const textLines = lines.slice(timeLineIndex + 1).join('\n').trim();

    if (textLines && !isNaN(start) && !isNaN(end) && end > start) {
      cues.push({
        id: `srt-${idCounter++}`,
        start,
        end,
        text: cleanSubtitleText(textLines),
        rawText: textLines,
      });
    }
  }

  return cues;
}

/**
 * Parses WebVTT content into SubtitleCue[]
 */
export function parseVTT(content: string): SubtitleCue[] {
  const cues: SubtitleCue[] = [];
  const normalized = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const blocks = normalized.split(/\n\s*\n/);

  let idCounter = 1;
  for (const block of blocks) {
    const lines = block.trim().split('\n');
    if (lines.length === 0) continue;

    // Skip WEBVTT header and NOTE lines
    if (lines[0].startsWith('WEBVTT') || lines[0].startsWith('NOTE') || lines[0].startsWith('STYLE')) {
      continue;
    }

    let timeLineIndex = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes('-->')) {
        timeLineIndex = i;
        break;
      }
    }

    if (timeLineIndex === -1) continue;

    const timeLine = lines[timeLineIndex];
    const match = timeLine.match(/([\d:,.]+)\s*-->\s*([\d:,.]+)/);
    if (!match) continue;

    const start = parseTimestamp(match[1]);
    const end = parseTimestamp(match[2]);
    const textLines = lines.slice(timeLineIndex + 1).join('\n').trim();

    if (textLines && !isNaN(start) && !isNaN(end) && end > start) {
      cues.push({
        id: `vtt-${idCounter++}`,
        start,
        end,
        text: cleanSubtitleText(textLines),
        rawText: textLines,
      });
    }
  }

  return cues;
}

/**
 * Parses ASS/SSA (SubStation Alpha) content
 */
export function parseASS(content: string): SubtitleCue[] {
  const cues: SubtitleCue[] = [];
  const lines = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  
  let inEvents = false;
  let formatKeys: string[] = [];
  let idCounter = 1;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('[Events]')) {
      inEvents = true;
      continue;
    }
    if (inEvents && trimmed.startsWith('[')) {
      inEvents = false; // Next section
      continue;
    }

    if (inEvents && trimmed.startsWith('Format:')) {
      formatKeys = trimmed.replace('Format:', '').split(',').map((k) => k.trim().toLowerCase());
      continue;
    }

    if (inEvents && (trimmed.startsWith('Dialogue:') || trimmed.startsWith('Comment:'))) {
      if (trimmed.startsWith('Comment:')) continue; // skip comments

      const colonIndex = trimmed.indexOf(':');
      const rest = trimmed.slice(colonIndex + 1).trim();
      
      // The Text field is the last one and can contain commas, so split by format keys count - 1
      const numFields = formatKeys.length > 0 ? formatKeys.length : 10;
      const values: string[] = [];
      let temp = rest;

      for (let i = 0; i < numFields - 1; i++) {
        const commaIdx = temp.indexOf(',');
        if (commaIdx === -1) break;
        values.push(temp.slice(0, commaIdx).trim());
        temp = temp.slice(commaIdx + 1);
      }
      values.push(temp.trim()); // remaining is the text

      let startStr = '';
      let endStr = '';
      let textStr = '';

      if (formatKeys.length > 0) {
        const startIdx = formatKeys.indexOf('start');
        const endIdx = formatKeys.indexOf('end');
        const textIdx = formatKeys.indexOf('text');

        startStr = values[startIdx] || '';
        endStr = values[endIdx] || '';
        textStr = values[textIdx] || values[values.length - 1] || '';
      } else {
        // Default SSA layout: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
        startStr = values[1] || '';
        endStr = values[2] || '';
        textStr = values[9] || values[values.length - 1] || '';
      }

      const start = parseTimestamp(startStr);
      const end = parseTimestamp(endStr);

      // Clean ASS formatting: {\b1}, {\c&H...&}, \N, etc.
      let cleaned = textStr
        .replace(/\{[^}]+\}/g, '') // remove override tags
        .replace(/\\N/g, '\n')
        .replace(/\\n/g, '\n')
        .replace(/\\h/g, ' ')
        .trim();

      if (cleaned && !isNaN(start) && !isNaN(end) && end > start) {
        cues.push({
          id: `ass-${idCounter++}`,
          start,
          end,
          text: cleanSubtitleText(cleaned),
          rawText: textStr,
        });
      }
    }
  }

  return cues;
}

/**
 * Parses LRC (Lyric files with [mm:ss.xx])
 */
export function parseLRC(content: string): SubtitleCue[] {
  const cues: SubtitleCue[] = [];
  const lines = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const timeRegex = /\[(\d{1,2}):(\d{2})(?:\.(\d{2,3}))?\]/g;

  const rawEntries: { time: number; text: string }[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    let match;
    const timestamps: number[] = [];
    while ((match = timeRegex.exec(trimmed)) !== null) {
      const mins = parseInt(match[1], 10);
      const secs = parseInt(match[2], 10);
      const ms = match[3] ? parseInt(match[3].padEnd(3, '0').slice(0, 3), 10) : 0;
      timestamps.push(mins * 60 + secs + ms / 1000);
    }

    const cleanText = trimmed.replace(timeRegex, '').trim();
    if (cleanText) {
      for (const time of timestamps) {
        rawEntries.push({ time, text: cleanText });
      }
    }
  }

  // Sort by time
  rawEntries.sort((a, b) => a.time - b.time);

  for (let i = 0; i < rawEntries.length; i++) {
    const current = rawEntries[i];
    const nextTime = rawEntries[i + 1] ? rawEntries[i + 1].time : current.time + 4;
    cues.push({
      id: `lrc-${i + 1}`,
      start: current.time,
      end: Math.min(nextTime, current.time + 6),
      text: cleanSubtitleText(current.text),
    });
  }

  return cues;
}

/**
 * Automatically detects subtitle format and parses string content
 */
export function parseSubtitleFile(content: string, fileName?: string): SubtitleCue[] {
  const lowerName = (fileName || '').toLowerCase();

  if (lowerName.endsWith('.ass') || lowerName.endsWith('.ssa') || content.includes('[Events]') || content.includes('Format: Layer')) {
    return parseASS(content);
  }
  if (lowerName.endsWith('.vtt') || content.startsWith('WEBVTT') || content.includes('WEBVTT\n')) {
    return parseVTT(content);
  }
  if (lowerName.endsWith('.lrc') || /^\[\d{2}:\d{2}/m.test(content)) {
    return parseLRC(content);
  }
  // Default to SRT
  return parseSRT(content);
}

/**
 * Cleans basic HTML tags while keeping formatted text readable
 */
function cleanSubtitleText(raw: string): string {
  // Strip tags until none are left, so nested fragments cannot rebuild a tag.
  let text = raw;
  let previous: string;
  do {
    previous = text;
    text = text.replace(/<[^>]*>/g, '');
  } while (text !== previous);
  // Any '<' or '>' left is not a tag we removed. Escape it so it renders as text
  // and cannot become markup once the overlay adds its own tags.
  return text.replace(/</g, '&lt;').replace(/>/g, '&gt;').trim();
}

/**
 * Cue text as the user should read it: the escaped angle brackets turned back into < and >, and
 * blank lines removed (a blank line would end the cue in SRT and VTT).
 */
export function plainCueText(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n\s*\n/g, '\n');
}

/**
 * Exports cues to SRT string
 */
export function exportToSRT(cues: SubtitleCue[]): string {
  return cues
    .map((cue, index) => {
      const startStr = formatTimestamp(cue.start, 'srt');
      const endStr = formatTimestamp(cue.end, 'srt');
      return `${index + 1}\n${startStr} --> ${endStr}\n${plainCueText(cue.text)}\n`;
    })
    .join('\n');
}

/**
 * Exports cues to WebVTT string
 */
export function exportToVTT(cues: SubtitleCue[]): string {
  let output = 'WEBVTT\n\n';
  cues.forEach((cue, index) => {
    const startStr = formatTimestamp(cue.start, 'vtt');
    const endStr = formatTimestamp(cue.end, 'vtt');
    output += `${index + 1}\n${startStr} --> ${endStr}\n${plainCueText(cue.text)}\n\n`;
  });
  return output;
}
