# Design Document

## Overview

Two files in `src/wheel/`: a pure function (`angleToWedge`) and a React hook (`useWheelAngle`). A test file (`angleToWedge.test.ts`) covers both with property-based and example tests. No dependencies beyond fast-check and React.

## Architecture

### File layout

```
src/wheel/
  angleToWedge.ts        — pure math, no React
  useWheelAngle.ts       — React hook, imports angleToWedge
  angleToWedge.test.ts   — Vitest + fast-check tests
```

No other files are created or modified.

### angleToWedge — pure function

**Angle calculation**

Screen coordinates have dy positive downward. The angle from the circle's center, measured clockwise from straight up (12 o'clock), is computed as:

```
angleDeg = atan2(dx, -dy) * (180 / π)
```

`atan2(dx, -dy)` returns a value in (−180°, 180°]. Normalize to [0°, 360°) with:

```
angleDeg = ((atan2(dx, -dy) * 180 / π) % 360 + 360) % 360
```

**Dead zone check**

```
distance = sqrt(dx² + dy²)
if distance < radius * deadZoneRatio → return { angleDeg, wedgeIndex: null }
```

**Wedge assignment**

Each wedge spans `360 / wedges` degrees. Wedge 0 is centered at 0°, so it covers `[−180/N, +180/N)` which wraps to `[360 − 180/N, 360) ∪ [0, 180/N)`. The standard shift-and-floor formula handles this:

```
wedgeSize = 360 / wedges
wedgeIndex = floor((angleDeg + wedgeSize / 2) / wedgeSize) % wedges
```

Adding `wedgeSize / 2` rotates the grid so wedge 0's left boundary sits at 0°, then `% wedges` wraps the final wedge cleanly.

**Boundary ownership:** An angle exactly on a wedge boundary (a multiple of `wedgeSize` offset by `wedgeSize/2` from 0°) belongs to the **higher-indexed** wedge. This is a direct consequence of `floor` semantics — the boundary value itself is the first integer input to `floor`, so it rounds to the ceiling wedge, not the floor wedge. For example, with `wedges=6`, the boundary at exactly 30° belongs to wedge 1, not wedge 0. This is a deterministic, consistent rule; no special casing is required.

### useWheelAngle — React hook

**State**

```ts
interface WheelState {
  angleDeg: number | null
  wedgeIndex: number | null
  distance: number
}
const IDLE: WheelState = { angleDeg: null, wedgeIndex: null, distance: 0 }
```

**Radius derivation**

```ts
const rect = el.getBoundingClientRect()
const radius = Math.min(rect.width, rect.height) / 2
```

**Pointer events used**

| Event | Purpose |
|---|---|
| `pointermove` on `window` | Continuous tracking (mouse + stylus) |
| `pointerdown` on `window` | Tap on touch: sets wedge |
| `pointerup` on `window` | Touch lift: clears state if touch pointer type |
| `pointerleave` on `document.documentElement` | Pointer exits document: resets |

The handler resets to IDLE when the pointer is outside the element's bounding circle (distance > radius). This avoids a separate `pointerleave` per element.

**Cleanup**

The `useEffect` return function removes all four listeners, preventing memory leaks on unmount.

**Opts memo**

`wedges` and `deadZoneRatio` are read as plain numbers inside the effect. The effect re-runs only when `ref`, `wedges`, or `deadZoneRatio` changes, which is correct — no stale-closure issue.

## Components and Interfaces

### angleToWedge

Pure exported function. No imports beyond the TypeScript standard library.

```ts
export function angleToWedge(
  dx: number,
  dy: number,
  radius: number,
  opts: { wedges: number; deadZoneRatio: number }
): { angleDeg: number; wedgeIndex: number | null }
```

### useWheelAngle

React hook. Imports `angleToWedge` from `./angleToWedge` and `useState`, `useEffect`, `RefObject` from `react`.

```ts
export function useWheelAngle(
  ref: RefObject<HTMLElement>,
  opts?: { wedges?: number; deadZoneRatio?: number }
): { angleDeg: number | null; wedgeIndex: number | null; distance: number }
```

---

## Component Interactions

`useWheelAngle` calls `angleToWedge` directly. No other components are involved. `src/wheelApi.ts` still re-exports from `wheel-placeholder/`; that swap is a separate step outside this spec's scope.

## Data Models

```ts
// angleToWedge.ts
export function angleToWedge(
  dx: number,
  dy: number,
  radius: number,
  opts: { wedges: number; deadZoneRatio: number }
): { angleDeg: number; wedgeIndex: number | null }

// useWheelAngle.ts
export function useWheelAngle(
  ref: RefObject<HTMLElement>,
  opts?: { wedges?: number; deadZoneRatio?: number }
): { angleDeg: number | null; wedgeIndex: number | null; distance: number }
```

## Error Handling

- `radius ≤ 0`: `deadZoneRatio` check (`distance < radius * deadZoneRatio`) is false for any distance when radius is zero or negative (since the right-hand side is ≤ 0 and distance is non-negative). The function still returns a valid `angleDeg` and a valid `wedgeIndex`. No special casing needed.
- `wedges < 1`: undefined behavior per spec; the caller is responsible for passing a positive integer.
- `ref.current === null`: the hook's pointer handler guards with `if (!el) return` before accessing `getBoundingClientRect`.

## Testing Strategy

Tests live in `src/wheel/angleToWedge.test.ts` and are run by `npm test` (Vitest).

### Property-based tests (fast-check)

Five properties cover `angleToWedge`:

1. **Coverage** — arbitrary (dx, dy) outside the dead zone produces `wedgeIndex` in `[0, wedges)`.
2. **Dead zone** — arbitrary (dx, dy) with distance strictly less than `radius * deadZoneRatio` produces `wedgeIndex: null`.
3. **Rotational adjacency** — rotating a point by one wedge-width clockwise advances the index by 1 (mod wedges). Points near wedge boundaries are excluded via a small angular margin.
4. **Scale invariance** — multiplying (dx, dy) by a positive scalar (while remaining outside the dead zone) leaves `wedgeIndex` unchanged.
5. **Angle range** — `angleDeg` is always in `[0, 360)`.

### Example tests

- Six wedge centers (0°, 60°, 120°, 180°, 240°, 300°) each return the correct index.
- Dead zone boundary point (distance exactly `radius * deadZoneRatio`) returns non-null wedge.

## Correctness Properties

Property 1: For all finite (dx, dy) and radius > 0 and wedges ≥ 1 and 0 ≤ deadZoneRatio < 1: `angleDeg ∈ [0, 360)`.
**Validates: Requirements 1.4**

Property 2: For all points with `sqrt(dx²+dy²) < radius * deadZoneRatio`: `wedgeIndex = null`.
**Validates: Requirements 1.2**

Property 3: For all points with `sqrt(dx²+dy²) ≥ radius * deadZoneRatio`: `wedgeIndex ∈ ℤ ∩ [0, wedges)`.
**Validates: Requirements 1.3**

Property 4: Scale invariance — for any k > 0, `angleToWedge(k*dx, k*dy, k*radius, opts).wedgeIndex = angleToWedge(dx, dy, radius, opts).wedgeIndex` when both points are outside the dead zone.
**Validates: Requirements 1.3**

Property 5: Rotational shift — rotating (dx, dy) by exactly `360/wedges` degrees clockwise yields `(newIndex - oldIndex) ≡ 1 (mod wedges)`, except at exact wedge boundaries.
**Validates: Requirements 1.3**
