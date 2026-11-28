# KIRO LOG for Dreamwalk

Fill in an entry after every Kiro session (3 lines is enough). At the end, copy the answers from the headings below into the Devpost "how Kiro was used" write-up. Be specific: name the files, specs and hooks you actually made.

---

## Session entries (copy this template for each session)

### Entry: YYYY-MM-DD
- **Date:**
- **What I asked Kiro:**
- **Which feature:** (spec / hook / steering / vibe / MCP / PBT)
- **What happened:**
- **What I changed or learned:**

### Entry: 2026-11-22 (run by Claude through Kiro CLI)
- **Date:** 2026-11-22
- **What I asked Kiro:** Claude ran Kiro CLI v3.5.0 headless (`kiro-cli chat --no-interactive`), with the prompts from KIRO_PLAYBOOK.md sections 3 and 4. Kiro could read and write files but not run shell commands, so Claude ran the tests and sent the results back to Kiro.
- **Which feature:** steering (6 docs), spec mode (`--mode spec`) for the wheel-angle spec, property-based tests with fast-check.
- **What happened:** Kiro wrote `.kiro/steering/*.md`, then `.kiro/specs/wheel-angle/` (requirements, design, tasks), `src/wheel/angleToWedge.ts`, `useWheelAngle.ts`, and the tests. The first test run failed because fast-check v4 rejects `fc.float` bounds that are not 32-bit floats. Kiro got the error (`--resume`) and switched to `fc.double`. All 7 tests then passed (5 properties plus 2 example tests).
- **What I changed or learned:** Claude pointed `src/wheelApi.ts` at Kiro's code and deleted the placeholder. Claude did not edit Kiro's files.

---

## Judges' questions

Drafted by Claude from what is in the repo and this log. Lines marked **[you]** need your own answer.

### Kiro IDE vs Kiro CLI
All Kiro work so far ran through **Kiro CLI** (v3.5.0, then v3.7.0), headless, driven by Claude Code: the prompt went in on stdin, with only `fs_read,fs_write` trusted. Claude ran the tests and sent failures back with `--resume`. Spec mode (`--mode spec`) wrote requirements, design and tasks well. It could not execute tasks headless, because that needs the IDE's Tasks panel, so implementation ran in normal mode with `--resume`. Throttling ("too many requests") and hangs happened on one run and were handled by retrying. **[you]** Add anything you did in the Kiro IDE.

### Custom agents
None. `.kiro/agents/` is empty.

### Agent hooks
None. There is no `.kiro/hooks/` folder.

### Spec-driven development vs vibe coding
- **Specs:** `wheel-angle` (pointer position to wedge index; the contract the whole UI depends on) and `death-score` (a deterministic 0–100 score with verdict bands).
- **Normal-mode ("vibe") prompts:** the steering-doc update after the provider switch.
- **Everything else** (visuals, `/api` backend, integration, export) was built by Claude Code, not Kiro.
- **What the spec format gave:**
  - Exact signatures that the UI and backend could code against before the code existed.
  - Numbered worked examples. These exposed a real contradiction: example 7.2 (365 days, "Fading") disagreed with the band rule (a score of 20 is "Stirring"). It was caught by checking the examples against the math, and Kiro fixed it in a second pass.

### Steering docs
Six files in `.kiro/steering/`: `product`, `tech`, `structure`, `design-system`, `voice`, `architecture`.
- `voice.md` defined the narrator rules: short sentences, no "I", no exclamation marks, numbers over impressions. The LLM system prompt in `api/_lib/prompts.ts` restates them.
- `architecture.md` fixed the hook contract (`angleToWedge`, `useWheelAngle`) that Kiro implemented and the UI consumes.
- Kiro updated `architecture.md`, `tech.md` and `structure.md` itself on 2026-11-28, when the LLM provider moved from Anthropic to Groq and the work split had changed.

### MCP
None configured in this repo.

### Property-based testing
fast-check, in `src/wheel/angleToWedge.test.ts` and `src/analysis/deathScore.test.ts`.
- **Wheel:** properties over random pointer positions, including rotational adjacency.
  - The rotational-adjacency property **fails intermittently**, with counterexample `[3, 0.01, 10, 2.999999999999993]`. That's a real floating-point edge case exactly on a wedge boundary, the kind of bug example tests miss. It is not fixed yet.
  - The first run also failed because fast-check v4 rejects non-32-bit `fc.float` bounds; Kiro switched to `fc.double`.
- **Death score:** score always an integer in [0, 100]; verdict always matches its band; monotonic in days dead (saturating at 1095); archiving never lowers the score; deterministic under repetition. Plus the spec's worked examples and the band boundaries.

### Kiro powers
None used.

---

## Other tools used
- **Claude Code** (Claude Opus as lead, with Sonnet subagents) built the visual layer, the `/api` backend, the front-end integration and the markdown export. It also ran Kiro CLI headless and verified every Kiro result by running the tests itself. It never hand-edited Kiro-owned files (`.kiro/`, `src/wheel/`, `src/analysis/`).
- **Groq** (free tier, `openai/gpt-oss-120b`) generates the teasers and visions. The deterministic stats and death score never come from the model, and a guard retries if the model invents numbers.
- **GitHub REST API** for repo facts.
- **Vercel** for hosting and the serverless functions.
- **GitHub CLI** to create the repo.
- **Blender**, plus Python scripts in `scripts/`, rendered the chamber's light plates. Pillow, numpy and scipy cut out the sorcerer images.
- **Art:** the sorcerer images are original and user-generated.

---

## Session note: death-score spec (2026-11-28)
- Claude ran Kiro CLI headless (`kiro-cli chat --v3 --mode spec --no-interactive --trust-tools=fs_read,fs_write`) with a prompt describing a pure `deathScore(analysis, now)` function. Kiro wrote `.kiro/specs/death-score/` (requirements, design, tasks).
- Spec mode could not run the tasks headless (it needs the IDE Tasks panel), so Claude resumed the session in normal mode (`--resume`) and asked Kiro to implement tasks.md. Kiro wrote `src/analysis/deathScore.ts` and `src/analysis/deathScore.test.ts` (5 fast-check properties, 6 examples).
- Kiro caught an error in its own requirements: the example `daysDead: 365 -> Fading` was arithmetically wrong (score 20 = Stirring); the test uses the correct verdict. (Correction: Kiro fixed the test but left requirements.md example 7.2 wrong. It was fixed in the second pass below.)
- Claude ran `npx vitest run src/analysis`: 11/11 passed. Claude did not edit Kiro's files.

### Entry: 2026-11-28 (second death-score pass, run by Claude Code via a subagent through Kiro CLI)
- **What I asked Kiro:** Claude Code (through a subagent) ran Kiro CLI headless (`kiro-cli chat --no-interactive --v3 --mode spec --trust-tools=fs_read,fs_write`, prompt on stdin). Prompt gist: fix requirements example 7.2 (it said `daysDead: 365` is "Fading", but the score is 20, which is Stirring; use `daysDead: 500`, score 27), check the other examples' arithmetic, review design.md and tasks.md, make `src/analysis/deathScore.ts` and `deathScore.test.ts` match the requirements (fast-check properties from section 6, examples from section 7), use short human-readable factor names for the UI, and mark the tasks done.
- **What happened:** The first run wrote the code, tests and tasks.md, but it replied with instructions for me to apply some edits (including the 7.2 fix and factor renames) instead of writing them. I did not apply them. I resumed the session (`--resume`) and told Kiro to write the files itself. The first resume hit a Kiro "too many requests" throttle in a sub-agent and then hung twice, so I killed it and retried; the third resume succeeded.
- **Result:** Kiro fixed 7.2 in requirements.md (500 days, score 27, Fading), renamed the factors to "Days dead", "Archived", "Issues outnumber stars", "No commits" and "No README", added the missing properties to the tests, and updated design.md and tasks.md. Both tasks are marked done.
- **Rounds:** 1 initial prompt and 1 follow-up prompt (retried 3 times because of the throttle). There were no test-failure fix rounds.
- **Verification (run by Claude):** `npx vitest run src/analysis` gives 15/15 passing. `npm run build` (tsc and vite) passes.
- Claude did not edit anything under `.kiro/` or `src/analysis/`.

### Entry: 2026-11-28 (steering update, run by Claude Code via a subagent through Kiro CLI)
- **What I asked Kiro:** Claude Code (through a subagent) ran Kiro CLI headless (`kiro-cli chat --no-interactive --trust-tools=fs_read,fs_write`, normal mode, prompt on stdin). The prompt said the LLM provider moved from Anthropic to Groq (`groq-sdk`, `openai/gpt-oss-120b`, zod-validated JSON), that the work split was out of date (Kiro wrote the steering docs, the wheel-angle and death-score specs, code and tests; Claude Code built the visual layer, the `/api` backend, front-end integration and markdown export), that analyze feeds `deathScore` into the prompts with a numbers guard that retries, and to scan all steering docs for other stale facts. It told Kiro to confirm each fact against the code.
- **What happened:** Kiro read the code and edited the files itself on the first run. There was no throttling and no retry.
- **Result:** Kiro updated `architecture.md` (stack, secrets table, API functions, numbers guard, work split), `tech.md` (provider, env vars, dependencies, Kiro CLI version) and `structure.md` (current file tree, removed the placeholder and stale notes). `design-system.md` was checked and left unchanged. The hook contract, IP rule and voice rules were not touched.
- **Verification (run by Claude):** Claude read the diff and checked the new file tree, the 503 behaviour and the retry logic against the code. Claude did not edit anything under `.kiro/`.
