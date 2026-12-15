// Protocol between the Electron main process and the mpv helper process (native/mpv-helper).
// Commands go to the helper's stdin, one per line. The helper writes events to stderr as "EVT {json}".

const SPEED_MIN = 0.25;
const SPEED_MAX = 4;
const VOLUME_MAX = 200;
const EQ_GAIN_MAX = 12;
const PREAMP_MIN = 0.1;
const PREAMP_MAX = 2.5;
const VISUALIZER_MODES = ['off', 'bars', 'wave', 'spectrum'];
const VISUALIZER_THEMES = ['amber', 'cyber', 'emerald', 'ice'];

function finiteIn(value, min, max) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function formatCommand(command) {
  if (!command || typeof command !== 'object') throw new Error('command must be an object');
  switch (command.type) {
    case 'load': {
      const path = command.path;
      if (typeof path !== 'string' || path.length === 0 || /[\r\n]/.test(path)) {
        throw new Error('load needs a single-line path');
      }
      return `load ${path}`;
    }
    case 'play':
      return 'play';
    case 'pause':
      return 'pause';
    case 'quit':
      return 'quit';
    case 'seek': {
      const seconds = command.seconds;
      if (!Number.isFinite(seconds) || seconds < 0) throw new Error('seek needs a non-negative number');
      return `seek ${seconds}`;
    }
    case 'rate': {
      const rate = command.rate;
      if (!Number.isFinite(rate) || rate < SPEED_MIN || rate > SPEED_MAX) throw new Error('rate out of range');
      return `rate ${rate}`;
    }
    case 'volume': {
      const volume = command.volume;
      if (!Number.isInteger(volume) || volume < 0 || volume > VOLUME_MAX) throw new Error('volume out of range');
      return `volume ${volume}`;
    }
    case 'mute':
      return `mute ${command.muted ? 1 : 0}`;
    case 'size': {
      if (!Number.isInteger(command.width) || !Number.isInteger(command.height)
        || command.width < 160 || command.width > 3840 || command.height < 90 || command.height > 2160) {
        throw new Error('size out of range');
      }
      return `size ${command.width} ${command.height}`;
    }
    case 'audio': {
      const { gains, preamp, bass, pan } = command;
      if (!Array.isArray(gains) || gains.length !== 10 || !gains.every((g) => finiteIn(g, -EQ_GAIN_MAX, EQ_GAIN_MAX))) {
        throw new Error('audio needs ten band gains from -12 to 12');
      }
      if (!finiteIn(preamp, PREAMP_MIN, PREAMP_MAX)) throw new Error('preamp out of range');
      if (typeof bass !== 'boolean') throw new Error('bass must be a boolean');
      if (!finiteIn(pan, -1, 1)) throw new Error('pan out of range');
      return `audio ${gains.join(' ')} ${preamp} ${bass ? 1 : 0} ${pan}`;
    }
    case 'visualizer': {
      if (!VISUALIZER_MODES.includes(command.mode)) throw new Error('unknown visualizer mode');
      if (!VISUALIZER_THEMES.includes(command.theme)) throw new Error('unknown visualizer theme');
      return `visualizer ${command.mode} ${command.theme}`;
    }
    case 'effects': {
      const e = command;
      if (!finiteIn(e.brightness, 0, 300) || !finiteIn(e.contrast, 0, 300) || !finiteIn(e.saturation, 0, 300)) {
        throw new Error('effects: brightness, contrast and saturation out of range');
      }
      if (!finiteIn(e.hue, 0, 360) || !finiteIn(e.invert, 0, 100) || !finiteIn(e.sepia, 0, 100)
        || !finiteIn(e.grayscale, 0, 100) || !finiteIn(e.blur, 0, 10)) {
        throw new Error('effects: hue, invert, sepia, grayscale or blur out of range');
      }
      if (typeof e.flip !== 'boolean') throw new Error('effects: flip must be a boolean');
      return `effects ${e.brightness} ${e.contrast} ${e.saturation} ${e.hue} ${e.invert} ${e.sepia} ${e.grayscale} ${e.blur} ${e.flip ? 1 : 0}`;
    }
    case 'aspect': {
      if (!finiteIn(command.ratio, 0, 100)) throw new Error('aspect ratio out of range');
      if (typeof command.fill !== 'boolean') throw new Error('aspect fill must be a boolean');
      return `aspect ${command.ratio} ${command.fill ? 1 : 0}`;
    }
    case 'track': {
      const { kind, id } = command;
      if (kind !== 'audio' && kind !== 'subtitle') throw new Error('track kind must be audio or subtitle');
      // Audio cannot be switched off here, so only subtitles accept 'no'.
      const valid = (Number.isInteger(id) && id > 0) || (kind === 'subtitle' && id === 'no');
      if (!valid) throw new Error('track id must be a track number, or no for subtitles');
      return `track ${kind === 'subtitle' ? 'sub' : 'audio'} ${id}`;
    }
    case 'step': {
      if (command.direction !== 'forward' && command.direction !== 'back') {
        throw new Error('step direction must be forward or back');
      }
      return `step ${command.direction}`;
    }
    case 'zoom': {
      if (!finiteIn(command.level, -1, 3)) throw new Error('zoom level out of range');
      if (!finiteIn(command.x, 0, 1) || !finiteIn(command.y, 0, 1)) throw new Error('zoom focus out of range');
      return `zoom ${command.level} ${command.x} ${command.y}`;
    }
    default:
      throw new Error(`unknown command type: ${command.type}`);
  }
}

// Returns { kind: 'event', ...fields } or { kind: 'log', text }, or null for anything else.
function parseLine(line) {
  if (typeof line !== 'string') return null;
  if (line.startsWith('EVT ')) {
    try {
      const event = JSON.parse(line.slice(4));
      if (event && typeof event.event === 'string') return { kind: 'event', ...event };
    } catch {
      return null;
    }
    return null;
  }
  if (line.startsWith('LOG ')) return { kind: 'log', text: line.slice(4) };
  return null;
}

module.exports = { formatCommand, parseLine, SPEED_MIN, SPEED_MAX, VOLUME_MAX, VISUALIZER_MODES, VISUALIZER_THEMES };
