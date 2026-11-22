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

/** The flat floor circle of world radius R around the sorcerer, as a screen ellipse. */
export function floorEllipse(geo: Geo, R: number): { x: number; y: number; rx: number; ry: number } {
  const near = geo.project(0, Math.max(0.7, geo.zc - R))
  const far = geo.project(0, geo.zc + R)
  return { x: geo.cx, y: (near.y + far.y) / 2, rx: (R * geo.f) / geo.zc, ry: Math.max(4, (near.y - far.y) / 2) }
}

/** The warm doorway in the back wall (matches the arch painted by RoomCanvas). */
export function doorway(geo: Geo): { x: number; y: number; r: number; top: number; bottom: number } {
  const Zw = 14
  const yb = geo.hy + geo.f / Zw
  const yt = geo.h * 0.02
  const r = geo.w * 0.27 * 0.4
  return { x: geo.cx, y: yb - (yb - yt) * 0.28, r, top: yb - (yb - yt) * 0.5 - r, bottom: yb }
}
