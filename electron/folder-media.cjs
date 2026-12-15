// Lists the media files in a picked file's folder that come after it, in natural order, so the
// player can queue them as "next". Only regular files count: symlinks are skipped.
const fs = require('node:fs');
const path = require('node:path');

// Same media types the open dialog accepts (subtitles are not playable media).
const MEDIA_EXTENSIONS = new Set([
  'mp4', 'mkv', 'webm', 'avi', 'mov', 'flv', 'wmv', 'm4v', 'ts', 'ogv', 'ogg',
  'mp3', 'wav', 'flac', 'aac', 'm4a', 'opus',
]);

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

function extensionOf(name) {
  return path.extname(name).slice(1).toLowerCase();
}

function mediaAfter(filePath, readDir = fs.readdirSync) {
  const dir = path.dirname(filePath);
  const name = path.basename(filePath);
  let entries;
  try {
    entries = readDir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter((entry) => entry.isFile() && MEDIA_EXTENSIONS.has(extensionOf(entry.name)))
    .map((entry) => entry.name)
    .filter((other) => collator.compare(other, name) > 0)
    .sort(collator.compare)
    .map((other) => path.join(dir, other));
}

module.exports = { mediaAfter, MEDIA_EXTENSIONS };
