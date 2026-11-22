---
inclusion: always
---

# Product

## What it is

Dreamwalk is a Kiroween 2026 hackathon entry (Devpost, Resurrection category). The user pastes a dead GitHub repo URL and a robed sorcerer offers six possible fates for it: Revive, Modernize, Rewrite, Salvage, Reincarnate, Bury. Selecting a wedge on the spell circle generates an LLM-powered "vision" — a practical resurrection plan with concrete steps.

## Who it is for

Developers who have abandoned repositories or are deciding what to do with someone else's dead project. The experience is single-use per session: one repo URL in, one fate chosen, one vision out.

## Core user flow

1. User lands on the page and pastes a GitHub repo URL.
2. The app fetches basic repo stats (days dead, star count, last commit message) from the GitHub API.
3. The WheelScene loads: an original sorcerer floats behind a 6-wedge spell circle. Hovering or tapping a wedge shows a one-line teaser for that fate.
4. The sorcerer's head tracks the hovered wedge.
5. Clicking a wedge opens the full vision: a short LLM-generated narrative plus ordered steps.
6. The user can export the vision as markdown.

## The six fates

- **Revive** — patch it back to life as-is
- **Modernize** — upgrade the stack and dependencies
- **Rewrite** — replace the internals while keeping the contract
- **Salvage** — extract the parts worth keeping, archive the rest
- **Reincarnate** — same idea, completely new implementation
- **Bury** — archive gracefully with a final note

## Constraints

- No login required. The deployed app must be publicly accessible.
- The repo is public under MIT LICENSE.
- The `.kiro/` folder is committed and never in `.gitignore` (hackathon requirement).
- The sorcerer is an original character. No franchise names, character names, or third-party trademarks anywhere in code, copy, assets, README, or the repo.
- API keys live only on the server. The client never sees them.
