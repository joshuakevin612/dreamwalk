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
