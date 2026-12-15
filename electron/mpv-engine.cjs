// Runs the mpv helper process and exposes it to the rest of the main process.
const { spawn } = require('child_process');
const { formatCommand, parseLine } = require('./mpv-protocol.cjs');

function createMpvEngine({ helperPath, width, height, onFrame, onEvent, onLog }) {
  const frameBytes = width * height * 4;
  const child = spawn(helperPath, [String(width), String(height)], { stdio: ['pipe', 'pipe', 'pipe'] });
  let chunks = [];
  let buffered = 0;
  let stderrBuffer = '';
  let stopped = false;

  child.stdout.on('data', (chunk) => {
    chunks.push(chunk);
    buffered += chunk.length;
    if (buffered < frameBytes) return;
    const all = chunks.length === 1 ? chunks[0] : Buffer.concat(chunks, buffered);
    let offset = 0;
    while (all.length - offset >= frameBytes) {
      onFrame(new Uint8Array(all.subarray(offset, offset + frameBytes)));
      offset += frameBytes;
    }
    const rest = all.subarray(offset);
    chunks = rest.length ? [Buffer.from(rest)] : [];
    buffered = rest.length;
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
