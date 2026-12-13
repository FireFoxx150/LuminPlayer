---
name: Lumin Player
description: A dark, precise control deck for playing your own media in the browser.
colors:
  midnight-ink: "#08090e"
  control-slate: "#0e121d"
  drawer-ink: "#0c0f17"
  track-ink: "#0f121d"
  thumb-slate: "#252d43"
  panel-edge: "#1e293b"
  control-edge: "#334155"
  muted-slate: "#94a3b8"
  soft-silver: "#e2e8f0"
  signal-orange: "#f97316"
  ember-orange: "#ea580c"
  glow-amber: "#fb923c"
  pure-white: "#ffffff"
typography:
  body:
    fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.4
  mono:
    fontFamily: "'JetBrains Mono', monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.4
rounded:
  md: "0.5rem"
  lg: "0.75rem"
  xl: "1rem"
  full: "9999px"
components:
  button-primary:
    backgroundColor: "{colors.ember-orange}"
    textColor: "{colors.pure-white}"
    rounded: "{rounded.lg}"
    padding: "6px 16px"
  button-primary-hover:
    backgroundColor: "{colors.signal-orange}"
  button-secondary:
    backgroundColor: "{colors.control-slate}"
    textColor: "{colors.soft-silver}"
    rounded: "{rounded.lg}"
    padding: "6px 10px"
  button-secondary-hover:
    backgroundColor: "{colors.thumb-slate}"
  panel:
    backgroundColor: "{colors.control-slate}"
    rounded: "{rounded.xl}"
---

# Design System: Lumin Player

## Overview

**Creative North Star: "The Quiet Control Deck"**

Lumin Player is a set of controls that stay out of the way of the picture. The surfaces are near-black slate, so the video and the one accent colour carry the attention. Panels are calm and dense, with precise labels and monospace timestamps, and the interface only asks for attention when something is active or needs a decision.

Depth comes from state, not from the resting page. Surfaces are flat at rest. Shadows and glow appear when a modal opens, a control is hovered, or something is focused.

**Key Characteristics:**
- Near-black slate base with a single warm accent.
- Flat surfaces at rest; shadows only as a response to state.
- Compact text and monospace time readouts.
- Soft, rounded containers and controls.

## Colors

A dark slate palette with one warm accent. Orange is the accent. Sky, green and yellow appear only in a few specific readouts and effects.

### Primary
- **Signal Orange** (#f97316): the accent for slider fills, focus highlights and the brand mark. Use it where the user's attention is needed.
- **Ember Orange** (#ea580c): the fill of primary buttons. Brightens to Signal Orange on hover.
- **Glow Amber** (#fb923c): orange text for active labels and icons.

### Neutral
- **Midnight Ink** (#08090e): the page background.
- **Control Slate** (#0e121d): modal and panel surfaces.
- **Drawer Ink** (#0c0f17): the side drawer surface.
- **Track Ink** (#0f121d): scrollbar track.
- **Thumb Slate** (#252d43): scrollbar thumb and secondary button hover.
- **Panel Edge** (#1e293b): borders between major regions.
- **Control Edge** (#334155): borders on buttons and inputs.
- **Muted Slate** (#94a3b8): secondary text and hints.
- **Soft Silver** (#e2e8f0): body text.

### Named Rules
**The One Accent Rule.** Orange is the only accent for the interface. Slate carries everything else.

## Typography

**Body Font:** Plus Jakarta Sans (with system-ui fallback)
**Label/Mono Font:** JetBrains Mono, used for time readouts and subtitle samples

**Character:** A clean humanist sans for controls, with monospace reserved for numbers and timestamps so they stay steady while they change.

### Hierarchy
- **Body** (400, 14px, 1.5): panel text and descriptions.
- **Label** (500, 12px, 1.4): buttons, tabs and menu items. Most controls use this size.
- **Mono** (400, 12px, 1.4): time readouts and numeric values.

### Named Rules
**The Steady Numbers Rule.** Timestamps and numeric readouts use the monospace face so they do not shift width as they change.

## Layout

The app is a single full-height player. Controls sit in a bottom bar, and the playlist and settings open as drawers or centred modals. Modals are capped at about 88% of the viewport height and scroll inside.

## Elevation & Depth

Flat by default. Modals and drawers are the only resting surfaces with a shadow (`shadow-2xl`). Orange controls get a faint glow (`glow-orange`) when they are the focus of attention. Background dimming and light blur (`bg-black/60`, `backdrop-blur-xs`) separate modals from the page.

### Shadow Vocabulary
- **Modal lift** (`box-shadow: 0 25px 50px -12px rgb(0 0 0 / 0.25)`): centred modals and the drawer. Use it only on overlays.
- **Orange glow** (`box-shadow: 0 0 20px -3px rgba(249, 115, 22, 0.35)`): active primary controls and focused accents.

### Named Rules
**The Flat-By-Default Rule.** Surfaces are flat at rest. A shadow means an overlay is open or a control has state.

## Shapes

Soft and rounded. Panels use `rounded-2xl` (16px), buttons and inputs use `rounded-lg` (12px), and icon buttons and badges use `rounded-full` or a rounded square. Borders are 1px slate lines.

## Components

### Buttons
- **Shape:** 12px radius (`rounded-lg`).
- **Primary:** Ember Orange fill, white text, small label size, padding 6px 16px. Hover brightens to Signal Orange.
- **Secondary:** Control Slate fill with a Control Edge border. Hover moves to Thumb Slate.
- **Icon:** 32px square, muted text, hover adds a Control Slate background.

### Panels and Modals
- **Surface:** Control Slate with a Panel Edge border, 16px radius, `shadow-2xl`.
- **Header:** icon tile with an orange tint (`bg-orange-500/15`, orange border) and a title in Soft Silver.

### Sliders
- **Track:** thin, Track Ink or Control Edge.
- **Fill and thumb:** Signal Orange (the browser accent is set to Signal Orange).

## Do's and Don'ts

### Do:
- **Do** keep orange to the active or primary action on each screen.
- **Do** use the monospace face for every timestamp and numeric readout.
- **Do** keep resting surfaces flat, and add shadows only to overlays and active states.
- **Do** keep text at Soft Silver on Control Slate and Midnight Ink.

### Don't:
- **Don't** add a second accent colour to the controls.
- **Don't** put shadows on resting panels.
- **Don't** use monospace for body text.
- **Don't** let the chrome compete with the video.
