# VLC Obsidian Media Player

A browser-based media player with a dark interface. It plays video and audio, with a 10-band equalizer, multi-format subtitles, keyboard shortcuts, and media-key support.

## Features

- Video and audio playback, with a playlist and drag-and-drop loading
- HLS streams via `hls.js`
- 10-band equalizer, bass boost, and stereo balance
- Audio visualizer (bars, wave, circle)
- Subtitle loading and styling, with sync delay
- Video effects: brightness, contrast, saturation, hue, filters, rotation, aspect ratio
- Media info panel and keyboard shortcuts overlay
- Media Session integration for OS media keys

## Requirements

- Node.js (current LTS)
- Bun (the lockfile is `bun.lock`)

## Getting started

```bash
bun install
bun run dev
```

Then open the URL that Vite prints (port 3000).

## Scripts

| Command           | Purpose                                 |
| ----------------- | --------------------------------------- |
| `bun run dev`     | Start the dev server on port 3000       |
| `bun run build`   | Produce a production build in `dist/`   |
| `bun run preview` | Serve the production build locally      |
| `bun run lint`    | Type-check with `tsc --noEmit`          |
| `bun run clean`   | Remove `dist/`                          |

## Project layout

```
src/
  App.tsx              Top-level state and layout
  components/          Player, playlist, modals, visualizer, subtitle overlay
  services/            Audio engine, subtitle parser, Media Session
  types/media.ts       Shared types
  data/sampleMedia.ts  Sample playlist entries
```

## Status

Early-stage project. No automated tests yet.
