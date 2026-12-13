# Lumin Player (native)

A native Qt 6 + libmpv media player. It plays what mpv can decode, remembers where each file
was left, and has a playlist, folder playback, loop, media keys and three themes.

## Screenshots

| Onyx Cinema | Paper Frame | Signal Console |
|---|---|---|
| ![Onyx Cinema](docs/screenshots/Onyx-Cinema.png) | ![Paper Frame](docs/screenshots/Paper-Frame.png) | ![Signal Console](docs/screenshots/Signal-Console.png) |

## Features

- Plays video and audio files that mpv can decode
- Opening one file queues the other media in its folder, in name order
- Resumes each file where it was left
- Playlist with a length for each track, and a buffered range on the seek bar
- Loop File (Playback menu, or L)
- Keyboard media keys and desktop media controls (MPRIS)
- Three themes, chosen under View > Theme and remembered between runs

## Install

Download `lumin-player-native-<version>-Linux.deb` from the
[releases page](https://github.com/FireFoxx150/LuminPlayer/releases) and run:

```bash
sudo apt install ./lumin-player-native-0.1.1-Linux.deb
```

The package installs `lumin-player-native`, which can sit alongside the Electron build.

## Build

```bash
sudo apt install cmake pkg-config qt6-base-dev libmpv-dev
cmake -B build
cmake --build build -j
./build/lumin-player-native [files...]
./build/test_resume
```

Video is drawn into the window through mpv's `wid` option, so this build targets X11, like Reelplay.
Wayland is not supported.

## Keys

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
