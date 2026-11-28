import { describe, it, expect } from 'vitest'
import * as fc from 'fast-check'
import { angleToWedge } from './angleToWedge'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Convert polar (angleDeg, distance) → Cartesian (dx, dy) in screen coords.
 *  0° = up, clockwise positive. dy is positive downward. */
function polar(angleDeg: number, distance: number): { dx: number; dy: number } {
  const rad = (angleDeg * Math.PI) / 180
  return {
    dx: Math.sin(rad) * distance,
    dy: -Math.cos(rad) * distance,
  }
}

/** Rotate a point (dx, dy) clockwise by deltaAngleDeg degrees.
 *
 * Angle convention: 0° = up, increasing clockwise, dy positive down (screen coords).
 * To advance the screen-CW angle by +δ, the correct matrix is:
 *   dx' = dx·cos(δ) − dy·sin(δ)
 *   dy' = dx·sin(δ) + dy·cos(δ)
 *
 * Derivation: polar(θ, r) = (sin(θ)·r, −cos(θ)·r).  Applying the formula:
 *   dx' = sin(θ)·r·cos(δ) − (−cos(θ)·r)·sin(δ) = r·sin(θ+δ)
 *   dy' = sin(θ)·r·sin(δ) + (−cos(θ)·r)·cos(δ) = −r·cos(θ+δ)
 * which equals polar(θ+δ, r). ✓
 */
function rotateClockwise(
  dx: number,
  dy: number,
  deltaAngleDeg: number,
): { dx: number; dy: number } {
  const rad = (deltaAngleDeg * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  return {
    dx: dx * cos - dy * sin,
    dy: dx * sin + dy * cos,
  }
}

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

const wedgesArb = fc.integer({ min: 2, max: 12 })
const deadZoneArb = fc.double({ min: 0.01, max: 0.49, noNaN: true })
const radiusArb = fc.double({ min: 10, max: 500, noNaN: true })

// ---------------------------------------------------------------------------
// Property 1: Every point outside the dead zone maps to a valid wedge index
// ---------------------------------------------------------------------------

describe('angleToWedge', () => {
  it('Property 1 — coverage: points outside dead zone yield wedgeIndex in [0, wedges)', () => {
    fc.assert(
      fc.property(
        wedgesArb,
        deadZoneArb,
        radiusArb,
        fc.double({ min: 0, max: 359.99, noNaN: true }),
        (wedges, deadZoneRatio, radius, angleDeg) => {
          // Place point at 90% of radius to stay outside dead zone (requires deadZoneRatio < 0.9)
          const dist = radius * Math.max(deadZoneRatio + 0.05, 0.9)
          if (dist > radius) return true // skip edge cases where dead zone is too large
          const { dx, dy } = polar(angleDeg, dist)
          const { wedgeIndex } = angleToWedge(dx, dy, radius, { wedges, deadZoneRatio })
          return (
            wedgeIndex !== null &&
            Number.isInteger(wedgeIndex) &&
            wedgeIndex >= 0 &&
            wedgeIndex < wedges
          )
        },
      ),
    )
  })

  // ---------------------------------------------------------------------------
  // Property 2: Points strictly inside the dead zone yield null
  // ---------------------------------------------------------------------------

  it('Property 2 — dead zone: points inside dead zone yield wedgeIndex null', () => {
    fc.assert(
      fc.property(
        wedgesArb,
        deadZoneArb,
        radiusArb,
        fc.double({ min: 0, max: 359.99, noNaN: true }),
        fc.double({ min: 0.01, max: 0.99, noNaN: true }),
        (wedges, deadZoneRatio, radius, angleDeg, frac) => {
          // Distance = frac * radius * deadZoneRatio — strictly inside
          const dist = frac * radius * deadZoneRatio
          const { dx, dy } = polar(angleDeg, dist)
          const { wedgeIndex } = angleToWedge(dx, dy, radius, { wedges, deadZoneRatio })
          return wedgeIndex === null
        },
      ),
    )
  })

  // ---------------------------------------------------------------------------
  // Property 3: Rotating one wedge-width clockwise advances the index by 1 (mod wedges)
  // Exclude points within 3° of a wedge boundary to avoid floating-point edge cases.
  // ---------------------------------------------------------------------------

  it('Property 3 — rotational adjacency: rotating one wedge-width advances index by 1', () => {
    fc.assert(
      fc.property(
        wedgesArb,
        deadZoneArb,
        radiusArb,
        fc.double({ min: 0, max: 359.99, noNaN: true }),
        (wedges, deadZoneRatio, radius, angleDeg) => {
          const wedgeSize = 360 / wedges
          // Skip points near wedge boundaries (±3°) to avoid boundary ambiguity
          const positionInWedge = ((angleDeg % wedgeSize) + wedgeSize) % wedgeSize
          const marginDeg = 3
          if (positionInWedge < marginDeg || positionInWedge > wedgeSize - marginDeg) {
            return true // skip
          }

          const dist = radius * Math.max(deadZoneRatio + 0.1, 0.8)
          if (dist > radius) return true

          const { dx, dy } = polar(angleDeg, dist)
          const { wedgeIndex: before } = angleToWedge(dx, dy, radius, { wedges, deadZoneRatio })
          if (before === null) return true // inside dead zone — skip

          const rotated = rotateClockwise(dx, dy, wedgeSize)
          const { wedgeIndex: after } = angleToWedge(rotated.dx, rotated.dy, radius, {
            wedges,
            deadZoneRatio,
          })
          if (after === null) return true

          return after === (before + 1) % wedges
        },
      ),
    )
  })

  // ---------------------------------------------------------------------------
  // Property 4: Scaling (dx, dy) by a positive factor leaves wedgeIndex unchanged
  // ---------------------------------------------------------------------------

  it('Property 4 — scale invariance: scaling the vector does not change wedgeIndex', () => {
    fc.assert(
      fc.property(
        wedgesArb,
        deadZoneArb,
        radiusArb,
        fc.double({ min: 0, max: 359.99, noNaN: true }),
        fc.double({ min: 1.1, max: 3, noNaN: true }),
        (wedges, deadZoneRatio, radius, angleDeg, scale) => {
          // Start at 70% of radius — after scaling up by ≤3×, still within reasonable range
          const dist = radius * Math.max(deadZoneRatio + 0.1, 0.7)
          if (dist >= radius) return true
          if (dist * scale >= radius * 10) return true // avoid extreme numbers

          const { dx, dy } = polar(angleDeg, dist)
          const { wedgeIndex: original } = angleToWedge(dx, dy, radius, { wedges, deadZoneRatio })
          if (original === null) return true

          // Scale up: larger radius to match so the point stays in the same angular sector
          const { wedgeIndex: scaled } = angleToWedge(
            dx * scale,
            dy * scale,
            radius * scale,
            { wedges, deadZoneRatio },
          )
          return scaled === original
        },
      ),
    )
  })

  // ---------------------------------------------------------------------------
  // Property 5: angleDeg is always in [0, 360)
  // ---------------------------------------------------------------------------

  it('Property 5 — angle range: angleDeg is always in [0, 360)', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -1000, max: 1000, noNaN: true }),
        fc.double({ min: -1000, max: 1000, noNaN: true }),
        radiusArb,
        wedgesArb,
        deadZoneArb,
        (dx, dy, radius, wedges, deadZoneRatio) => {
          const { angleDeg } = angleToWedge(dx, dy, radius, { wedges, deadZoneRatio })
          return angleDeg >= 0 && angleDeg < 360
        },
      ),
    )
  })

  // ---------------------------------------------------------------------------
  // Example test: six wedge centers
  // ---------------------------------------------------------------------------

  it('Example — six wedge centers each return the correct index', () => {
    const radius = 100
    const opts = { wedges: 6, deadZoneRatio: 0.25 }
    const centers = [0, 60, 120, 180, 240, 300]

    centers.forEach((angleDeg, expectedIndex) => {
      const { dx, dy } = polar(angleDeg, radius * 0.9)
      const { wedgeIndex } = angleToWedge(dx, dy, radius, opts)
      expect(wedgeIndex).toBe(expectedIndex)
    })
  })

  // ---------------------------------------------------------------------------
  // Example test: boundary at exactly radius * deadZoneRatio is NOT in dead zone
  // ---------------------------------------------------------------------------

  it('Example — point at exactly radius * deadZoneRatio is outside the dead zone', () => {
    const radius = 100
    const deadZoneRatio = 0.25
    const opts = { wedges: 6, deadZoneRatio }
    // Distance exactly equal to the threshold: not strictly less, so not dead zone
    const dist = radius * deadZoneRatio
    const { dx, dy } = polar(0, dist)
    const { wedgeIndex } = angleToWedge(dx, dy, radius, opts)
    expect(wedgeIndex).not.toBeNull()
  })
})
