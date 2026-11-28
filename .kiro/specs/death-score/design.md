# Design Document

## Overview

One file in `src/analysis/`: a pure function (`deathScore`) that rates how dead a GitHub repository is. It takes a `RepoAnalysis` object and a caller-supplied reference date, then returns an integer score in [0, 100], a verdict string, and a list of the nonzero scoring factors. No network calls, no LLM, no side effects. A test file (`deathScore.test.ts`) covers it with property-based and example tests.

## Architecture

### File layout

```
src/analysis/
  deathScore.ts        — pure scoring function, no React
  deathScore.test.ts   — Vitest + fast-check tests
```

No other files are created or modified. `src/shared/types.ts` supplies `RepoAnalysis` and is imported, not changed.

### deathScore — pure function

**Factor evaluators**

An internal array of evaluator objects keeps each factor's logic isolated. The main function folds over that array to build the `factors` list and the unclamped total:

```ts
interface Evaluator {
  name: string
  evaluate: (a: RepoAnalysis) => number
}

const EVALUATORS: Evaluator[] = [
  {
    name: 'Days dead',
    evaluate: (a) => Math.round(Math.min(a.daysDead, 1095) / 1095 * 60),
  },
  {
    name: 'Archived',
    evaluate: (a) => (a.archived ? 20 : 0),
  },
  {
    name: 'Issues outnumber stars',
    evaluate: (a) => (a.openIssues > a.stars && a.stars > 0 ? 10 : 0),
  },
  {
    name: 'No commits',
    evaluate: (a) => (a.lastCommit === null ? 10 : 0),
  },
  {
    name: 'No README',
    evaluate: (a) => (a.readmeExcerpt === null ? 10 : 0),
  },
]
```

**Score computation**

```ts
const rawFactors = EVALUATORS.map(({ name, evaluate }) => ({
  name,
  points: evaluate(a),
}))

const unclampedTotal = rawFactors.reduce((sum, f) => sum + f.points, 0)
const score = Math.max(0, Math.min(100, unclampedTotal))

const factors = rawFactors.filter((f) => f.points !== 0)
```

`now` is accepted in the signature for determinism and future-proofing; no current evaluator reads it.

**Verdict mapping**

```ts
function toVerdict(score: number): 'Stirring' | 'Fading' | 'Dead' | 'Long dead' {
  if (score <= 24) return 'Stirring'
  if (score <= 49) return 'Fading'
  if (score <= 79) return 'Dead'
  return 'Long dead'
}
```

## Components and Interfaces

### deathScore

Pure exported function. Imports `RepoAnalysis` from `src/shared/types.ts`. No other imports.

```ts
export function deathScore(
  a: RepoAnalysis,
  now: Date
): {
  score: number
  verdict: 'Stirring' | 'Fading' | 'Dead' | 'Long dead'
  factors: { name: string; points: number }[]
}
```

---

## Component Interactions

`deathScore` has no runtime dependencies beyond `src/shared/types.ts`. It is a leaf in the dependency graph. The `WheelScene` component or any future UI panel can import and call it after the GitHub analysis completes; no wiring changes are required in this spec.

## Data Models

```ts
// Input — imported from src/shared/types.ts, not redefined here
interface RepoAnalysis {
  daysDead: number       // whole days since last commit
  archived: boolean
  openIssues: number
  stars: number
  lastCommit: { message: string; date: string; author: string | null } | null
  readmeExcerpt: string | null
  // ...other fields (owner, url, etc.) — not read by deathScore
}

// Output
interface DeathScoreResult {
  score: number                        // integer in [0, 100]
  verdict: 'Stirring' | 'Fading' | 'Dead' | 'Long dead'
  factors: { name: string; points: number }[]  // only nonzero contributors
}
```

**Factor name registry** (human-readable; shown in the UI):

| Name | Condition | Points |
|---|---|---|
| `Days dead` | always | 0-60 |
| `Archived` | `a.archived === true` | 20 |
| `Issues outnumber stars` | `a.openIssues > a.stars && a.stars > 0` | 10 |
| `No commits` | `a.lastCommit === null` | 10 |
| `No README` | `a.readmeExcerpt === null` | 10 |

Maximum unclamped total: 110. Score is always clamped to [0, 100].

## Error Handling

- **Negative `daysDead`**: The formula `Math.min(a.daysDead, 1095) / 1095 * 60` produces a negative value. `Math.round` preserves the sign; the subsequent clamp to [0, 100] brings it to 0. No guard needed.
- **Non-integer `daysDead`**: `Math.round` normalises to an integer.
- **`stars === 0` with `openIssues > 0`**: The guard `stars > 0` prevents false positives; the open-issues factor correctly returns 0.
- **`now` unused**: The parameter is accepted and ignored. No `Date.now()` or `new Date()` is ever called inside the function.

## Testing Strategy

Tests live in `src/analysis/deathScore.test.ts` and run via `npm test` (Vitest).

### Property-based tests (fast-check)

Each property test runs a minimum of 100 iterations. fast-check is already in `devDependencies`.

**Properties covered:**

1. **Score in range** — `score` is a finite integer in [0, 100] with no fractional part.
2. **Verdict matches score band** — `verdict` matches the band that owns `score`.
3. **Factors sum equals unclamped total** — `sum(factors[i].points)` equals the unclamped total; if <= 100, `score === sum`; if > 100, `score === 100`.
4. **All factors have nonzero points** — no entry in `factors` has `points === 0`.
5. **Days dead factor follows formula** — the contribution attributed to `Days dead` equals `Math.round(Math.min(a.daysDead, 1095) / 1095 * 60)`.
6. **Monotonic in daysDead** — given two analyses identical except the second has a larger `daysDead`, the second `score` is >= the first.
7. **Archived flag monotonicity** — the version with `archived: true` returns a `score` >= the version with `archived: false`.
8. **Determinism** — calling `deathScore` twice with the same arguments returns identical results.
9. **No mutation of input** — the `RepoAnalysis` object is structurally unchanged after the call.

### Example tests

- **Stirring**: `daysDead: 30` -> `score: 2`, `verdict: 'Stirring'`.
- **Fading**: `daysDead: 500` -> `score: 27`, `verdict: 'Fading'`.
- **Dead**: `daysDead: 913` -> `score: 50`, `verdict: 'Dead'`.
- **Long dead**: all five factors -> `score: 100`, unclamped sum 110.
- **Factors list accuracy**: `daysDead: 0, archived: true, openIssues: 5, stars: 2` -> `[{ name: 'Archived', points: 20 }, { name: 'Issues outnumber stars', points: 10 }]`.
- **Band boundaries**: scores 24, 25, 50, 70, 80, 100 -> correct verdicts.

## Correctness Properties

### Property 1: Score in range

*For any* `RepoAnalysis` with non-negative `daysDead`, `stars`, `forks`, and `openIssues`, and any `Date`, `deathScore` returns a `score` that is a finite integer with no fractional part and whose value lies in the closed interval [0, 100].

**Validates: Requirements 2.1, 2.2, 6.1**

---

### Property 2: Verdict matches score band

*For any* valid `RepoAnalysis` and `Date`, the returned `verdict` is exactly `'Stirring'` when `score` is in [0, 24], `'Fading'` when `score` is in [25, 49], `'Dead'` when `score` is in [50, 79], and `'Long dead'` when `score` is in [80, 100].

**Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.5, 6.2**

---

### Property 3: Factors sum equals unclamped total

*For any* valid `RepoAnalysis` and `Date`, the arithmetic sum of all `factors[i].points` values equals the unclamped pre-clamp total; when that sum is <= 100 the returned `score` equals the sum, and when the sum exceeds 100 the returned `score` is exactly 100.

**Validates: Requirements 2.3**

---

### Property 4: All factors have nonzero points

*For any* valid `RepoAnalysis` and `Date`, every entry in the returned `factors` array has a `points` value that is strictly nonzero; factors whose formula evaluates to zero are absent from the array.

**Validates: Requirements 3.4, 3.6, 3.9**

---

### Property 5: Days dead factor follows formula

*For any* `RepoAnalysis` with `daysDead >= 0` and `Date`, the contribution attributed to the `Days dead` factor equals `Math.round(Math.min(a.daysDead, 1095) / 1095 * 60)`, an integer in [0, 60].

**Validates: Requirements 3.1, 3.2**

---

### Property 6: Monotonic in daysDead

*For any* two `RepoAnalysis` values identical in every field except that the second has a strictly larger `daysDead`, calling `deathScore` on each with the same `Date` returns a `score` for the second that is >= the `score` for the first; when both `daysDead` values are >= 1095, both scores are equal.

**Validates: Requirements 3.1, 6.3**

---

### Property 7: Archived flag monotonicity

*For any* `RepoAnalysis` and `Date`, the version with `archived: true` returns a `score` >= the version with `archived: false` and all other fields identical.

**Validates: Requirements 3.3, 6.4**

---

### Property 8: Determinism

*For any* `RepoAnalysis` and `Date`, calling `deathScore` twice with structurally equal arguments returns identical `score`, identical `verdict`, and a `factors` array identical in length, element order, `name`, and `points`.

**Validates: Requirements 5.1, 6.5**

---

### Property 9: No mutation of input

*For any* `RepoAnalysis` and `Date`, the `RepoAnalysis` object passed to `deathScore` is structurally unchanged after the call completes; no field is added, removed, or reassigned.

**Validates: Requirements 5.3**
