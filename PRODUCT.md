# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Primary user: someone watching their own video and audio files on their own machine, in a browser tab or the installed app. Their job is playback with the controls they expect: subtitles, an equalizer, effects and keyboard shortcuts.

## Product Purpose
Lumin Player is a media player that runs in the browser with no install. It plays video and audio, and it also installs as a PWA and builds as a desktop app from the same code. Success means a person can open a local file and start watching or listening with full controls in seconds.

## Positioning
Full playback in the browser: video, audio, subtitles, a 10-band equalizer and video effects all run in a tab, with no install needed.

## Operating Context
- Used on the person's own machine, with files opened from disk or dragged onto the window.
- Also used as an installed PWA, which caches the app shell for offline use, and as an Electron desktop app (AppImage and deb).
- Media is never cached across reloads. Local files are not saved, and remote streams always load from the network.

## Capabilities and Constraints
- Playback of local and HLS (`hls.js`) media, with a playlist and drag-and-drop loading.
- 10-band equalizer, bass boost, stereo balance and an audio visualizer (bars, wave, circle).
- Subtitle loading and styling, with sync delay. Multi-format parsing is in `src/services/subtitleParser.ts`.
- Video effects: brightness, contrast, saturation, hue, filters, rotation and aspect ratio.
- Media info panel, keyboard shortcuts overlay and Media Session integration for OS media keys.
- Constraints: React, Vite and TypeScript, run with Bun (`bun.lock`). Fonts are bundled through `@fontsource`, so the app makes no Google font requests.
- Undecided: the desktop `.deb` needs `build.linux.maintainer` set in `package.json` before publishing.

## Brand Commitments
The name "Lumin Player" is settled. No voice, asset or identity rules have been set.

## Evidence on Hand
- `README.md` describes the features, scripts, PWA and desktop build.
- `LICENSE` is GPL-3.0.
- No press, testimonials, case studies, user metrics or pricing exist in the repository. Future work must not invent them.

## Product Principles
- Local media stays local: nothing is uploaded, and nothing is cached across reloads.
- Playback works in a browser tab with no install; installing is optional.
- Serious playback controls (equalizer, subtitles, effects) stay available without cluttering the picture.
- The browser, PWA and desktop builds behave the same way.
