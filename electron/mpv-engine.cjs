// Runs the mpv helper process and exposes it to the rest of the main process.
const { spawn } = require('child_process');
const { formatCommand, parseLine } = require('./mpv-protocol.cjs');

const MAX_FRAME_WIDTH = 3840;
const MAX_FRAME_HEIGHT = 2160;
const HEADER_BYTES = 8;

// Takes exactly `count` bytes off the front of the queued chunks, or null if not enough have arrived.
function takeFromChunks(chunks, count) {
  const out = Buffer.alloc(count);
  let filled = 0;
  for (const chunk of chunks) {
    const used = Math.min(chunk.length, count - filled);
    chunk.copy(out, filled, 0, used);
    filled += used;
    if (filled === count) return out;
  }
  return null;
}

function createMpvEngine({ helperPath, width, height, onFrame, onEvent, onLog }) {
  const child = spawn(helperPath, [String(width), String(height)], { stdio: ['pipe', 'pipe', 'pipe'] });
  // Each frame is a size header (width, height as uint32 LE) and then the RGBA pixels.
  let chunks = [];
  let queued = 0;
  let stderrBuffer = '';
  let stopped = false;

  child.stdout.on('data', (chunk) => {
    chunks.push(chunk);
    queued += chunk.length;
    for (;;) {
      if (queued < HEADER_BYTES) return;
      const header = takeFromChunks(chunks, HEADER_BYTES);
      const frameWidth = header.readUInt32LE(0);
      const frameHeight = header.readUInt32LE(4);
      if (frameWidth === 0 || frameHeight === 0 || frameWidth > MAX_FRAME_WIDTH || frameHeight > MAX_FRAME_HEIGHT) {
        // Out of step with the helper: drop what is queued rather than guess.
        chunks = [];
        queued = 0;
        return;
      }
      const total = HEADER_BYTES + frameWidth * frameHeight * 4;
      if (queued < total) return;
      const all = chunks.length === 1 ? chunks[0] : Buffer.concat(chunks, queued);
      const pixels = new Uint8Array(all.subarray(HEADER_BYTES, total));
      const rest = all.subarray(total);
      chunks = rest.length ? [Buffer.from(rest)] : [];
      queued = rest.length;
      onFrame(frameWidth, frameHeight, pixels);
    }
  });

  child.stderr.on('data', (chunk) => {
    stderrBuffer += chunk.toString('utf8');
    let newline;
    while ((newline = stderrBuffer.indexOf('\n')) !== -1) {
      const line = stderrBuffer.slice(0, newline);
      stderrBuffer = stderrBuffer.slice(newline + 1);
      const parsed = parseLine(line);
      if (!parsed) continue;
      if (parsed.kind === 'event') onEvent(parsed);
      else if (onLog) onLog(parsed.text);
    }
  });

  child.on('exit', (code) => {
    stopped = true;
    onEvent({ kind: 'event', event: 'exit', code });
  });

  return {
    send(command) {
      if (stopped) throw new Error('mpv helper is not running');
      child.stdin.write(`${formatCommand(command)}\n`);
    },
    stop() {
      if (!stopped) child.stdin.end(`${formatCommand({ type: 'quit' })}\n`);
    },
    get pid() {
      return child.pid;
    },
  };
}

module.exports = { createMpvEngine };
