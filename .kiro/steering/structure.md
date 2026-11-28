---
inclusion: always
---

# Structure

## Directory layout

```
/
├── api/                        # Vercel serverless functions
│   ├── _lib/                   # Shared server utilities
│   │   ├── analysis.ts         # GitHub data parsing and buildAnalysis helper
│   │   ├── http.ts             # fail/json response helpers
│   │   ├── llm.ts              # Groq client, generate(), numbers guard wiring
│   │   ├── numbers.ts          # inventedNumbers() guard
│   │   └── prompts.ts          # System prompt and user-prompt builders
│   ├── analyze.ts              # GitHub REST API — repo stats
│   ├── teasers.ts              # Groq call, all 6 teasers
│   └── vision.ts               # Groq call, one wedge full vision
├── public/
│   ├── chamber/                # Pre-rendered Blender light plates (WebP)
│   └── sorcerer/               # Sorcerer pose images (WebP, full and web sizes)
├── scripts/                    # Python image pipeline (not part of the app)
├── src/
│   ├── api/
│   │   └── client.ts           # Front-end fetch wrappers for /api endpoints
│   ├── components/
│   │   ├── chamber/            # Scene layer stack
│   │   │   ├── Chamber.tsx/.css    # Outer container; assembles all layers
│   │   │   ├── RoomCanvas.tsx      # Blender plates composited per frame
│   │   │   ├── MoonCanvas.tsx      # Moonbeam, dust, chains, floating embers
│   │   │   ├── CandleLayer.tsx     # Live candle flames
│   │   │   ├── GlowCanvas.tsx      # Glow / bloom layer
│   │   │   ├── Fog.tsx             # Canvas fog drift
│   │   │   ├── Haze.tsx            # CSS smoke haze
│   │   │   ├── Grain.tsx           # Canvas film grain
│   │   │   ├── geometry.ts         # Perspective camera, layout constants
│   │   │   ├── lightState.ts       # Shared per-frame light state
│   │   │   ├── plate.ts            # Plate layout numbers (mirrors chamber_render.py)
│   │   │   ├── candles.ts          # Candle geometry and flicker data
│   │   │   ├── rng.ts              # Seeded RNG for consistent noise
│   │   │   └── useCanvasLoop.ts    # Shared rAF loop hook
│   │   ├── Landing.tsx/.css    # Repo URL input screen
│   │   ├── Sorcerer.tsx/.css   # Robed sorcerer with 6 pose images + dormant
│   │   ├── SpellCircle.tsx/.css# 6-wedge SVG spell circle
│   │   └── WheelScene.tsx/.css # Main scene: sorcerer + circle + teaser card + stat strip
│   ├── export/
│   │   ├── markdown.ts         # Vision → markdown export
│   │   └── markdown.test.ts
│   ├── mock/
│   │   └── visions.ts          # Per-wedge mock teasers and steps (fallback)
│   ├── wheel/                  # KIRO-OWNED — do not hand-write
│   │   ├── angleToWedge.ts     # Pure angle→wedge math
│   │   ├── angleToWedge.test.ts# Property-based tests (fast-check)
│   │   └── useWheelAngle.ts    # React hook (mouse + touch)
│   ├── analysis/               # KIRO-OWNED — do not hand-write
│   │   ├── deathScore.ts       # Deterministic death-score heuristics
│   │   └── deathScore.test.ts  # Property-based tests (fast-check)
│   ├── shared/
│   │   └── types.ts            # Types shared by client and server
│   ├── App.tsx                 # Route switch: Landing ↔ WheelScene
│   ├── index.css               # Global styles and CSS variables
│   ├── main.tsx                # React root
│   ├── usePrefersReducedMotion.ts
│   └── wheelApi.ts             # Single re-export of src/wheel/ (Kiro's output)
├── .kiro/                      # Kiro steering docs and specs (committed, never gitignored)
├── .env.example                # Env var names without values
├── .gitignore
├── CLAUDE.md                   # Guidance for Claude Code
├── KIRO_LOG.md                 # Truthful log of what Kiro CLI did
├── KIRO_PLAYBOOK.md            # Beginner guide for Kiro steps
├── LICENSE                     # MIT
├── README.md
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## Key conventions

- `src/wheelApi.ts` re-exports from `src/wheel/` (Kiro's spec output). Do not hand-edit it or the files it re-exports.
- `src/wheel/` and `src/analysis/` are owned by Kiro. Never hand-write files there.
- `src/mock/visions.ts` is used as a fallback when no Groq key is set. Live `/api` calls replace it at runtime.
- Deterministic heuristics (days dead, death score) are kept separate from LLM narrative code.
- The `.kiro/` folder must remain committed and must never appear in `.gitignore`.
