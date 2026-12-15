// Smoke test for the mpv engine: plays the committed test clip through the helper.
// Run: node native/mpv-helper/test/engine-smoke.cjs
const path = require('path');
const { createMpvEngine } = require('../../../electron/mpv-engine.cjs');

const root = path.join(__dirname, '..', '..', '..');
const helperPath = path.join(root, 'native', 'mpv-helper', 'build', 'mpv_helper');
const clip = path.join(root, 'tests', 'data-clip.mp4');

const events = [];
let frames = 0;
let frameBytes = 0;
const engine = createMpvEngine({
  helperPath,
  width: 320,
  height: 180,
  onFrame: (_width, _height, frame) => {
    frames++;
    frameBytes = frame.byteLength;
  },
  onEvent: (event) => events.push(event),
  onLog: (text) => console.log('helper log:', text),
});

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const timePos = () => events.filter((e) => e.event === 'time-pos').map((e) => e.value);

(async () => {
  await wait(300);
  engine.send({ type: 'load', path: clip });
  await wait(1500);
  engine.send({ type: 'seek', seconds: 4 });
  await wait(800);
  engine.send({ type: 'pause' });
  await wait(600);
  const pausedAt = timePos().at(-1);
  await wait(800);
  const stillAt = timePos().at(-1);
  engine.send({ type: 'play' });
  await wait(800);
  engine.send({ type: 'mute', muted: true });
  engine.send({ type: 'volume', volume: 50 });
  await wait(300);
  engine.stop();
  await wait(1000);

  const names = [...new Set(events.map((e) => e.event))].sort();
  const result = {
    frames,
    frameBytes,
    eventTypes: names,
    pauseHeld: pausedAt !== undefined && pausedAt === stillAt,
    timeAfterSeek: timePos().find((t) => t >= 4),
    sawPauseTrue: events.some((e) => e.event === 'pause' && e.value === true),
    sawMuteTrue: events.some((e) => e.event === 'mute' && e.value === true),
    sawVolume50: events.some((e) => e.event === 'volume' && e.value === 50),
    exitCode: events.find((e) => e.event === 'exit')?.code ?? null,
  };
  console.log(JSON.stringify(result, null, 2));
  const ok = result.frames > 0 && result.pauseHeld && result.sawPauseTrue && result.sawMuteTrue
    && result.sawVolume50 && result.exitCode === 0 && result.timeAfterSeek !== undefined;
  console.log(ok ? 'SMOKE OK' : 'SMOKE FAILED');
  process.exit(ok ? 0 : 1);
})();
