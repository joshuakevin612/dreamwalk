---
inclusion: always
---

# Design System

## Concept

The scene is a cinematic dark-fantasy ritual chamber: candlelit stone, heavy shadow, a sorcerer who is mostly silhouette defined by rim light and two small intense green eyes. The viewer should feel they are watching a game cutscene, not using an app. UI panels are grimoire pages or game-HUD overlays — thin rules and aged parchment tone, never rounded "app" cards or filled buttons.

## Colors

Natural light sources (candles, ambient stone):

- **Stone grey range:** `#1a1a1f` to `#3a3a42` — walls, floor, background surfaces
- **Candle amber:** `#FFB347` (flame highlight) / `#C8641E` (deep ember glow)
- **Dried-blood crimson:** `#5A0F14` (shadow tone) / `#8B1A1A` (mid tone, borders, old stains)

Unnatural light (spell circle, sorcerer's eyes, palm fire only):

- **Spell green:** `#3CFF8F` — active wedge highlight, glow, the sorcerer's eyes
- **Deep green:** `#0B6B3A` — secondary spell-circle borders and dim-state wedges

No other bright or saturated colors anywhere. Amber and crimson are warm light, not accent colors — do not use them for interactive highlights or focus states.

## Sorcerer

- Rendered mostly as shadow. Rim light traces the hood, shoulders, and hands.
- Eyes: two small points of spell green (`#3CFF8F`), never large or cartoon-like.
- Palm fire (when casting): spell green only.
- No skin tones, no bright fabric colors, no visible face other than the eyes.

## Fonts

- **Headings / display:** exactly one gothic or display serif — IM Fell English
- **Data / monospace:** exactly one monospace font for numbers, dates, code, and repo stats — JetBrains Mono

Load both from a CDN or self-host. Never mix in a third font.

## Motion

The scene animates; the UI does not.

Animated scene elements:
- The spell circle (rotation, glow pulse)
- The sorcerer (head-snap pose transitions, ~70ms `steps()`)
- Candle flames (flicker via CSS or canvas)
- Fog / smoke (slow canvas drift across the floor)
- Floating embers (canvas-based drift)
- Film grain overlay (canvas noise, subtle)
- Parallax depth layers (stone walls shift slightly on mouse move)

UI elements that must never animate: text, panels, stat strips, teaser cards, error messages, buttons, any typographic element.

**`prefers-reduced-motion`:** when this media query matches, freeze or disable: candle flicker, fog drift, film grain, parallax, and sorcerer levitation. The scene still renders fully lit — do not go dark or blank. Spell circle and head-snap transitions may remain at reduced speed. Use `usePrefersReducedMotion` (already in `src/`) to gate animation state.

## UI panels

Grimoire / game-HUD style:

- Backgrounds: near-black or dark stone grey with low opacity (e.g. `rgba(10,10,15,0.85)`)
- Borders: single thin rule in crimson (`#8B1A1A`) or deep green (`#0B6B3A`) — one pixel, no radius
- No filled buttons. Interactive elements are text or icon labels with a thin underline or border on hover/focus.
- No rounded corners anywhere.
- Corner ornaments (thin SVG lines) are acceptable on panels.

## Mobile

- The layout must work on phones (≥ 320px wide).
- Wedge selection is tap-based on mobile. No hover-only interactions.
- All tap targets are at least 44 × 44 px.
- No horizontal scrolling at any viewport width.
- The spell circle scales to fit the screen; do not clip it.

## Visuals

- All visuals are plain CSS and SVG.
- No heavy UI libraries (no MUI, Chakra, Tailwind, etc.).
- Canvas is acceptable for embers, fog, film grain, and candle flame effects.
- Keep selectors flat and use CSS custom properties for all color and font values.
