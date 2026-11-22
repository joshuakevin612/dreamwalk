/**
 * Pure function: maps a 2D screen-coordinate offset from the circle center
 * to a spell-circle wedge index.
 *
 * Angle 0° = straight up. Angles increase clockwise.
 * Wedge 0 is centered at 0° (straight up).
 * dx is positive to the right; dy is positive downward (screen coordinates).
 */
export function angleToWedge(
  dx: number,
  dy: number,
  radius: number,
  opts: { wedges: number; deadZoneRatio: number },
): { angleDeg: number; wedgeIndex: number | null } {
  // atan2(dx, -dy): negating dy converts screen-down-positive into math-up-positive,
  // and swapping the arguments to atan2 measures from the positive-y axis (up) instead
  // of the positive-x axis (right), giving 0° at 12 o'clock, increasing clockwise.
  const rawDeg = (Math.atan2(dx, -dy) * 180) / Math.PI
  // Normalize to [0, 360)
  const angleDeg = ((rawDeg % 360) + 360) % 360

  // Dead zone: return null wedge when too close to center
  if (Math.hypot(dx, dy) < radius * opts.deadZoneRatio) {
    return { angleDeg, wedgeIndex: null }
  }

  // Wedge assignment: each wedge spans 360/wedges degrees.
  // Shifting by half a wedge before flooring centers wedge 0 at 0°.
  const wedgeSize = 360 / opts.wedges
  const wedgeIndex = Math.floor((angleDeg + wedgeSize / 2) / wedgeSize) % opts.wedges

  return { angleDeg, wedgeIndex }
}
