# Implementation Plan: death-score

## Overview

Two files to create inside `src/analysis/`. No existing files are modified. Task 2 depends on Task 1.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2"] }
  ]
}
```

## Tasks

- [x] 1. Create src/analysis/deathScore.ts
- [x] 2. Create src/analysis/deathScore.test.ts

### 1. Create src/analysis/deathScore.ts

Implement the pure `deathScore` function with the exact signature from the spec.

**Files:**
- Create `src/analysis/deathScore.ts`

**Steps:**
- Import `RepoAnalysis` from `../shared/types`.
- Define internal type `Factor = { name: string; points: number }`.
- Define `EVALUATORS: Array<{ name: string; evaluate: (a: RepoAnalysis) => number }>` with five entries in this order:
  1. `'Days dead'`: `Math.round(Math.min(a.daysDead, 1095) / 1095 * 60)`
  2. `'Archived'`: `a.archived ? 20 : 0`
  3. `'Issues outnumber stars'`: `a.openIssues > a.stars && a.stars > 0 ? 10 : 0`
  4. `'No commits'`: `a.lastCommit === null ? 10 : 0`
  5. `'No README'`: `a.readmeExcerpt === null ? 10 : 0`
- Build `factors`: for each evaluator, call `evaluate(a)`, include in `factors` only if `points !== 0`.
- Compute `unclampedTotal` = sum of all points from all evaluators (all five evaluators run regardless).
- Compute `score = Math.max(0, Math.min(100, unclampedTotal))`.
- Implement `toVerdict(score)`: 0-24 -> `'Stirring'`, 25-49 -> `'Fading'`, 50-79 -> `'Dead'`, 80-100 -> `'Long dead'`.
- Export only `deathScore`. No default export.

**Acceptance criteria:**
- Matches the exact TypeScript signature in requirements §1.1.
- Passes type-check under strict mode.
- Does not modify `src/shared/types.ts`.

---

### 2. Create src/analysis/deathScore.test.ts

Write all property-based and example tests.

**Files:**
- Create `src/analysis/deathScore.test.ts`

**Steps:**
- Import `deathScore` from `./deathScore`.
- Import `RepoAnalysis` from `../shared/types`.
- Import `fc` from `fast-check` and `describe`, `it`, `expect` from `vitest`.
- Build `arbAnalysis` covering all `RepoAnalysis` fields with `daysDead >= 0`, `stars >= 0`, `forks >= 0`, `openIssues >= 0`.
- Write nine property-based tests:
  1. Property 1: Score in range.
  2. Property 2: Verdict matches score band.
  3. Property 3: Factors sum equals unclamped total.
  4. Property 4: All factors have nonzero points.
  5. Property 5: `Days dead` factor contribution equals `Math.round(Math.min(a.daysDead, 1095) / 1095 * 60)`.
  6. Property 6: Monotonic in daysDead.
  7. Property 7: Archived flag monotonicity.
  8. Property 8: Determinism.
  9. Property 9: No mutation of input.
- Write six example-based tests:
  1. `daysDead: 30` -> `score: 2`, `verdict: 'Stirring'`.
  2. `daysDead: 500` -> `score: 27`, `verdict: 'Fading'`.
  3. `daysDead: 913` -> `score: 50`, `verdict: 'Dead'`.
  4. All factors maxed -> `score: 100`, `verdict: 'Long dead'`, unclamped sum 110.
  5. `daysDead: 0, archived: true, openIssues: 5, stars: 2` -> exactly `[{ name: 'Archived', points: 20 }, { name: 'Issues outnumber stars', points: 10 }]`.
  6. Band boundaries: scores 24, 25, 50, 70, 80, 100 -> correct verdicts.

**Acceptance criteria:**
- All tests pass with `npm test`.
- No TypeScript errors.

## Notes

- Do not touch any file outside `src/analysis/`.
- `fast-check` and `vitest` are already installed.
- `src/shared/types.ts` supplies `RepoAnalysis`; import it, do not redefine it.
