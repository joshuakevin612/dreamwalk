# Requirements Document

## Introduction

The death-score feature provides a pure, deterministic TypeScript function (`deathScore`) in `src/analysis/deathScore.ts` that rates how dead a GitHub repository is. It takes a `RepoAnalysis` object and a reference date, then returns an integer score from 0 to 100, a verdict string, and a list of the factors that contributed points. No network calls, no LLM, no side effects.

## Glossary

- **DeathScore**: The exported function described in this document.
- **RepoAnalysis**: The input type imported from `src/shared/types.ts`. Not modified by this feature.
- **Score**: An integer in [0, 100]. Higher means more dead.
- **Verdict**: One of four named bands derived from the score: `'Stirring'`, `'Fading'`, `'Dead'`, `'Long dead'`.
- **Factor**: A named contributor with an integer point value. Only factors with nonzero points appear in the output list.
- **Unclamped total**: The raw sum of all factor points before clamping to [0, 100].
- **now**: The reference `Date` passed by the caller. DeathScore does not read the system clock.

## Requirements

### 1. Function signature

#### 1.1 Exact export signature

WHEN `deathScore` is imported from `src/analysis/deathScore.ts`,
THEN its TypeScript signature is exactly:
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
where `score` is a finite number, `verdict` is one of the four string literals, and `factors` is an array of zero or more objects each containing a non-empty `name` string and a finite `points` number.

#### 1.2 Input type source

WHEN `deathScore` references `RepoAnalysis`,
THEN it imports that type from `src/shared/types.ts` and does not redefine, alias, or structurally duplicate it within `src/analysis/deathScore.ts`.

---

### 2. Score calculation

#### 2.1 Score range and type

GIVEN any `RepoAnalysis` where `daysDead >= 0`, `stars >= 0`, `forks >= 0`, `openIssues >= 0`, and `now` is any valid `Date`,
WHEN `deathScore` is called,
THEN `score` is an integer with no fractional part and its value is in the closed interval [0, 100].

#### 2.2 Clamping formula

THE `deathScore` function SHALL apply clamping as `Math.max(0, Math.min(100, unclampedTotal))`, such that a sum below 0 produces `score = 0`, a sum above 100 produces `score = 100`, and a sum of exactly 0 or exactly 100 is returned unchanged.

#### 2.3 Factors sum equals unclamped total

GIVEN the `factors` array returned by `deathScore`,
WHEN each entry's `points` value is summed,
THEN that sum equals the unclamped total used before clamping; if clamping was applied, `score` differs from that sum, and if no clamping was applied, `score` equals that sum.

---

### 3. Scoring factors

#### 3.1 Days-dead factor

GIVEN a `RepoAnalysis` with `daysDead` days since the last commit,
WHEN `deathScore` is called,
THEN the days-dead factor contributes `Math.round(Math.min(a.daysDead, 1095) / 1095 * 60)` points, an integer in [0, 60].

#### 3.2 Days-dead saturation

GIVEN a `RepoAnalysis` where `daysDead` is 1095 or greater,
WHEN `deathScore` is called,
THEN the days-dead factor contributes exactly 60 points.

#### 3.3 Archived flag factor

GIVEN a `RepoAnalysis` where `archived` is `true`,
WHEN `deathScore` is called,
THEN the archived factor contributes 20 points.

#### 3.4 Archived flag absent

GIVEN a `RepoAnalysis` where `archived` is `false`,
WHEN `deathScore` is called,
THEN the archived factor contributes 0 points and does not appear in `factors`.

#### 3.5 Open-issues factor

GIVEN a `RepoAnalysis` where `openIssues > stars` and `stars > 0`,
WHEN `deathScore` is called,
THEN the open-issues factor contributes 10 points.

#### 3.6 Open-issues factor absent

GIVEN a `RepoAnalysis` where `openIssues <= stars` or `stars === 0`,
WHEN `deathScore` is called,
THEN the open-issues factor contributes 0 points and does not appear in `factors`.

#### 3.7 No-commit factor

GIVEN a `RepoAnalysis` where `lastCommit` is `null`,
WHEN `deathScore` is called,
THEN the no-commit factor contributes 10 points.

#### 3.8 No-README factor

GIVEN a `RepoAnalysis` where `readmeExcerpt` is `null`,
WHEN `deathScore` is called,
THEN the no-README factor contributes 10 points.

#### 3.9 Factors list contents

GIVEN the factors returned by `deathScore`,
WHEN inspected,
THEN every entry has a nonzero `points` value and factors with zero contribution are omitted.

---

### 4. Verdict bands

#### 4.1 Stirring verdict

GIVEN a `score` in [0, 24],
WHEN `deathScore` is called,
THEN `verdict` is `'Stirring'`.

#### 4.2 Fading verdict

GIVEN a `score` in [25, 49],
WHEN `deathScore` is called,
THEN `verdict` is `'Fading'`.

#### 4.3 Dead verdict

GIVEN a `score` in [50, 79],
WHEN `deathScore` is called,
THEN `verdict` is `'Dead'`.

#### 4.4 Long-dead verdict

GIVEN a `score` in [80, 100],
WHEN `deathScore` is called,
THEN `verdict` is `'Long dead'`.

#### 4.5 Verdict covers all scores

GIVEN any integer `score` in [0, 100],
WHEN `deathScore` is called,
THEN `verdict` is exactly one of `'Stirring'`, `'Fading'`, `'Dead'`, or `'Long dead'`.

#### 4.6 Verdict at band boundaries

GIVEN a `score` equal to 0, 24, 25, 49, 50, 79, 80, or 100,
WHEN `deathScore` is called,
THEN `verdict` matches the band that owns that boundary: 0 and 24 -> `'Stirring'`, 25 and 49 -> `'Fading'`, 50 and 79 -> `'Dead'`, 80 and 100 -> `'Long dead'`.

---

### 5. Purity and determinism

#### 5.1 Determinism

GIVEN two calls to `deathScore` where both receive a `now` argument representing the same instant and both receive `RepoAnalysis` arguments that are structurally equal (every field holds the same primitive value or the same nested structure by deep equality),
WHEN both calls complete,
THEN both return identical `score`, identical `verdict`, and a `factors` array that is identical in length, element order, and the `name` and `points` values of each element.

#### 5.2 No clock access

WHEN `deathScore` runs,
THEN it does not read `Date.now()`, `new Date()`, `performance.now()`, `Temporal.Now`, or any other API that returns or derives the current wall-clock time; it derives all time-dependent values exclusively from the caller-supplied `now` argument.

#### 5.3 No mutation

WHEN `deathScore` runs,
THEN it does not add, remove, or reassign any property on the `a` argument, does not modify any module-level variable, and does not write to `globalThis` or any object outside its own call frame.

---

### 6. Property-based tests

#### 6.1 Property: score in range

GIVEN a `RepoAnalysis` generated with `daysDead`, `stars`, `forks`, and `openIssues` each constrained to non-negative integers, and an arbitrary `Date`,
WHEN `deathScore` is called,
THEN `score` is an integer in [0, 100] with no fractional part.

#### 6.2 Property: verdict matches score band

GIVEN a `RepoAnalysis` generated with `daysDead`, `stars`, `forks`, and `openIssues` each constrained to non-negative integers, and an arbitrary `Date`,
WHEN `deathScore` is called,
THEN `verdict` matches the band defined by `score`: `'Stirring'` for score in [0, 24], `'Fading'` for score in [25, 49], `'Dead'` for score in [50, 79], and `'Long dead'` for score in [80, 100].

#### 6.3 Property: monotonic in daysDead

GIVEN two `RepoAnalysis` values identical in every field except that the second has a strictly larger `daysDead`, and both are non-negative integers,
WHEN `deathScore` is called on each with the same `now`,
THEN the second call returns a `score` greater than or equal to the first; if both `daysDead` values are 1095 or greater, both calls return the same `score`.

#### 6.4 Property: archived never lowers score

GIVEN a `RepoAnalysis` with `archived: false` and an otherwise identical one with `archived: true`,
WHEN `deathScore` is called on each with the same `now`,
THEN the archived version returns a `score` greater than or equal to the non-archived version.

#### 6.5 Property: determinism under repetition

GIVEN a single `RepoAnalysis` and `Date`,
WHEN `deathScore` is called twice with the same arguments,
THEN both calls return the same `score`, the same `verdict`, the same number of `factors` entries, and each entry in the first call's `factors` has a matching entry at the same position in the second call's `factors` with identical `name` and `points`.

---

### 7. Example-based tests

#### 7.1 Example: Stirring

GIVEN a `RepoAnalysis` with `daysDead: 30`, `archived: false`, `openIssues: 1`, `stars: 10`, `lastCommit` present, and `readmeExcerpt` present,
WHEN `deathScore` is called,
THEN `score` is 2 and `verdict` is `'Stirring'`.

#### 7.2 Example: Fading

GIVEN a `RepoAnalysis` with `daysDead: 500`, `archived: false`, `openIssues: 1`, `stars: 10`, `lastCommit` present, and `readmeExcerpt` present,
WHEN `deathScore` is called,
THEN `score` is 27 and `verdict` is `'Fading'`.

#### 7.3 Example: Dead

GIVEN a `RepoAnalysis` with `daysDead: 913`, `archived: false`, `openIssues: 1`, `stars: 10`, `lastCommit` present, and `readmeExcerpt` present,
WHEN `deathScore` is called,
THEN `score` is 50 and `verdict` is `'Dead'`.

#### 7.4 Example: Long dead

GIVEN a `RepoAnalysis` with `daysDead: 1095`, `archived: true`, `openIssues: 5`, `stars: 2`, `lastCommit: null`, and `readmeExcerpt: null`,
WHEN `deathScore` is called,
THEN `score` is 100, `verdict` is `'Long dead'`, and the sum of all `factors[i].points` is 110.

#### 7.5 Example: factors list accuracy

GIVEN a `RepoAnalysis` with `daysDead: 0`, `archived: true`, `openIssues: 5`, `stars: 2`, `lastCommit` present, and `readmeExcerpt` present,
WHEN `deathScore` is called,
THEN `factors` has exactly 2 entries: one for the archived flag with `points: 20` and one for the open-issues factor with `points: 10`.
