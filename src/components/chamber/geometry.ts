/**
 * One shared description of the room. The floor is a plane seen from a camera one unit
 * above it: a point at world (X, Z) lands at x = w/2 + X*f/Z, y = hy + f/Z.
 * The candle ring is a circle of world radius `ringR` around depth `zc`.
 */
export interface Geo {
  w: number
  h: number
  mobile: boolean
  /** Size of the square stage (spell circle) in px; matches --stage-size in CSS. */
  S: number
  cx: number
  stageCy: number
  /** Screen y of the point on the floor under the sorcerer. */
  baseY: number
  /** Screen y of the horizon / vanishing point. */
  hy: number
  f: number
  d: number
  zc: number
  ringR: number
  project: (X: number, Z: number) => { x: number; y: number; s: number }
}

export function computeGeo(w: number, h: number): Geo {
  const mobile = w < 768
  const stageCy = h * (mobile ? 0.46 : 0.6)
  // the cap keeps the circle clear of the HUD at the top
  const S = Math.max(220, Math.min(h * 0.66, w * 0.92, 640, 2 * (stageCy - 136)))
  const baseY = stageCy + S * 0.376
  const hy = h * (mobile ? 0.3 : 0.46)
  const d = Math.max(70, baseY - hy)
  const zc = 3.6
  const f = zc * d
  const rx = mobile ? w * 0.56 : Math.min(S * 0.62, w * 0.47)
  const ringR = Math.min(rx / d, 2.0)
  return {
    w,
    h,
    mobile,
    S,
    cx: w / 2,
    stageCy,
    baseY,
    hy,
    f,
    d,
    zc,
    ringR,
    project: (X, Z) => ({ x: w / 2 + (X * f) / Z, y: hy + f / Z, s: f / Z / d }),
  }
}
