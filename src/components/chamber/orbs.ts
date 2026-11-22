import type { Geo } from './geometry'

export interface Orb {
  x: number
  y: number
  r: number
  seed: number
}

// x, y as fractions of the viewport; r as a fraction of the smaller viewport side.
const DESKTOP: [number, number, number][] = [
  [0.08, 0.42, 0.04],
  [0.4, 0.07, 0.026],
  [0.64, 0.09, 0.032],
  [0.88, 0.27, 0.044],
  [0.83, 0.5, 0.032],
  [0.22, 0.3, 0.024],
]
const MOBILE: [number, number, number][] = [
  [0.14, 0.3, 0.06],
  [0.52, 0.07, 0.045],
  [0.88, 0.22, 0.06],
  [0.93, 0.34, 0.06],
  [0.06, 0.34, 0.05],
  [0.72, 0.26, 0.04],
]

export function placeOrbs(geo: Geo): Orb[] {
  const u = Math.min(geo.w, geo.h)
  return (geo.mobile ? MOBILE : DESKTOP).map(([x, y, r], i) => ({
    x: x * geo.w,
    y: y * geo.h,
    r: Math.max(8, r * u),
    seed: i * 3.7 + 0.9,
  }))
}
