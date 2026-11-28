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

### Kiro IDE vs Kiro CLI
Which did I use, for what, and why? Did I try the CLI at all? What was better in each?

### Custom agents
Did I create any custom agent? What job did it do, and what changed because of it?

### Agent hooks
Which hooks did I build (see .kiro/hooks/)? What triggered them, and what did they catch or save me?

### Spec-driven development vs vibe coding
Which parts did I build with specs and which with vibe chat? What did the requirements, design and tasks files give me that a quick prompt would not?

### Steering docs
Which steering files did I write (product, tech, structure, design-system, voice, architecture)? How did they change Kiro's output?

### MCP
Which MCP server(s) did I connect (fetch via uv)? What did I do with it, and did it help?

### Property-based testing
Which properties did I test with fast-check (wheel angles, deathScore, validator, export round trip)? Did any test find a bug I would have missed?

### Kiro powers
Did I use any Kiro power? Which one, and what did it add?

---

## Other tools used
Note honestly that the visual layer (spell-circle SVG, sorcerer art and animation, embers, sound) was built with Claude, against the hook contract in the architecture steering file, while Kiro built the logic, backend and tests from specs. Mention any other tool (Vercel, GitHub CLI, etc.) too.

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
