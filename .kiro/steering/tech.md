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
| LLM | Groq free tier (`groq-sdk`), model `openai/gpt-oss-120b` |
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
| `GROQ_API_KEY` | Groq API key (free tier, console.groq.com) |
| `GITHUB_TOKEN` | GitHub REST API (optional, raises rate limit) |
| `GROQ_MODEL_VISION` | Model for full wedge visions (default: `openai/gpt-oss-120b`) |
| `GROQ_MODEL_TEASER` | Model for fast 6-wedge teasers (default: `openai/gpt-oss-120b`) |

Server code reads model names from env vars; they are never hard-coded.

## API functions (`/api`)

- `analyze` — calls GitHub REST API, returns repo stats (days dead, star count, last commit)
- `teasers` — one Groq call (`reasoning_effort: low`) that returns all 6 wedge teasers as JSON validated by zod
- `vision` — one Groq call (`reasoning_effort: medium`) for a single selected wedge, returns JSON with opening, steps, risks, and effort estimate

## Key dependencies

```json
"dependencies": {
  "groq-sdk": "^1.6.0",
  "react": "^19.3.1",
  "react-dom": "^19.3.1",
  "zod": "^4.6.7"
}
"devDependencies": {
  "vite": "^8.3.8",
  "typescript": "^7.0.2",
  "vitest": "^5.1.1",
  "fast-check": "^4.11.0",
  "@vitejs/plugin-react": "^6.3.0"
}
```

## Kiro CLI

Kiro CLI is on PATH as `kiro-cli` (also at `$env:LOCALAPPDATA\Kiro-Cli\kiro-cli.exe`).
Version 3.7.0. Commands: `chat`, `agent`, `powers`, `mcp`, `crew`. The user must run `kiro-cli login` themselves.
