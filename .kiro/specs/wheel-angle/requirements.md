# Requirements Document

## Introduction

The wheel-angle feature provides two things: a pure math function (`angleToWedge`) that maps a 2D screen-coordinate offset to a spell-circle wedge index, and a React hook (`useWheelAngle`) that wraps pointer events on a DOM element and exposes the current angle, wedge, and distance. A visual layer will be built on top; the contract between math and UI is fixed and must be implemented exactly.

## Requirements

### 1. Pure angle-to-wedge function

#### 1.1 Coordinate convention

GIVEN a point (dx, dy) in screen coordinates measured from the circle center (dx positive right, dy positive down),
WHEN angleToWedge is called,
THEN it computes the angle in degrees where 0° is straight up and angles increase clockwise.

#### 1.2 Dead zone

GIVEN a point whose Euclidean distance from the center is less than `radius * deadZoneRatio`,
WHEN angleToWedge is called,
THEN it returns `wedgeIndex: null`.

#### 1.3 Wedge assignment

GIVEN a point outside the dead zone,
WHEN angleToWedge is called with `wedges` N,
THEN it returns a `wedgeIndex` in [0, N) corresponding to the angular sector the point falls in,
AND wedge 0 is centered at 0° (straight up), covering ±(180/N)° around it,
AND an angle exactly on a wedge boundary belongs to the higher-indexed wedge (floor semantics: the boundary is the open end of the lower wedge and the closed start of the upper wedge).

#### 1.4 Angle range

GIVEN any input point,
WHEN angleToWedge is called,
THEN `angleDeg` is always in the range [0, 360).

#### 1.5 Exact contract signature

WHEN the function is imported,
THEN its TypeScript signature is:
```ts
function angleToWedge(
  dx: number,
  dy: number,
  radius: number,
  opts: { wedges: number; deadZoneRatio: number }
): { angleDeg: number; wedgeIndex: number | null }
```

---

### 2. React wheel-angle hook

#### 2.1 Default options

WHEN useWheelAngle is called without options,
THEN it uses `wedges: 6` and `deadZoneRatio: 0.25`.

#### 2.2 Radius derivation

WHEN the hook reads pointer position,
THEN it derives the radius as half the element's minimum dimension (min(width, height) / 2).

#### 2.3 Initial state

WHEN the hook mounts before any pointer event has occurred,
THEN it returns `{ angleDeg: null, wedgeIndex: null, distance: 0 }`.

#### 2.4 Pointer-move tracking

GIVEN a pointer moving over the referenced element,
WHEN the pointer position changes,
THEN the hook updates `angleDeg`, `wedgeIndex`, and `distance` accordingly.

#### 2.5 Touch support

GIVEN a touch device,
WHEN the user taps the element,
THEN the hook sets `wedgeIndex` for the tap position,
AND clears the wedge when the finger lifts.

#### 2.6 Pointer-leave reset

GIVEN a pointer that moves outside the element (or document),
WHEN that leave event fires,
THEN the hook resets to `{ angleDeg: null, wedgeIndex: null, distance: 0 }`.

#### 2.7 Event listener cleanup

WHEN the component that calls useWheelAngle unmounts,
THEN all event listeners registered by the hook are removed.

#### 2.8 Exact contract signature

WHEN the hook is imported,
THEN its TypeScript signature is:
```ts
function useWheelAngle(
  ref: RefObject<HTMLElement>,
  opts?: { wedges?: number; deadZoneRatio?: number }
): { angleDeg: number | null; wedgeIndex: number | null; distance: number }
```

---

### 3. Tests

#### 3.1 Property: full coverage

GIVEN any point outside the dead zone,
WHEN angleToWedge is called with valid wedge count N,
THEN `wedgeIndex` is an integer in [0, N).

#### 3.2 Property: dead zone nulls

GIVEN any point whose distance is less than `radius * deadZoneRatio`,
WHEN angleToWedge is called,
THEN `wedgeIndex` is null.

#### 3.3 Property: rotational adjacency

GIVEN a point in wedge K outside the dead zone,
WHEN it is rotated exactly 360/N degrees clockwise (screen-clockwise: 0°=up, angle increases CW, dy positive down),
THEN the result lands in wedge (K + 1) mod N,
EXCEPT when the original or rotated point falls exactly on a wedge boundary (boundary ownership follows floor semantics, so the property is stated for points strictly interior to their wedge).

#### 3.4 Property: scale invariance

GIVEN a point outside the dead zone,
WHEN dx and dy are both scaled by a positive factor that keeps the point outside the dead zone,
THEN `wedgeIndex` does not change.

#### 3.5 Property: angle range

GIVEN any input,
WHEN angleToWedge is called,
THEN `angleDeg` is in [0, 360).

#### 3.6 Example: six wedge centers

GIVEN the six points at exact wedge-center angles (0°, 60°, 120°, 180°, 240°, 300°) at radius 100,
WHEN angleToWedge is called with wedges=6 deadZoneRatio=0.25,
THEN each returns its expected wedge index (0 through 5) respectively.

#### 3.7 Example: dead zone boundary

GIVEN a point at exactly `radius * deadZoneRatio` distance,
WHEN angleToWedge is called,
THEN `wedgeIndex` is not null (boundary is outside the dead zone).
