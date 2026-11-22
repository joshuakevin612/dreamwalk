# Implementation Plan: wheel-angle

## Overview

Three files to create inside `src/wheel/`. No existing files are modified. Task 3 depends on tasks 1 and 2.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 1, "tasks": ["1"] },
    { "id": 2, "tasks": ["2"] },
    { "id": 3, "tasks": ["3"] }
  ]
}
```

## Tasks

- [x] 1. Create src/wheel/angleToWedge.ts
- [x] 2. Create src/wheel/useWheelAngle.ts
- [x] 3. Create src/wheel/angleToWedge.test.ts

### 1. Create src/wheel/angleToWedge.ts

Implement the pure `angleToWedge` function with the exact signature from the spec.

**Files:**
- Create `src/wheel/angleToWedge.ts`

**Steps:**
- Compute `angleDeg` using `atan2(dx, -dy)`, normalized to [0, 360).
- Return `wedgeIndex: null` when `Math.hypot(dx, dy) < radius * opts.deadZoneRatio`.
- Assign wedge via `Math.floor((angleDeg + wedgeSize / 2) / wedgeSize) % opts.wedges`.
- Export only `angleToWedge`. No default export.

**Acceptance criteria:**
- Matches the exact TypeScript signature in requirements 1.5.
- Passes type-check under strict mode.

---

### 2. Create src/wheel/useWheelAngle.ts

Implement the React hook with the exact signature from the spec.

**Files:**
- Create `src/wheel/useWheelAngle.ts`

**Steps:**
- Import `angleToWedge` from `./angleToWedge`.
- Define `IDLE` constant for initial/reset state.
- Register `pointermove`, `pointerdown` on `window`; `pointerup` on `window` for touch clear; `pointerleave` on `document.documentElement` for full reset.
- Derive radius as `Math.min(rect.width, rect.height) / 2`.
- Reset to IDLE when pointer distance exceeds radius.
- Clean up all listeners in the effect's return function.
- Export only `useWheelAngle`. No default export.

**Acceptance criteria:**
- Matches the exact TypeScript signature in requirements 2.8.
- Passes type-check under strict mode.

---

### 3. Create src/wheel/angleToWedge.test.ts

Write all property-based and example tests.

**Files:**
- Create `src/wheel/angleToWedge.test.ts`

**Steps:**
- Import `angleToWedge` from `./angleToWedge`.
- Import `fc` from `fast-check` and `describe`, `it`, `expect` from `vitest`.
- Write five property-based tests (fc.assert / fc.property):
  1. Coverage: points outside dead zone yield wedgeIndex in [0, wedges).
  2. Dead zone: points inside dead zone yield wedgeIndex null.
  3. Rotational adjacency: rotating a point one wedge-width advances index by 1 mod wedges (exclude boundary points with ±1° margin).
  4. Scale invariance: scaling (dx, dy) by k > 1 (to stay outside dead zone) leaves wedgeIndex unchanged.
  5. Angle range: angleDeg always in [0, 360).
- Write two example tests:
  6. Six wedge centers (0°, 60°, 120°, 180°, 240°, 300° at radius 100) each return expected index.
  7. Boundary point at distance exactly `radius * deadZoneRatio` returns non-null wedge.

**Acceptance criteria:**
- All tests pass with `npm test`.
- No TypeScript errors.

## Notes

- Do not touch `src/wheel-placeholder/`, `src/wheelApi.ts`, or any other existing file.
- `fast-check` and `vitest` are already installed.
- `src/wheelApi.ts` still re-exports from `wheel-placeholder/`; swapping it is out of scope for this spec.
