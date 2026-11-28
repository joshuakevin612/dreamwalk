---
inclusion: always
---

# Architecture

## Stack

- **Frontend:** Vite + React + TypeScript, plain CSS, SVG for visuals
- **Backend:** Vercel serverless functions in `/api`
- **LLM:** Groq free tier (`groq-sdk`), model `openai/gpt-oss-120b` for both teasers and visions; JSON-schema output validated with zod
- **Tests:** Vitest + fast-check (property-based testing)

## Secrets rule

API keys live **only** on the server in environment variables. Never in client code. Never in the repo. Never in chat.

| Variable | Value |
|---|---|
| `GROQ_API_KEY` | Groq API key (free tier, console.groq.com) |
| `GITHUB_TOKEN` | GitHub personal access token (optional, raises rate limit) |
| `GROQ_MODEL_VISION` | Model for full wedge visions (default: `openai/gpt-oss-120b`) |
| `GROQ_MODEL_TEASER` | Model for fast 6-wedge teasers (default: `openai/gpt-oss-120b`) |

Server code reads model names from these env vars. They are never hard-coded in source. Without `GROQ_API_KEY`, the LLM endpoints return 503 and the front-end falls back to mock text.

## API functions (`/api`)

| Function | Responsibility |
|---|---|
| `analyze` | Calls GitHub REST API; returns repo stats (days dead, star count, last commit). The death score from `src/analysis/deathScore.ts` is computed here and fed into the LLM prompts. |
| `teasers` | One Groq call (`GROQ_MODEL_TEASER`, `reasoning_effort: low`) that returns all 6 wedge teasers as JSON validated by zod |
| `vision` | One Groq call (`GROQ_MODEL_VISION`, `reasoning_effort: medium`) for a single selected wedge; returns JSON with opening, steps, risks, and effort estimate |

`api/_lib/numbers.ts` guards both LLM calls: any number ≥ 100 in the output must appear in the repo data that was sent in. If invented numbers are found the call is retried once; on the second attempt the answer is kept rather than discarded.

## Work split

**Kiro** wrote the steering docs, the `wheel-angle` spec with `src/wheel/angleToWedge.ts`, `src/wheel/useWheelAngle.ts`, and their property-based tests, and the `death-score` spec with `src/analysis/deathScore.ts` and its property-based tests.

**Claude Code** built the visual layer (chamber rendering, sorcerer, spell circle, candles, fog, haze, grain), the `/api` backend (`analyze`, `teasers`, `vision`, `api/_lib/`), front-end integration, and markdown export.

Kiro-owned files are `.kiro/`, `src/wheel/`, and `src/analysis/`. Claude must not hand-edit those files. If a Kiro-owned file needs a change, send it back to Kiro rather than editing it directly.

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
