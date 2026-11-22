---
inclusion: always
---

# Structure

## Directory layout

```
/
├── api/                        # Vercel serverless functions (not yet built)
│   ├── analyze.ts              # GitHub REST API — repo stats
│   ├── teasers.ts              # Fast model call, all 6 teasers
│   └── vision.ts               # Full model call, one wedge
├── public/                     # Static assets
├── src/
│   ├── components/
│   │   ├── Embers.tsx/.css     # Full-page canvas background (floating sparks)
│   │   ├── Landing.tsx/.css    # Repo URL input screen
│   │   ├── Sorcerer.tsx/.css   # Robed sorcerer with 8 head poses + idle
│   │   ├── SpellCircle.tsx/.css# 6-wedge SVG spell circle
│   │   └── WheelScene.tsx/.css # Main scene: sorcerer + circle + teaser card + stat strip
│   ├── mock/
│   │   └── visions.ts          # Per-wedge mock teasers and steps (until backend exists)
│   ├── wheel/                  # RESERVED FOR KIRO — do not hand-write
│   │   ├── angleToWedge.ts     # Pure angle→wedge math
│   │   ├── angleToWedge.test.ts# Property-based tests (fast-check)
│   │   └── useWheelAngle.ts    # React hook (mouse + touch)
│   ├── wheel-placeholder/
│   │   └── useWheelAngle.ts    # Temporary stand-in; delete once Kiro's version exists
│   ├── analysis/
│   │   └── deathScore.ts       # Deterministic death-score heuristics (Kiro-owned, optional)
│   ├── App.tsx                 # Route switch: Landing ↔ WheelScene
│   ├── index.css               # Global styles and CSS variables
│   ├── main.tsx                # React root
│   ├── usePrefersReducedMotion.ts
│   └── wheelApi.ts             # Single re-export; swap target here when wheel/ is ready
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

- `src/wheelApi.ts` is the single import point for wheel logic. Currently re-exports from `wheel-placeholder/`. Once `src/wheel/` is populated by Kiro, update this file and delete `wheel-placeholder/`.
- `src/wheel/` is owned by Kiro. Never hand-write files there.
- `src/analysis/deathScore.ts` is also Kiro-owned if the death-score spec is built.
- Mock data in `src/mock/visions.ts` is replaced by live `/api` calls once the backend is built.
- Deterministic heuristics (days dead, death score) are kept separate from LLM narrative code.
- The `.kiro/` folder must remain committed and must never appear in `.gitignore`.
