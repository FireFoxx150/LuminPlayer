# Lumin Player

Lumin Player is a desktop media player for Linux, in two builds:

- **Desktop app**: a React player in an Electron window, packaged as AppImage and deb.
- **Native player**: a Qt 6 and libmpv program for Linux (X11).

| Build | Platform | Stack | Source |
|---|---|---|---|
| Desktop app | Linux (AppImage, deb) | React, Vite, TypeScript, Bun, Electron | `src/*.tsx`, `electron/` |
| Native player | Linux (X11) | C++17, Qt 6, libmpv | `src/*.cpp`, `CMakeLists.txt` |

## Desktop app (Electron)

A desktop media player with a dark interface. It plays video and audio, with a 10-band equalizer, multi-format subtitles, keyboard shortcuts, and media-key support on Linux.

### Features

- Video and audio playback, with a playlist and drag-and-drop loading
- HLS streams via `hls.js`
- 10-band equalizer, bass boost, and stereo balance
- Audio visualizer (bars, wave, circle)
- Subtitle loading and styling, with sync delay
- Video effects: brightness, contrast, saturation, hue, filters, rotation, aspect ratio
- Media info panel and keyboard shortcuts overlay
- Media keys through MPRIS, so the desktop's play, pause, next and previous keys control the player

### Requirements

- Node.js (current LTS)
- Bun (the lockfile is `bun.lock`)
- Linux with an X11 or Wayland session

### Build and run

```bash
bun install
bun run desktop:dev      # build and open the desktop window
bun run desktop:build    # build AppImage and deb packages into release/
```

The packages are written to `release/` (git-ignored). `package.json` sets the maintainer for the `.deb`.

### Scripts

| Command                | Purpose                                              |
| ---------------------- | ---------------------------------------------------- |
| `bun run desktop:dev`  | Build the desktop bundle and open the window          |
| `bun run desktop:build`| Build AppImage and deb packages into `release/`       |
| `bun run lint`         | Type-check with `tsc --noEmit`                       |
| `bun run test`         | Run unit tests with `bun test`                       |
| `bun run clean`        | Remove `dist/` and `release/`                        |

### Fonts

Plus Jakarta Sans and JetBrains Mono are bundled from `@fontsource`, so the app makes no font requests.

### Project layout (desktop app)

```
electron/
  main.cjs             Window, menu bar and command routing
  mpris.cjs            MPRIS service, so desktop media keys control the player
  preload.cjs          The narrow bridge the player uses to receive commands and report playback
src/
  App.tsx              Top-level state and layout
  components/          Player, playlist, modals, visualizer, subtitle overlay
  services/            Audio engine, subtitle parser, playlist navigation, Media Session
  types/media.ts       Shared types
  data/sampleMedia.ts  Sample playlist entries
public/icons/          App icon (512 px)
```

### Status (desktop app)

Early-stage project. Unit tests cover the subtitle parser and next-track logic. The player UI has been smoke-tested, but there are no end-to-end tests yet.

### Media keys (desktop app, Linux)

The app registers an MPRIS player named `org.mpris.MediaPlayer2.lumin_player` on the session bus. It reports its playback state from the video element, so the desktop knows when it is playing.

On Cinnamon, the media-key daemon sends Play/Pause, Next and Previous to one MPRIS player. It does not follow which player is playing. If another app registered its MPRIS player first, that app receives the keys instead. Known cases are Firefox, Brave and Claude Desktop.

To check which player receives the keys, run:

```bash
dbus-monitor "interface='org.mpris.MediaPlayer2.Player'"
```

While you press the keys, the `destination` field shows the unique name that receives each call.

Workarounds: close the other media apps, or turn off their hardware media key handling. In Firefox, set `media.hardwaremediakeys.enabled` to `false` in `about:config`. In Brave, disable the hardware media key flag in `brave://flags`.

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

GPL-3.0 (see [LICENSE](LICENSE)) for the desktop app.
