---
inclusion: always
---

# Tech

## Stack

| Layer | Choice |
|---|---|
| Frontend framework | React 19 + TypeScript |
| Build tool | Vite 8 |
| Styling | Plain CSS (no UI library) |
| Visuals | SVG + canvas (plain, no library) |
| Backend | Vercel serverless functions in `/api` |
| LLM | Anthropic API |
| Testing | Vitest + fast-check (property-based) |

## Commands

- `npm run dev` — Vite dev server on port 5173
- `npm run build` — `tsc --noEmit` then `vite build`; use as the type-check
- `npm test` — Vitest single run
- Single file: `npx vitest run src/wheel/angleToWedge.test.ts`
- Single test: append `-t "<name>"`

## Environment variables

All secrets live only in server-side environment variables. Never in client code, never committed.

| Variable | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Anthropic API access |
| `GITHUB_TOKEN` | GitHub REST API (raises rate limit) |
| `ANTHROPIC_MODEL_VISION` | Model for full wedge visions (default: `claude-sonnet-5-5`) |
| `ANTHROPIC_MODEL_TEASER` | Model for fast 6-wedge teasers (default: `claude-haiku-5-5`) |

Server code reads model names from env vars; they are never hard-coded.

## API functions (`/api`)

- `analyze` — calls GitHub REST API, returns repo stats (days dead, star count, last commit)
- `teasers` — one fast model call that returns all 6 wedge teasers at once
- `vision` — one full model call for a single selected wedge, returns JSON with narrative and steps

## Key dependencies

```json
"dependencies": { "react": "^19.3.1", "react-dom": "^19.3.1" }
"devDependencies": { "vite", "typescript", "vitest", "fast-check", "@vitejs/plugin-react" }
```

## Kiro CLI

Kiro CLI is not on PATH. Invoke as:
```
& "$env:LOCALAPPDATA\Kiro-Cli\kiro-cli.exe" ...
```
Version 3.5.0. Commands: `chat`, `agent`, `powers`, `mcp`, `crew`. The user must run `kiro-cli login` themselves.
