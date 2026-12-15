// Builds the mpv helper process (native/mpv-helper) against the system libmpv.
// The output goes to native/mpv-helper/build, which electron-builder packs as an extra resource.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const source = path.join(root, 'native', 'mpv-helper', 'src', 'mpv_helper.cpp');
const outDir = path.join(root, 'native', 'mpv-helper', 'build');
const output = path.join(outDir, 'mpv_helper');

fs.mkdirSync(outDir, { recursive: true });
const libFlags = execFileSync('pkg-config', ['--cflags', '--libs', 'mpv'], { encoding: 'utf8' }).trim().split(/\s+/);
execFileSync('g++', ['-std=c++17', '-O2', '-Wall', source, ...libFlags, '-o', output], { stdio: 'inherit' });
console.log(`mpv helper built: ${path.relative(root, output)}`);
