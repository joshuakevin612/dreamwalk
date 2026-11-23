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
  /** Spell circle box size and centre y (smaller than S, sitting at the sorcerer's waist). */
  Sc: number
  circleCy: number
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

/**
 * Where the stage (spell circle + sorcerer) sits. The hood top is 0.834*S above the stage
 * centre and the circle's outer ring sits 0.2*S + 0.493*0.66*S below it (NEED).
 * The HUD plates live above that and, on narrow screens, the teaser sits below it; on wide
 * screens the teaser sits beside the circle. Chamber writes S and cy to --stage-size and
 * --stage-cy (the CSS values are only the first-paint fallback).
 */
export interface Layout {
  S: number
  cy: number
  mobile: boolean
  /** true: teaser under the circle. false: teaser to the right of it. */
  stacked: boolean
}

/** The spell circle is CIRCLE_K of S wide, centred CIRCLE_DY*S below the stage centre (the waist). */
export const CIRCLE_K = 0.66
export const CIRCLE_DY = 0.2
/** Height needed: hood top 0.834S above centre to the circle's lowest ring. */
const NEED = 0.834 + CIRCLE_DY + 0.493 * CIRCLE_K
const HALF_W = 0.493 * CIRCLE_K

const TEASER_W = 290
export function layoutFor(w: number, h: number): Layout {
  const mobile = w < 768
  const fit = (top: number, bottom: number, cap: number) => {
    const A = h - top - bottom
    const S = Math.max(200, Math.min(A / NEED, w * 0.92, 640, h * 0.72, cap))
    return { S, cy: top + 0.834 * S + Math.max(0, A - NEED * S) / 2 }
  }
  if (!mobile) {
    const side = fit(56, 30, 9999)
    const margin = Math.min(Math.max(14, w * 0.04), 64)
    if (w / 2 - HALF_W * side.S >= TEASER_W + margin + 16) return { ...side, mobile, stacked: false }
  }
  const st = fit(mobile ? 104 : 140, mobile ? 180 : 160, 9999)
  return { ...st, mobile, stacked: true }
}

export function applyStageVars(): void {
  const l = layoutFor(window.innerWidth, window.innerHeight)
  const root = document.documentElement
  root.style.setProperty('--stage-size', `${l.S.toFixed(1)}px`)
  root.style.setProperty('--stage-cy', `${l.cy.toFixed(1)}px`)
  root.style.setProperty('--circle-size', `${(l.S * CIRCLE_K).toFixed(1)}px`)
  root.style.setProperty('--circle-cy', `${(l.cy + l.S * CIRCLE_DY).toFixed(1)}px`)
  root.dataset.layout = l.stacked ? 'stacked' : 'side'
}

export function computeGeo(w: number, h: number): Geo {
  const { S, cy: stageCy, mobile } = layoutFor(w, h)
  const baseY = stageCy + S * 0.376
  const hy = h * (mobile ? 0.3 : 0.46)
  const d = Math.max(70, baseY - hy)
  const zc = 3.6
  const f = zc * d
  const rx = mobile ? w * 0.56 : Math.min(S * 0.5, w * 0.47)
  const ringR = Math.min(rx / d, 2.0)
  return {
    w,
    h,
    mobile,
    S,
    cx: w / 2,
    stageCy,
    Sc: S * CIRCLE_K,
    circleCy: stageCy + S * CIRCLE_DY,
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
