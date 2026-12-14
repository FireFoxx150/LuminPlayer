import { describe, expect, test } from 'bun:test';
import {
  exportToSRT,
  exportToVTT,
  formatTimestamp,
  parseASS,
  parseLRC,
  parseSRT,
  parseSubtitleFile,
  parseTimestamp,
  parseVTT,
} from './subtitleParser';

describe('parseTimestamp', () => {
  test('reads SRT comma milliseconds', () => {
    expect(parseTimestamp('00:01:23,456')).toBeCloseTo(83.456, 6);
  });

  test('reads VTT dot milliseconds', () => {
    expect(parseTimestamp('01:02:03.500')).toBeCloseTo(3723.5, 6);
  });

  test('reads short mm:ss.mmm form', () => {
    expect(parseTimestamp('01:23.456')).toBeCloseTo(83.456, 6);
  });

  test('reads ASS centisecond form', () => {
    expect(parseTimestamp('0:00:01.50')).toBeCloseTo(1.5, 6);
  });
});

describe('parseSRT', () => {
  test('parses numbered blocks with multi-line text', () => {
    const cues = parseSRT(
      '1\n00:00:01,000 --> 00:00:02,500\nHello\nthere\n\n2\n00:00:03,000 --> 00:00:04,000\nBye\n',
    );
    expect(cues.length).toBe(2);
    expect(cues[0]).toMatchObject({ start: 1, end: 2.5, text: 'Hello\nthere' });
    expect(cues[1]).toMatchObject({ start: 3, end: 4, text: 'Bye' });
  });

  test('accepts CRLF line endings and a missing index line', () => {
    const cues = parseSRT('00:00:01,000 --> 00:00:02,000\r\nNo index\r\n');
    expect(cues.length).toBe(1);
    expect(cues[0].text).toBe('No index');
  });

  test('strips simple HTML tags from text', () => {
    const cues = parseSRT('1\n00:00:01,000 --> 00:00:02,000\n<i>Italic</i> <font color="red">red</font>\n');
    expect(cues[0].text).toBe('Italic red');
  });

  test('drops cues whose end is not after start', () => {
    const cues = parseSRT('1\n00:00:02,000 --> 00:00:02,000\nZero length\n');
    expect(cues.length).toBe(0);
  });
});

describe('parseVTT', () => {
  test('skips the WEBVTT header and NOTE blocks', () => {
    const cues = parseVTT(
      'WEBVTT\n\nNOTE this is a comment\n\n00:01.000 --> 00:02.000\nFirst\n\n00:03.000 --> 00:04.000\nSecond\n',
    );
    expect(cues.map((c) => c.text)).toEqual(['First', 'Second']);
  });

  test('handles cue identifiers and timing settings', () => {
    const cues = parseVTT(
      'WEBVTT\n\nintro-cue\n00:00:01.000 --> 00:00:02.000 align:start position:10%\nWith settings\n',
    );
    expect(cues.length).toBe(1);
    expect(cues[0]).toMatchObject({ start: 1, end: 2, text: 'With settings' });
  });
});

describe('parseASS', () => {
  const ass = [
    '[Script Info]',
    'Title: test',
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    'Comment: 0,0:00:00.00,0:00:01.00,Default,,0,0,0,,Ignored comment',
    'Dialogue: 0,0:00:01.00,0:00:03.00,Default,,0,0,0,,Hello, world',
    'Dialogue: 0,0:00:04.00,0:00:05.00,Default,,0,0,0,,{\\b1}Bold{\\b0}\\NSecond line',
  ].join('\n');

  test('uses the Format line and keeps commas inside Text', () => {
    const cues = parseASS(ass);
    expect(cues.length).toBe(2);
    expect(cues[0]).toMatchObject({ start: 1, end: 3, text: 'Hello, world' });
  });

  test('removes override tags and converts \\N to newlines', () => {
    const cues = parseASS(ass);
    expect(cues[1].text).toBe('Bold\nSecond line');
  });

  test('escapes markup in Text so it cannot become an HTML tag', () => {
    const cues = parseASS(
      '[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n' +
        'Dialogue: 0,0:00:01.00,0:00:03.00,Default,,0,0,0,,<img src=x onerror=alert(1)>',
    );
    expect(cues[0].text).not.toContain('<');
    expect(cues[0].text).not.toContain('<img');
  });
});

describe('parseLRC', () => {
  test('expands lines with several timestamps and sorts them', () => {
    const cues = parseLRC('[00:10.00][00:05.50]Chorus\n[00:01.00]Intro\n');
    expect(cues.map((c) => [c.start, c.text])).toEqual([
      [1, 'Intro'],
      [5.5, 'Chorus'],
      [10, 'Chorus'],
    ]);
  });

  test('caps each cue at six seconds', () => {
    const cues = parseLRC('[00:01.00]Long gap\n[00:30.00]Next\n');
    expect(cues[0].end).toBe(7);
  });

  test('escapes markup in lyric text so it cannot become an HTML tag', () => {
    const cues = parseLRC('[00:01.00]<img src=x onerror=alert(1)>\n');
    expect(cues[0].text).not.toContain('<');
    expect(cues[0].text).not.toContain('<img');
  });
});

describe('parseSubtitleFile', () => {
  test('detects format from the file name', () => {
    expect(parseSubtitleFile('1\n00:00:01,000 --> 00:00:02,000\nA\n', 'movie.srt')[0].text).toBe('A');
    expect(parseSubtitleFile('WEBVTT\n\n00:01.000 --> 00:02.000\nB\n', 'movie.vtt')[0].text).toBe('B');
  });

  test('detects format from content when the name is unknown', () => {
    expect(parseSubtitleFile('WEBVTT\n\n00:01.000 --> 00:02.000\nC\n')[0].text).toBe('C');
    expect(parseSubtitleFile('[00:01.00]D\n')[0].text).toBe('D');
  });
});

describe('formatTimestamp', () => {
  test('formats SRT and VTT separators', () => {
    expect(formatTimestamp(3723.5, 'srt')).toBe('01:02:03,500');
    expect(formatTimestamp(3723.5, 'vtt')).toBe('01:02:03.500');
  });

  test('clamps negative and NaN input to zero', () => {
    expect(formatTimestamp(-5, 'srt')).toBe('00:00:00,000');
    expect(formatTimestamp(NaN, 'srt')).toBe('00:00:00,000');
  });

  test('keeps milliseconds exact for values that are not binary-representable', () => {
    expect(formatTimestamp(1.001, 'srt')).toBe('00:00:01,001');
    expect(formatTimestamp(2.003, 'vtt')).toBe('00:00:02.003');
  });
});

describe('export round trip', () => {
  const cues = [
    { id: 1, start: 1.25, end: 3.001, text: 'First line' },
    { id: 2, start: 4, end: 6.5, text: 'Second line\nwith two rows' },
  ];

  test('SRT export parses back to the same times and text', () => {
    const parsed = parseSRT(exportToSRT(cues));
    expect(parsed.map((c) => [c.start, c.end, c.text])).toEqual(
      cues.map((c) => [c.start, c.end, c.text]),
    );
  });

  test('VTT export parses back to the same times and text', () => {
    const parsed = parseVTT(exportToVTT(cues));
    expect(parsed.map((c) => [c.start, c.end, c.text])).toEqual(
      cues.map((c) => [c.start, c.end, c.text]),
    );
  });

  test('an unclosed tag-like fragment is escaped, not left as markup', () => {
    const srt = '1\n00:00:01,000 --> 00:00:02,000\n<img src=x onerror=alert(1)\n';
    const [cue] = parseSRT(srt);
    expect(cue.text).not.toContain('<');
  });

  test('ordinary formatting tags are still removed', () => {
    const srt = '1\n00:00:01,000 --> 00:00:02,000\n<i>Hello</i> <font color="red">there</font>\n';
    const [cue] = parseSRT(srt);
    expect(cue.text).toBe('Hello there');
  });
});

describe('exports show cue text as the user wrote it', () => {
  const cue = (text: string) => ({ id: 'c', start: 1, end: 2, text, rawText: text });

  test('exportToSRT turns escaped angle brackets back into < and >', () => {
    const out = exportToSRT([cue('a &lt;b&gt; c')]);
    expect(out).toContain('a <b> c');
    expect(out).not.toContain('&lt;');
  });

  test('exportToVTT turns escaped angle brackets back into < and >', () => {
    const out = exportToVTT([cue('1 &lt; 2')]);
    expect(out).toContain('1 < 2');
  });

  test('a blank line inside cue text does not split the cue', () => {
    const out = exportToSRT([cue('first\n\nsecond')]);
    expect(out).toContain('first\nsecond');
    expect(out).not.toContain('first\n\nsecond');
  });
});
