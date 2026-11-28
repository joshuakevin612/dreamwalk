# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Dreamwalk: a Kiroween 2026 hackathon entry (Devpost, Resurrection category). The user pastes a dead GitHub repo URL, and an original robed sorcerer stands behind a green SVG spell circle with 6 wedges (Revive, Modernize, Rewrite, Salvage, Reincarnate, Bury). He turns his head toward the hovered wedge, and clicking a wedge shows an LLM-generated "vision" (resurrection plan), which can be exported as markdown.

Status: front-end prototype with mock data. The backend (GitHub analysis, LLM visions) and export are not built yet.

The former flaky wheel test (Property 3, rotational adjacency) was fixed by Kiro on 2026-11-28: the test helper `rotateClockwise` rotated the wrong way. 0 failures in 25 runs since.

Kiro has a custom agent `.kiro/agents/dreamwalk-logic.json` (test hooks on PostToolUse/Stop) and an IDE hook `.kiro/hooks/logic-tests-on-save.json`. Using `--agent` needs `--v3 --trust-workspace`. Whether the hooks fire headless is unverified. Kiro hit its monthly usage limit on 2026-11-28, so further Kiro runs may fail until it resets.

## Commands

- `npm run dev`: Vite dev server on port 5173 (it moves to 5174+ if taken; read the actual port from the server log). Also in `.claude/launch.json` as `dreamwalk` for the preview pane.
- `npm run build`: `tsc --noEmit` then `vite build`. Use it as the type check.
- `npm test`: Vitest single run. For one file: `npx vitest run src/wheel/angleToWedge.test.ts`. For one test: add `-t "<name>"`.
- Kiro CLI (v3.7.0) is on PATH as `kiro-cli` (also at `$env:LOCALAPPDATA\Kiro-Cli\kiro-cli.exe`; `chat`, `agent`, `powers`, `mcp`, `crew`). The user has authorized Claude to run it directly. If it reports not logged in, the user must run `kiro-cli login` themselves.

## Architecture

- `App.tsx` keeps one persistent `chamber/Chamber` scene (room, candle ring, `Sorcerer`, haze, fog, grain) and overlays `Landing` or `WheelScene` on it. State goes landing, then entering (the wake-up transition), then wheel. `WheelScene` reports the sorcerer's pose upward through `onPose`.
- **Chamber rendering** (`src/components/chamber/`) is a stack of canvases plus DOM/SVG overlays. From back to front: `RoomCanvas` (Blender light layers), `MoonCanvas` (moonbeam, dust, chains, embers), candles (back ring plus live flames for the baked altar/shelf/candelabrum candles), fog, `Haze` (CSS smoke), the `Sorcerer`, the `SpellCircle`, candles (front ring), glow/bloom, vignette, grain.
  - **The room is rendered in Blender** by `scripts/chamber_render.py` (Cycles, camera identical to `geometry.ts`: eye height 1, focal `F`=1600 plate px). Each light source is its own plate: `base` (near-black ambient + prop candles), `moon`, `ring`, `green`, `runes`, plus a `tapestry` cut-out. `RoomCanvas` adds them back together every frame with live strengths (clouds on the moon, ring flicker, circle energy, rune breathing). Plates are drawn at `cx + x*f, hy + y*f`, so they stay locked to the candle ring on every layout.
  - Pipeline: `python scripts/chamber_tapestry.py` (cloth texture), then `"C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b -P scripts/chamber_render.py` (`-- --test` for a quarter-size preview, `-- --only ring,green` for some layers), then `python scripts/chamber_plates.py` (WebP into `public/chamber/`, `-m` = mobile centre crop, ~0.3 MB total). `src/components/chamber/plate.ts` mirrors the script's numbers (window, flames, tapestry, chains): change both together.
  - No colour wash: the room is near-black and only real light sources reveal it. Don't reintroduce warm/red full-screen overlays.
  - `geometry.ts` is the one perspective camera that the floor, ring, candles and Blender plates project from. It also owns the responsive layout:
    - `layoutFor(w, h)` picks the stage size `S` and center `cy` so the HUD never covers the face or the circle. It uses `side` layout (teaser beside the circle) on wide screens and `stacked` (teaser under it) otherwise.
    - `applyStageVars()` writes `--stage-size`, `--stage-cy`, `--circle-size` and `--circle-cy`, plus `data-layout` on `<html>`. The values in `Chamber.css` are only the first-paint fallback.
    - The circle is `CIRCLE_K` (0.66) of `S` wide, centered `CIRCLE_DY` (0.2) × `S` below the stage center, at the sorcerer's waist between his hands.
    - Change these constants in `geometry.ts`. The CSS, the canvases, and the wheel hit-test box all follow them.
  - `lightState.ts` is module-level shared state that every canvas reads each frame: the awake level, the circle energy (`setCircleTarget`, `flareCircle`, `getCircle`) and the flare kick (`getFlare`) the room reacts to. App passes `circleEnergy` (0 dormant, ~0.45 idle, 1 while hovering) and a `flare` counter (bumped on wedge click) into `Chamber`.
  - `useCanvasLoop.ts` gives each canvas one rAF loop, caps DPR at 1.5 and pauses when the tab is hidden. Static paint (stone, candle bodies, sprites) is cached, and only cheap things animate per frame. Circle light in `GlowCanvas` is scaled by a fade that goes to zero when the circle is dormant, so the landing screen has no ghost halo.
  - **The Sorcerer is photographic.** It's six stacked full-body cutouts in `public/sorcerer/full/web/{front,left,right,up,down,dormant}.webp`, toggled by opacity so swaps are instant. Only one is visible at a time.
    - The body is identical in every pose; only the head turns. The green palm-fire `Fire` overlays are positioned on the open palms in percent of the figure box, and hidden in `dormant`.
    - Don't add outline glows (`drop-shadow`) or `screen`-blended tints over the whole figure box: they draw a halo around the silhouette. Use `overlay` or `soft-light` so black stays black.
  - **Image pipeline:** the source images are user-generated in `public/sorcerer/full/` (`*.png`, plus `dormant.jpg`, which has different framing). `python scripts/sorcerer_cutout.py`, run from the repo root, regenerates the webps.
    - It grades the navy robe toward black (via `scripts/sorcerer_grade.py`) and keys the black background to alpha.
    - The body uses one shared, gap-closed mask built from the union of all poses, with a row-span fill across the torso. Only the head region uses each pose's own mask. Per-pose luminance keying ate holes in the black robe that moved between poses, so don't go back to it.
    - The script needs Pillow, numpy and scipy.
    - `public/sorcerer/*.png` and `public/sorcerer/web/*.jpg` are the older head-only portraits and are no longer referenced.
- All wheel math goes through **`src/wheelApi.ts`**, a single re-export of Kiro's code in **`src/wheel/`** (from the `wheel-angle` spec). **`src/wheel/` is Kiro-owned:** don't hand-edit it. Send failures back to Kiro instead.
- The contract: `angleToWedge(dx, dy, radius, { wedges, deadZoneRatio }) → { angleDeg, wedgeIndex | null }`.
  - 0° is straight up and angles increase clockwise. Wedge 0 is centered at the top. Inside `radius * deadZoneRatio` the result is null.
  - `useWheelAngle(ref, opts?) → { angleDeg | null, wedgeIndex | null, distance }`. Defaults are 6 wedges and a 0.25 dead zone.
- The Sorcerer maps `angleDeg` to an image: up-left, up and up-right use `up`; down-left, down and down-right use `down`; left and right use their own images; idle uses `front`; before wake-up it shows `dormant`. Reduced motion is handled through `usePrefersReducedMotion`.
- `SpellCircle` wedge labels are green engraved caps set along the arc. The wedge dividers are faint at rest, and a slow light pulse runs along them every ~9s (off under reduced motion).
- `src/mock/visions.ts` holds per-wedge mock teasers and steps until the backend exists.
- Backend: Vercel serverless functions in `/api` (`analyze`, `teasers`, `vision`), with keys only on the server. `npm run dev` serves them through a dev-only plugin in `vite.config.ts`. LLM provider is **Groq** (`groq-sdk`, free tier; the user has no Anthropic key) via `api/_lib/llm.ts`, using JSON-schema output validated with zod. Env vars are in `.env.example`: `GROQ_API_KEY`, `GROQ_MODEL_TEASER`, `GROQ_MODEL_VISION` (default `openai/gpt-oss-120b` for both), `GITHUB_TOKEN`. Without a key the LLM endpoints return 503 and the front-end falls back to mock text.
  - Keep the deterministic heuristics (days dead, death score) separate from the LLM narrative.
  - Kiro owns `src/analysis/deathScore.ts` if that optional spec is done.

## Who does what (hackathon honesty)

- **Kiro does real work:** steering docs, the wheel-angle and death-score specs with property-based tests, hooks and MCP. Claude builds everything else.
- **Don't fake Kiro artifacts:** never hand-write files under `.kiro/` or log entries to look like Kiro made them. The write-up (`KIRO_LOG.md`) must truthfully state what Claude did, including running Kiro CLI.
- **`.kiro/` stays committed:** it must be at the repo root and never in `.gitignore`. That is a disqualification rule.
- `KIRO_PLAYBOOK.md` is the user's beginner guide for the Kiro steps.
- When running Kiro CLI headless, pipe the prompt on stdin (PowerShell mangles quotes in arguments) and grant only `--trust-tools=fs_read,fs_write`. Auto mode blocks `--trust-all-tools`. Claude runs the tests and sends failures back with `--resume`. Use `--v3 --mode spec` for specs.

## Design rules

- **Colors:** near-black and stone greys, candle amber `#FFB347`/`#C8641E`, dried-blood crimson `#5A0F14`/`#8B1A1A`. Spell green `#3CFF8F` and deep green `#0B6B3A` are the only unnatural light: the circle, the eyes and the palm fire. No other bright colors.
- **Look:** a realistic, cinematic dark-fantasy scene, not an app. Light should read as real emitted light with smooth falloff, never flat vector shapes or cartoon outlines. The sorcerer is a photoreal figure in a near-black robe with intense green eyes. Panels look like a grimoire or game HUD: thin rules, no filled buttons.
- **Fonts:** IM Fell English for headings, JetBrains Mono for data.
- **Motion:** the user loves motion and animation. The scene and the UI can both animate freely.
- **Reduced motion:** honor `prefers-reduced-motion`.
- **Mobile:** tap-to-select below 768px, with no horizontal scroll.
- **IP:** the sorcerer is original. Never write franchise, movie or character names anywhere: code, copy, README or video. Devpost bans third-party trademarks.

## Working preferences

The user is a beginner. Explain steps plainly, and ask before big design or stack changes. Act as an advisor: delegate implementation to Sonnet/Haiku subagents where capable and keep token use low.
