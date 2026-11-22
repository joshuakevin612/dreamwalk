# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Dreamwalk: a Kiroween 2026 hackathon entry (Devpost, Resurrection category). The user pastes a dead GitHub repo URL, and an original robed sorcerer floats behind a green SVG spell circle with 6 wedges (Revive, Modernize, Rewrite, Salvage, Reincarnate, Bury). His head snaps toward the hovered wedge, and clicking a wedge shows an LLM-generated "vision" (resurrection plan), which can be exported as markdown.

Status: front-end prototype with mock data. The backend (GitHub analysis, LLM visions) and export are not built yet.

## Commands

- `npm run dev`: Vite dev server on port 5173. Also in `.claude/launch.json` as `dreamwalk` for the preview pane.
- `npm run build`: `tsc --noEmit` then `vite build`. Use it as the type check.
- `npm test`: Vitest single run. For one file: `npx vitest run src/wheel/angleToWedge.test.ts`. For one test: add `-t "<name>"`.
- Kiro CLI is not on PATH. Call it as `& "$env:LOCALAPPDATA\Kiro-Cli\kiro-cli.exe" ...` (v3.5.0; `chat`, `agent`, `powers`, `mcp`, `crew`). The user must run `kiro-cli login` themselves.

## Architecture

- `App.tsx` keeps one persistent `chamber/Chamber` scene (room, candle ring, `Sorcerer`, fog, grain, `Embers`) and overlays `Landing` or `WheelScene` on it. State goes landing, then entering (the wake-up transition), then wheel. `WheelScene` reports the sorcerer's pose upward through `onPose`.
- All wheel math goes through **`src/wheelApi.ts`**, a single re-export of Kiro's code in **`src/wheel/`** (from the `wheel-angle` spec). **`src/wheel/` is Kiro-owned:** don't hand-edit it. Send failures back to Kiro instead.
- The contract: `angleToWedge(dx, dy, radius, { wedges, deadZoneRatio }) → { angleDeg, wedgeIndex | null }`.
  - 0° is straight up and angles increase clockwise. Wedge 0 is centered at the top. Inside `radius * deadZoneRatio` the result is null.
  - `useWheelAngle(ref, opts?) → { angleDeg | null, wedgeIndex | null, distance }`. Defaults are 6 wedges and a 0.25 dead zone.
- The Sorcerer maps `angleDeg` to 8 head poses plus a front idle pose, with a ~70ms `steps()` snap. Reduced motion is handled through `usePrefersReducedMotion`.
- `src/mock/visions.ts` holds per-wedge mock teasers and steps until the backend exists.
- Planned backend: Vercel serverless functions in `/api`, with keys only on the server. Env var names are in `.env.example`: `ANTHROPIC_API_KEY`, `GITHUB_TOKEN`, `ANTHROPIC_MODEL_VISION`, `ANTHROPIC_MODEL_TEASER`.
  - Keep the deterministic heuristics (days dead, death score) separate from the LLM narrative.
  - Kiro owns `src/analysis/deathScore.ts` if that optional spec is done.

## Who does what (hackathon honesty)

- **Kiro does real work:** steering docs, the wheel-angle and death-score specs with property-based tests, hooks and MCP. Claude builds everything else.
- **Don't fake Kiro artifacts:** never hand-write files under `.kiro/` or log entries to look like Kiro made them. The write-up (`KIRO_LOG.md`) must truthfully state what Claude did, including running Kiro CLI.
- **`.kiro/` stays committed:** it must be at the repo root and never in `.gitignore`. That is a disqualification rule.
- `KIRO_PLAYBOOK.md` is the user's beginner guide for the Kiro steps.

## Design rules

- **Colors:** near-black and stone greys, candle amber `#FFB347`/`#C8641E`, dried-blood crimson `#5A0F14`/`#8B1A1A`. Spell green `#3CFF8F` and deep green `#0B6B3A` are the only unnatural light: the circle, the eyes and the palm fire. No other bright colors.
- **Look:** a cinematic, dark-fantasy game scene, not an app. The sorcerer is mostly shadow, defined by rim light, with small intense green eyes. Panels look like a grimoire or game HUD: thin rules, no filled buttons.
- **Fonts:** IM Fell English for headings, JetBrains Mono for data.
- **Motion:** only the scene animates (circle, sorcerer, candles, fog, embers, grain, parallax). UI text and panels stay still.
- **Reduced motion:** honor `prefers-reduced-motion`.
- **Mobile:** tap-to-select below 768px, with no horizontal scroll.
- **IP:** the sorcerer is original. Never write franchise, movie or character names anywhere: code, copy, README or video. Devpost bans third-party trademarks.

## Working preferences

The user is a beginner. Explain steps plainly, and ask before big design or stack changes. Act as an advisor: delegate implementation to Sonnet/Haiku subagents where capable and keep token use low.
