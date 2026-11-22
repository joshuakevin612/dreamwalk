# KIRO PLAYBOOK for Dreamwalk (Kiroween 2026)

You have never used Kiro. That is fine. Follow the steps in order. Do not skip ahead.

> Kiro's buttons may look slightly different from this guide. If you can't find something, type into Kiro's chat: "Where do I find X?"

Claude has already created the project files. You only do the Kiro steps below (about 2–3 hours total).

How to read this guide:
- Every block labelled **PASTE THIS INTO** is text you copy exactly and paste in the place named.
- "Chat" means Kiro's chat panel (the message box on the right side).

---

## 0. Install and open

1. Open your browser and go to **kiro.dev**.
2. Click **Download**. Pick the Windows version.
3. Run the downloaded installer. Click Next / Install until it finishes. Launch Kiro.
4. Kiro asks you to sign in. Pick one: **GitHub**, **Google**, or **AWS Builder ID**. Your browser opens; log in and allow it. Pick the same GitHub account you will use for the hackathon if you can.
5. If Kiro asks to import VS Code settings, click **Skip** (or import, either is fine).
6. In the top menu click **File**, then **Open Folder**.
7. Go to `C:\Users\Joshua Kevin\Desktop\kirkoween`, select it, click **Select Folder**.
8. A box asks "Do you trust the authors of the files in this folder?" Click **Yes, I trust the authors**. This is your own folder, so it is safe. Trusting lets Kiro run commands and tests inside it. Without it, most things will not work.

You should now see the folder name at the top of the left file list. The project files Claude made are in it.

---

## 1. Two-minute tour

1. On the far left there is a thin bar of icons. Click the **Kiro ghost icon**. This opens the **Kiro panel**. It has four parts:
   - **Specs**: big features, planned step by step.
   - **Agent Hooks**: small automations ("when I save a file, do X").
   - **Agent Steering**: permanent rules and notes Kiro reads every time.
   - **MCP Servers**: plug-ins that give Kiro extra abilities (like fetching web pages).
2. The **chat panel** is where you talk to Kiro. It has a text box at the bottom.
3. Near the chat box you will see two modes:
   - **Vibe**: quick, casual. Say what you want, Kiro does it. Use for setup and small things.
   - **Spec**: Kiro writes a plan first (requirements, design, tasks), you approve each, then it builds. Use for real features. The judges love this.
4. Also look for **Autopilot** vs **Supervised**. **Choose Supervised.** Then Kiro shows you each change and waits for you.
5. When Kiro changes files, you see the changes with an **Accept** button (and a reject or undo option). Click **Accept** if it looks sensible. If you do not understand it, ask in chat: "Explain this change in plain words."
6. If Kiro asks permission to run a command, read it, then click **Run** / **Approve**. If it looks scary (deleting lots of files), say no and ask why.

---

## 2. Project setup

Claude has already created the project files. Kiro's job here is to run them and save them to git.

1. Open Kiro's terminal: top menu **Terminal**, then **New Terminal**.
2. Type each line below, press Enter after each one, and wait for it to finish:
   ```
   npm install
   npm run dev
   ```
3. The terminal prints a link like `http://localhost:5173`. Hold **Ctrl** and click it. A page opens in your browser. You should see the spell circle.
4. To stop it later, click in the terminal and press **Ctrl + C**.
5. In the chat, switch the mode to **Vibe**. Paste this and press Enter.

**PASTE THIS INTO: Kiro chat (Vibe mode)**
```text
Initialize git in this folder and make a first commit.
```

6. Accept and approve anything Kiro asks for.

---

## 3. Steering (Kiro's permanent memory)

Steering files are notes Kiro reads every time, so you do not repeat yourself.

**Step A: generate the basic three**
1. Click the **Kiro ghost icon**.
2. Open **Agent Steering**.
3. Click **Generate Steering Docs**.
4. Wait. Kiro creates `product.md`, `tech.md` and `structure.md` in `.kiro/steering`.

**Step B: add three more**
1. Make sure chat is in **Vibe** mode.
2. Paste this prompt.

**PASTE THIS INTO: Kiro chat (Vibe mode)**
```text
Create three steering files in .kiro/steering/. Each file must start with this front matter exactly:

---
inclusion: always
---

File 1: .kiro/steering/design-system.md
Content:
- Colors: near-black background; spell green #3CFF8F as the main accent; deep green #0B6B3A for secondary surfaces and borders; gold used sparingly, only as small sparks or highlights.
- Fonts: exactly one gothic/display serif for headings; one monospace font for data (numbers, dates, code, repo stats).
- Motion: motion only on the spell circle, the floating embers, and the sorcerer. Everything else (text, buttons, layout) is still. Respect prefers-reduced-motion by turning those animations off or making them very slow and subtle.
- Mobile: must work on phones. Tap to select a wedge (no hover on mobile). Tap targets at least 44px. No horizontal scrolling.
- Visuals are plain CSS and SVG. No heavy UI libraries.

File 2: .kiro/steering/voice.md
Content:
- The narrator has a grim, magical tone, like an old sorcerer reading a tombstone, but the actual content (steps, risks, effort) is practical and useful. Never let style make the advice vague.
- Short sentences. Dry dark humor. No emojis.
- Example line to imitate: "The repo died 612 days ago. Its last words: 'fix typo'."
- The six fates are named: Revive, Modernize, Rewrite, Salvage, Reincarnate, Bury.

File 3: .kiro/steering/architecture.md
Content:
- Stack: Vite + React + TypeScript, plain CSS, SVG for visuals; Vercel serverless functions in /api; Anthropic API; tests with Vitest + fast-check (property-based testing).
- Secrets rule: API keys live ONLY on the server in environment variables. Never in client code, never in the repo, never in chat. Env var names: ANTHROPIC_API_KEY, GITHUB_TOKEN, ANTHROPIC_MODEL_VISION=claude-sonnet-5-5, ANTHROPIC_MODEL_TEASER=claude-haiku-5-5. Server code reads model names from env vars.
- API functions in /api: analyze (GitHub REST API), teasers (one fast model call for all 6 wedges), vision (one wedge, full JSON).
- Work split: Kiro builds all logic and backend from specs. A different tool (Claude) builds the visual layer (spell-circle SVG, sorcerer art and animation, embers, sound) against the hook contract below. Do not change the contract without asking me.
- HOOK CONTRACT (copy exactly, keep verbatim):
  - Pure function: angleToWedge(dx: number, dy: number, radius: number, opts: { wedges: number; deadZoneRatio: number }): { angleDeg: number; wedgeIndex: number | null }
    Angle 0 degrees = straight up, increasing clockwise. Wedge 0 is centered at the top. Returns wedgeIndex null when distance < radius * deadZoneRatio.
  - React hook: useWheelAngle(ref: RefObject<HTMLElement>, opts?: { wedges?: number; deadZoneRatio?: number }): { angleDeg: number | null; wedgeIndex: number | null; distance: number }
    Defaults: wedges 6, deadZoneRatio 0.25. Supports mouse and touch (tap).
  - File locations: src/wheel/angleToWedge.ts and src/wheel/useWheelAngle.ts
- IP rule: the character is an original sorcerer. Never use franchise names, character names, logos or other third-party trademarks anywhere in code, text, assets, README or the repo.
- Hackathon rules: the repo is public, has an MIT LICENSE at root, the .kiro folder is at the root and is never in .gitignore, the README has setup steps, and the deployed app needs no login.
```

3. Accept the three new files.
4. In the left file list, open `.kiro` then `steering`. Click each file (all six) and skim it. If something is wrong, ask Kiro in chat to fix it.

---

## 4. First spec: wheel angle math

This is the heart of the project and a perfect first spec.

1. In chat, switch the mode to **Spec**.
2. Paste this prompt.

**PASTE THIS INTO: Kiro chat (Spec mode)**
```text
Create a spec named "wheel-angle".

Goal: the math and React hook that tell the app which of the 6 wedges of the spell circle the cursor or finger is over. A visual layer will be built on top later by another tool, so the contract must be exact.

Contract (implement exactly):
- Pure function in src/wheel/angleToWedge.ts:
  angleToWedge(dx: number, dy: number, radius: number, opts: { wedges: number; deadZoneRatio: number }): { angleDeg: number; wedgeIndex: number | null }
  Angle 0 degrees = straight up, increasing clockwise. Wedge 0 is centered at the top (so wedge 0 covers from -180/wedges to +180/wedges degrees around straight up). Returns wedgeIndex null when distance < radius * deadZoneRatio. dx is positive to the right, dy is positive downward (screen coordinates), measured from the circle center.
- React hook in src/wheel/useWheelAngle.ts:
  useWheelAngle(ref: RefObject<HTMLElement>, opts?: { wedges?: number; deadZoneRatio?: number }): { angleDeg: number | null; wedgeIndex: number | null; distance: number }
  Defaults: wedges 6, deadZoneRatio 0.25. Uses the element's center and half its width as the radius. Supports mouse movement and touch (a tap sets the wedge). Cleans up its event listeners. Returns null angle and wedge when the pointer has not been over the element yet.

Property-based tests with fast-check (plus a few plain example tests for the six wedge centers and the dead zone):
1. Every point outside the dead zone maps to exactly one wedge index in [0, wedges).
2. Every point inside the dead zone gives wedgeIndex null.
3. Rotating a point by 360/wedges degrees clockwise moves it to the next wedge (mod wedges).
4. Scaling dx and dy by a positive factor (while staying outside the dead zone) does not change the wedge.
5. angleDeg is always in [0, 360).

Tests live next to the code (src/wheel/). All tests must pass with npm test.
```

3. Kiro now works in **three phases**. Each makes a file in `.kiro/specs/wheel-angle/`:
   1. **requirements.md**: what the feature must do. Read it. If good, click the approve / **Move to design** button.
   2. **design.md**: how it will be built. Read it. If good, approve / **Move to tasks**.
   3. **tasks.md**: a checklist of small coding jobs.
4. If you do not understand something, ask in chat. If something looks wrong, type what to change and Kiro rewrites it.
5. Open `.kiro/specs/wheel-angle/tasks.md` in the file list.
6. Above each task you see **Start task**. Click it for the **first** task. Kiro writes code. Accept the changes. Wait until the task is marked done.
7. Repeat for each task, in order, top to bottom.
8. When all are done, in the Kiro terminal run:
   ```
   npm test
   ```
9. You want to see green passing tests and no red failures. If something fails, paste the error into chat and say "Please fix this."
10. Commit: tell Kiro "commit my changes with a clear message."

When all tasks are done and `npm test` is green, tell Claude: 'wheel-angle spec done'. Claude will remove the temporary placeholder and plug in Kiro's version.

---

## 5. First hooks (automations)

Hooks run by themselves when something happens.

1. Click the **Kiro ghost icon**, then open **Agent Hooks**.
2. Click the **+** button to make a new hook.
3. Kiro asks you to describe the hook in words. Paste the first one.

**PASTE THIS INTO: Agent Hooks, new hook description box (hook a)**
```text
When any .ts or .tsx file inside the src folder is saved, run the type-check with "npx tsc --noEmit" and run the linter, then fix any problems found. Keep the fixes small and do not change what the code does.
```

4. Review what Kiro proposes and confirm / create the hook.
5. Click **+** again and paste the second one.

**PASTE THIS INTO: Agent Hooks, new hook description box (hook b)**
```text
When any file inside src/wheel changes, run "npx vitest run src/wheel" and report any failing tests, explaining in plain words what broke.
```

6. Confirm. Hooks are saved as files in **.kiro/hooks/**. Those files are part of your hackathon proof, so commit them.
7. Test it: open a file in `src/wheel`, add a blank line, save (Ctrl + S). Watch Kiro react.

---

## 6. MCP (extra abilities for Kiro)

1. Install **uv** (a small tool MCP servers need). Open PowerShell (Start menu, type PowerShell) and paste this official installer from astral.sh:

**PASTE THIS INTO: Windows PowerShell**
```text
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
```

2. Close Kiro completely and open it again.
3. Open (or create) `.kiro/settings/mcp.json` in your project and replace its contents with:

**PASTE THIS INTO: .kiro/settings/mcp.json**
```text
{"mcpServers":{"fetch":{"command":"uvx","args":["mcp-server-fetch"],"disabled":false,"autoApprove":[]}}}
```

4. Use it: pick a real dead repo, then ask Kiro in chat:

**PASTE THIS INTO: Kiro chat (Vibe mode)**
```text
Using the fetch tool, fetch the GitHub API page for a real abandoned repository (for example https://api.github.com/repos/OWNER/REPO, replace OWNER/REPO with a real old repo I give you) and show me the raw fields. Then compare them with what our /api/analyze function returns for the same repo and point out any differences.
```

---

## 7. Second spec: death score (OPTIONAL)

Skip this if you are short on time. It is a second feature built the same way as section 4.

1. In chat, switch the mode to **Spec**.
2. Paste this prompt.

**PASTE THIS INTO: Kiro chat (Spec mode)**
```text
Create a spec named "death-score".

Goal: a pure function that gives a repo a deterministic "death score" from 0 to 100. Plain code only: no network calls, no AI model, no random numbers. It lives in src/analysis/deathScore.ts.

Contract (implement exactly):
deathScore(input: { daysDead: number; outdatedDeps: number; totalDeps: number; openIssues: number; archived: boolean }): number
It returns an integer from 0 to 100.

Property-based tests with fast-check:
1. The result is always an integer from 0 to 100.
2. The result never decreases when daysDead increases (all other inputs fixed).
3. The result never decreases when outdatedDeps increases (all other inputs fixed).
4. archived=true never gives a lower score than archived=false (all other inputs fixed).

Tests live next to the code (src/analysis/). All tests must pass with npm test.
```

3. Approve the requirements, design and tasks. Then click **Start task** on each task, in order, as in section 4.
4. When all tasks are done and `npm test` is green, tell Claude: 'death-score spec done'.

---

## 8. Put it on GitHub

1. In Kiro, open the terminal: **Terminal**, then **New Terminal**.
2. Type this and press Enter:
   ```
   gh auth login
   ```
3. Use the arrow keys and Enter to choose:
   - What account? **GitHub.com**
   - Preferred protocol? **HTTPS**
   - Authenticate Git with your GitHub credentials? **Yes**
   - How would you like to authenticate? **Login with a web browser**
4. It shows a one-time code. Copy it, press Enter, paste the code in the browser page that opens, and click Authorize.
5. Now create the public repo and upload your code:
   ```
   gh repo create dreamwalk --public --source . --push
   ```
6. Open the repo on github.com. Check that:
   - the **LICENSE** shows as "MIT license" in the **About** section on the right,
   - the **.kiro** folder is visible in the file list,
   - no `.env` file is there.
7. If `.kiro` is missing, tell Kiro: "My .kiro folder is not on GitHub. Check .gitignore and fix it."

---

## 9. Golden habits

1. **Commit after each finished step.** Tell Kiro: "commit my changes with a clear message."
2. **After every session write 3 lines in KIRO_LOG.md**: what you asked, what happened, what you learned. This becomes your Devpost write-up.
3. **Never paste API keys into chat or code.** Keys go only in Vercel settings and your local `.env`.
4. **If Kiro gets stuck in a loop** (same error again and again), press the stop button, then start a **fresh chat**. Tell it what you were doing and paste the last error.
5. Always read before you Accept. If unsure, ask: "Explain this change in plain words."
6. Keep `.kiro` in git. Never add it to `.gitignore`.
7. Never write franchise or brand names in the project. The character is an original sorcerer.
