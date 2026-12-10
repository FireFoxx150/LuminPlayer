# Lumin Player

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
| `bun run test`    | Run unit tests with `bun test`          |
| `bun run clean`   | Remove `dist/`                          |

## Offline install (PWA)

The production build is an installable PWA. It precaches the app shell (JS, CSS, fonts, icons) so the interface loads offline. Media is never cached: local files are not saved across reloads, and remote streams always load from the network. The service worker is disabled in `bun run dev`.

## Desktop app (Electron)

Lumin Player also builds as a desktop program. The desktop build uses relative asset paths and no service worker.

```bash
bun run desktop:dev      # build and open the desktop window
bun run desktop:build    # build AppImage and deb packages into release/
```

The packages are written to `release/` (git-ignored). Set `build.linux.maintainer` in `package.json` before publishing a `.deb`.

## Fonts

Plus Jakarta Sans and JetBrains Mono are bundled from `@fontsource`, so the app makes no font requests to Google.

## Project layout

```
src/
  App.tsx              Top-level state and layout
  components/          Player, playlist, modals, visualizer, subtitle overlay
  services/            Audio engine, subtitle parser, playlist navigation, Media Session
  types/media.ts       Shared types
  data/sampleMedia.ts  Sample playlist entries
public/icons/          PWA icons (192 and 512 px)
```

## Status

Early-stage project. Unit tests cover the subtitle parser and next-track logic. The player UI has been smoke-tested in a browser, but there are no end-to-end tests yet.

## Licence

GPL-3.0 (see `LICENSE`).
