---
inclusion: always
---

# Design System

## Colors

- **Background:** near-black (e.g. `#0a0a0f`)
- **Accent:** spell green `#3CFF8F` — primary interactive color, glow, active wedge highlight
- **Secondary surface / borders:** deep green `#0B6B3A`
- **Gold:** used sparingly, only as small sparks or highlights — never as a primary color or large fills

No other bright colors. Keep the palette to these four.

## Fonts

- **Headings / display:** exactly one gothic or display serif — IM Fell English
- **Data / monospace:** exactly one monospace font for numbers, dates, code, and repo stats — JetBrains Mono

Load both from a CDN or self-host. Never mix in a third font.

## Motion

Animated elements (and only these):
- The spell circle (rotation, glow pulse)
- The floating embers (canvas-based drift)
- The sorcerer (head-snap pose transitions, ~70ms `steps()`)

Everything else — text, buttons, layout, cards — is completely still. Do not add transitions or animations to any other element.

**`prefers-reduced-motion`:** when this media query matches, turn off or make very slow and subtle all three animated elements. Use `usePrefersReducedMotion` (already in `src/`) to gate animation state.

## Mobile

- The layout must work on phones (≥ 320px wide).
- Wedge selection is tap-based on mobile. No hover-only interactions.
- All tap targets are at least 44 × 44 px.
- No horizontal scrolling at any viewport width.
- The spell circle scales to fit the screen; do not clip it.

## Visuals

- All visuals are plain CSS and SVG.
- No heavy UI libraries (no MUI, Chakra, Tailwind, etc.).
- Canvas is acceptable for the embers only.
- Keep selectors flat and use CSS custom properties for all color and font values.
