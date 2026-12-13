# Lumin Player

Lumin Player is one media player in two builds:

- **Web app**: a React player that runs in a browser and as a Linux desktop program (Electron).
- **Native player**: a Qt 6 and libmpv program for Linux (X11).

| Build | Platform | Stack | Source |
|---|---|---|---|
| Web app and desktop | Browser; Linux desktop (AppImage, deb) | React, Vite, TypeScript, Bun, Electron | `src/*.tsx`, `electron/` |
| Native player | Linux (X11) | C++17, Qt 6, libmpv | `src/*.cpp`, `CMakeLists.txt` |

## Web app

A browser-based media player with a dark interface. It plays video and audio, with a 10-band equalizer, multi-format subtitles, keyboard shortcuts, and media-key support.

### Features

- Video and audio playback, with a playlist and drag-and-drop loading
- HLS streams via `hls.js`
- 10-band equalizer, bass boost, and stereo balance
- Audio visualizer (bars, wave, circle)
- Subtitle loading and styling, with sync delay
- Video effects: brightness, contrast, saturation, hue, filters, rotation, aspect ratio
- Media info panel and keyboard shortcuts overlay
- Media Session integration for OS media keys

### Requirements

- Node.js (current LTS)
- Bun (the lockfile is `bun.lock`)

### Getting started

```bash
bun install
bun run dev
```

Then open the URL that Vite prints (port 3000).

### Scripts

| Command           | Purpose                                 |
| ----------------- | --------------------------------------- |
| `bun run dev`     | Start the dev server on port 3000       |
| `bun run build`   | Produce a production build in `dist/`   |
| `bun run preview` | Serve the production build locally      |
| `bun run lint`    | Type-check with `tsc --noEmit`          |
| `bun run test`    | Run unit tests with `bun test`          |
| `bun run clean`   | Remove `dist/`                          |

### Offline install (PWA)

The production build is an installable PWA. It precaches the app shell (JS, CSS, fonts, icons) so the interface loads offline. Media is never cached: local files are not saved across reloads, and remote streams always load from the network. The service worker is disabled in `bun run dev`.

### Desktop app (Electron)

The desktop build uses relative asset paths and no service worker.

```bash
bun run desktop:dev      # build and open the desktop window
bun run desktop:build    # build AppImage and deb packages into release/
```

The packages are written to `release/` (git-ignored). Set `build.linux.maintainer` in `package.json` before publishing a `.deb`.

### Fonts

Plus Jakarta Sans and JetBrains Mono are bundled from `@fontsource`, so the app makes no font requests to Google.

### Project layout (web app)

```
src/
  App.tsx              Top-level state and layout
  components/          Player, playlist, modals, visualizer, subtitle overlay
  services/            Audio engine, subtitle parser, playlist navigation, Media Session
  types/media.ts       Shared types
  data/sampleMedia.ts  Sample playlist entries
public/icons/          PWA icons (192 and 512 px)
```

### Status (web app)

Early-stage project. Unit tests cover the subtitle parser and next-track logic. The player UI has been smoke-tested in a browser, but there are no end-to-end tests yet.

## Native player

A native Qt 6 + libmpv media player. It plays what mpv can decode, remembers where each file was left, and has a playlist, folder playback, loop, media keys and three themes.

### Screenshots

| Onyx Cinema | Paper Frame | Signal Console |
|---|---|---|
| ![Onyx Cinema](docs/screenshots/Onyx-Cinema.png) | ![Paper Frame](docs/screenshots/Paper-Frame.png) | ![Signal Console](docs/screenshots/Signal-Console.png) |

### Features

- Plays video and audio files that mpv can decode
- Opening one file queues the other media in its folder, in name order
- Resumes each file where it was left
- Playlist with a length for each track, and a buffered range on the seek bar
- Loop File (Playback menu, or L)
- Keyboard media keys and desktop media controls (MPRIS)
- Three themes, chosen under View > Theme and remembered between runs

### Install

Download `lumin-player-native-<version>-Linux.deb` from the
[releases page](https://github.com/FireFoxx150/LuminPlayer/releases) and run:

```bash
sudo apt install ./lumin-player-native-0.1.1-Linux.deb
```

The package installs `lumin-player-native`, which can sit alongside the Electron build.

### Build

```bash
sudo apt install cmake pkg-config qt6-base-dev libmpv-dev
cmake -B build
cmake --build build -j
./build/lumin-player-native [files...]
./build/test_resume
```

Video is drawn into the window through mpv's `wid` option, so this build targets X11, like Reelplay.
Wayland is not supported.

### Keys

| Key | Action |
|---|---|
| Space, media play/pause | Play / pause |
| . , media stop | Stop |
| PgUp / PgDn, media previous / next | Previous / next track |
| Left / Right | Back / forward 5 s |
| Shift+Left / Shift+Right | Back / forward 30 s |
| Up / Down, media volume up / down | Volume |
| M, media mute | Mute |
| L | Loop file |
| F or Alt+Enter | Fullscreen |
| Ctrl+7 | Playlist |
| Ctrl+O | Open files |

## Licence

GPL-3.0 (see [LICENSE](LICENSE)) for the web app.
