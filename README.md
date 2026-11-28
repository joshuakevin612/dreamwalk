# Dreamwalk

Every dead repo has a last word. The sorcerer reads it aloud and names six ways it could go.

Dreamwalk is an entry for Kiroween 2026 (Devpost, Resurrection category). Paste the URL of an abandoned GitHub repo. A robed sorcerer wakes behind a green spell circle and offers six fates for it.

- Live demo: https://dreamwalk-murex.vercel.app (no login)
- Repo: https://github.com/joshuakevin612/dreamwalk

## What it does

1. Paste a public GitHub repo URL.
2. The sorcerer wakes behind a spell circle with six wedges: **Revive**, **Modernize**, **Rewrite**, **Salvage**, **Reincarnate**, **Bury**.
3. His head turns toward the wedge you hover.
4. The HUD shows real stats from GitHub (days dead, stars, last commit) and a deterministic death score with a verdict: Stirring, Fading, Dead or Long dead.
5. Hovering a wedge shows a short AI teaser for that fate.
6. Clicking a wedge shows the full vision: an opening, ordered steps, risks and effort. Export it as markdown.

Arrow keys move between wedges. On mobile, tap a wedge. Reduced motion is honored.

## How it works

```
repo URL
  -> /api/analyze   GitHub REST API, deterministic, no AI
  -> src/analysis/deathScore.ts   pure function: score + verdict
  -> /api/teasers   one-line teaser per fate
  -> /api/vision    full plan for the chosen fate
```

- `/api/analyze` fetches repo facts from the GitHub REST API. No AI is involved, so the numbers are real.
- `src/analysis/deathScore.ts` is a pure function. It was written by Kiro from a spec and is property-tested.
- `/api/teasers` and `/api/vision` call Groq's free tier with `openai/gpt-oss-120b`. Output follows a JSON schema and is validated with zod.
- A guard retries the call if the model invents numbers that are not in the repo data.
- README text from the target repo is treated as untrusted data, not as instructions.
- API keys stay on the server. The browser never sees them.
- Without a Groq key, the app falls back to built-in sample text, so it never dead-ends.

## Run it locally

You need a recent Node LTS (20.19 or newer).

```bash
npm install
cp .env.example .env
```

Open `.env` and fill it in:

```
GROQ_API_KEY=       # free at console.groq.com
GITHUB_TOKEN=       # optional
```

`GITHUB_TOKEN` is optional. Use a fine-grained token with read-only access to public repos. It avoids GitHub's limit of 60 unauthenticated requests per hour.

Windows tip: make sure the file is named `.env`, not `.env.txt`.

```bash
npm run dev     # Vite dev server; a dev plugin serves the /api functions locally
npm test        # Vitest, including the property-based tests
npm run build   # type check (tsc --noEmit) then production build
```

## Deploy

Import the repo in Vercel and add the same environment variables. Vercel detects Vite and the `/api` functions on its own.

## Project layout

```
api/                   serverless functions: analyze, teasers, vision
api/_lib/              GitHub fetching, LLM calls, prompts, number guard
src/analysis/          death score (Kiro, from a spec)
src/wheel/             pointer angle to wedge math (Kiro, from a spec)
src/components/chamber/  the rendered scene: room, candles, haze, sorcerer
src/shared/types.ts    types shared by client and server
src/export/            markdown export
.kiro/                 steering docs and specs
```

## Built with Kiro

The `.kiro/` folder is committed at the repo root.

- Steering docs in `.kiro/steering/` set the product, voice, design and architecture rules.
- Two specs in `.kiro/specs/`: `wheel-angle` (pointer angle to wedge math) and `death-score`. Both have property-based tests written with fast-check.
- The specs were run through Kiro CLI.
- Claude Code built the visual layer, the backend and the integration.

See [KIRO_LOG.md](KIRO_LOG.md) for the detailed, honest log of what each tool did.

## Credits and license

The sorcerer images are original, user-generated artwork.

Released under the MIT license. See [LICENSE](LICENSE).
