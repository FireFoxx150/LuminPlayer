# Lumin Player (native)

A native Qt 6 + libmpv media player. Plays what mpv can decode, remembers where each file
was left, and has a playlist and keyboard shortcuts.

## Build

```bash
sudo apt install cmake pkg-config qt6-base-dev libmpv-dev
cmake -B build
cmake --build build -j
./build/lumin-player [files...]
./build/test_resume
```

Video is drawn into the window through mpv's `wid` option, so this build targets X11, like Reelplay.

## Keys

| Key | Action |
|---|---|
| Space | Play / pause |
| . | Stop |
| PgUp / PgDn | Previous / next track |
| Left / Right | Back / forward 5 s |
| Shift+Left / Shift+Right | Back / forward 30 s |
| Up / Down | Volume |
| M | Mute |
| F or Alt+Enter | Fullscreen |
| Ctrl+7 | Playlist |
| Ctrl+O | Open files |
