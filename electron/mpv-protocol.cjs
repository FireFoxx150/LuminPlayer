// Protocol between the Electron main process and the mpv helper process (native/mpv-helper).
// Commands go to the helper's stdin, one per line. The helper writes events to stderr as "EVT {json}".

const SPEED_MIN = 0.25;
const SPEED_MAX = 4;
const VOLUME_MAX = 200;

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

module.exports = { formatCommand, parseLine, SPEED_MIN, SPEED_MAX, VOLUME_MAX };
