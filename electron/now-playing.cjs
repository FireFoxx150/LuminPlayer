// Checks the now-playing payload from the renderer before it reaches MPRIS on the session bus.
const STATUSES = new Set(['Playing', 'Paused', 'Stopped']);
const MAX_TEXT_LENGTH = 500;

function sanitizeNowPlaying(info) {
  if (!info || typeof info !== 'object') return null;
  const text = (value) => (typeof value === 'string' ? value.slice(0, MAX_TEXT_LENGTH) : '');
  return {
    status: STATUSES.has(info.status) ? info.status : 'Stopped',
    title: text(info.title),
    artist: text(info.artist),
    duration: Number.isFinite(info.duration) && info.duration >= 0 ? info.duration : 0,
  };
}

module.exports = { sanitizeNowPlaying };
