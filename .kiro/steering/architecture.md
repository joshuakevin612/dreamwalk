---
inclusion: always
---

# Architecture

## Stack

- **Frontend:** Vite + React + TypeScript, plain CSS, SVG for visuals
- **Backend:** Vercel serverless functions in `/api`
- **LLM:** Anthropic API
- **Tests:** Vitest + fast-check (property-based testing)

## Secrets rule

API keys live **only** on the server in environment variables. Never in client code. Never in the repo. Never in chat.

| Variable | Value |
|---|---|
| `ANTHROPIC_API_KEY` | Anthropic API key |
| `GITHUB_TOKEN` | GitHub personal access token |
| `ANTHROPIC_MODEL_VISION` | `claude-sonnet-5-5` |
| `ANTHROPIC_MODEL_TEASER` | `claude-haiku-5-5` |

Server code reads model names from these env vars. They are never hard-coded in source.

## API functions (`/api`)

| Function | Responsibility |
|---|---|
| `analyze` | Calls GitHub REST API; returns repo stats (days dead, star count, last commit) |
| `teasers` | One fast model call (`ANTHROPIC_MODEL_TEASER`) that returns all 6 wedge teasers |
| `vision` | One full model call (`ANTHROPIC_MODEL_VISION`) for a single selected wedge; returns JSON with narrative and steps |

## Work split

**Kiro** builds all logic and backend from specs: wheel math, death-score heuristics, property-based tests, `/api` functions, hooks.

**Claude** builds the visual layer: spell-circle SVG, sorcerer art and animation, embers, sound. Claude works against the hook contract below and does not change it without asking the user.

Do not cross this boundary. Do not ask Claude to write logic, and do not hand-write Kiro-owned files.

## Hook contract

Copy these signatures exactly. Do not change them without the user's explicit approval.

### `angleToWedge`

```ts
// File: src/wheel/angleToWedge.ts
function angleToWedge(
  dx: number,
  dy: number,
  radius: number,
  opts: { wedges: number; deadZoneRatio: number }
): { angleDeg: number; wedgeIndex: number | null }
```

- Angle 0° = straight up. Angles increase clockwise.
- Wedge 0 is centered at the top.
- Returns `wedgeIndex: null` when the pointer distance is less than `radius * deadZoneRatio`.

### `useWheelAngle`

```ts
// File: src/wheel/useWheelAngle.ts
function useWheelAngle(
  ref: RefObject<HTMLElement>,
  opts?: { wedges?: number; deadZoneRatio?: number }
): { angleDeg: number | null; wedgeIndex: number | null; distance: number }
```

- Defaults: `wedges: 6`, `deadZoneRatio: 0.25`
- Supports both mouse and touch (tap).

### File locations

- `src/wheel/angleToWedge.ts`
- `src/wheel/useWheelAngle.ts`

Both files are owned by Kiro. Do not hand-write them.

## IP rule

The sorcerer is an original character. Never use franchise names, character names, logos, or other third-party trademarks anywhere: code, text, assets, README, or the repo. This is a Devpost disqualification condition.

## Hackathon requirements

- The repo is public.
- MIT LICENSE is at the repo root.
- The `.kiro/` folder is at the repo root and is never in `.gitignore`.
- The README has setup steps.
- The deployed app requires no login.
