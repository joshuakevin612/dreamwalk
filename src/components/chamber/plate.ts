import type { Geo } from './geometry'

/**
 * The Blender-rendered chamber (scripts/chamber_render.py). Its camera is the same one as
 * geometry.ts: eye 1 unit above the floor, looking straight down the room. A plate pixel
 * (u, v) sits at image-plane (x, y) = (X_MIN + u/F, Y_MIN + v/F) in units of f, so it lands
 * on screen at (cx + x*f, hy + y*f). That keeps the render locked to the candle ring on
 * every screen. Keep these numbers in sync with the Blender script.
 *
 * World coordinates here are app world: X right, Y up (eye at 1), Z depth.
 */

/** Plate focal length in px and its image-plane bounds (desktop plate). */
export const PLATE_F = 1600
export const PLATE_BOUNDS = { x0: -0.95, x1: 0.95, y0: -0.5, y1: 0.58 }
/** Mobile plates are a centre crop of the same render. */
export const PLATE_BOUNDS_M = { x0: -0.3, x1: 0.3, y0: -0.32, y1: 0.58 }

/** Light layers, each rendered with only its own light source switched on. */
export type PlateName = 'base' | 'moon' | 'ring' | 'green' | 'runes'
export const PLATE_NAMES: PlateName[] = ['base', 'moon', 'ring', 'green', 'runes']

/** The tapestry cut-out, in image-plane units (filled in by scripts/chamber_plates.py). */
export const TAPESTRY = { x0: 0.1156, y0: -0.185, x1: 0.2106, y1: -0.0225 }

/** Live flames for the candles baked into the plate: altar, shelf, candelabrum. [X, Y, Z, size] */
export const PROP_FLAMES: [number, number, number, number][] = [
  [-2.53, 1.32, 5.98, 1],
  [-2.41, 1.2, 6.26, 0.9],
  [-1.55, 1.1, 6.15, 1],
  [3.45, 1.84, 12.8, 0.8],
  [0.93, 1.68, 12.45, 0.85],
  [1.15, 1.78, 12.45, 0.9],
  [1.37, 1.63, 12.45, 0.8],
]

/** The moon window (outer, narrow opening) in the back wall, and the light's travel direction. */
export const MOON = {
  x: -2.35,
  z: 13.35,
  width: 0.95,
  sill: 2.55,
  spring: 4.05,
  apex: 4.85,
  bars: [-0.17, 0.17],
  /** Unit vector the moonlight travels along (from the window down toward the viewer). */
  dir: [0.174, -0.3807, -0.9082] as [number, number, number],
}

/** Hanging chains: anchor high in the dark, length in world units. */
export const CHAINS = [
  { X: -1.25, Z: 8.0, top: 6.4, len: 4.5, phase: 0.0, amp: 0.05 },
  { X: 1.75, Z: 9.6, top: 6.4, len: 3.4, phase: 2.1, amp: 0.04 },
  { X: -3.1, Z: 10.6, top: 6.4, len: 3.0, phase: 4.0, amp: 0.035 },
]

/** Project an app-world point (eye height 1). Returns null behind the camera. */
export function project3(geo: Geo, X: number, Y: number, Z: number): { x: number; y: number; k: number } | null {
  if (Z <= 0.05) return null
  const k = geo.f / Z
  return { x: geo.cx + X * k, y: geo.hy + (1 - Y) * k, k }
}

/** Where a plate image is drawn, in CSS px. */
export function plateRect(geo: Geo, b = PLATE_BOUNDS): { x: number; y: number; w: number; h: number } {
  return { x: geo.cx + b.x0 * geo.f, y: geo.hy + b.y0 * geo.f, w: (b.x1 - b.x0) * geo.f, h: (b.y1 - b.y0) * geo.f }
}

/** Outline of a pointed lancet in (u, y) around u0, matching the Blender script. */
export function lancet(u0: number, width: number, sill: number, spring: number, apex: number, n = 10): [number, number][] {
  const h = width / 2
  const pts: [number, number][] = [
    [u0 - h, sill],
    [u0 + h, sill],
    [u0 + h, spring],
  ]
  const quad = (a: [number, number], c: [number, number], b: [number, number], t: number): [number, number] => [
    (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0],
    (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1],
  ]
  const top = spring + (apex - spring) * 0.75
  for (let i = 1; i <= n; i++) pts.push(quad([u0 + h, spring], [u0 + h, top], [u0, apex], i / n))
  for (let i = 1; i <= n; i++) pts.push(quad([u0, apex], [u0 - h, top], [u0 - h, spring], i / n))
  return pts
}

const cache = new Map<string, Promise<HTMLImageElement>>()
/** Loads and decodes one plate (cached for the session). */
export function loadPlate(file: string): Promise<HTMLImageElement> {
  let p = cache.get(file)
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image()
      img.decoding = 'async'
      img.src = `/chamber/${file}`
      img
        .decode()
        .then(() => resolve(img))
        .catch(() => (img.complete && img.naturalWidth ? resolve(img) : reject(new Error(`plate ${file}`))))
    })
    cache.set(file, p)
  }
  return p
}

/** Slow cloud cover over the moon, 0.12..1. Several detuned waves so it never visibly loops. */
export function moonCloud(t: number): number {
  const v =
    0.66 +
    0.22 * Math.sin(t * 0.083 + 1.3) +
    0.16 * Math.sin(t * 0.041 + 4.1) +
    0.09 * Math.sin(t * 0.23 + 0.7) +
    0.05 * Math.sin(t * 0.61 + 2.2)
  return Math.min(1, Math.max(0.12, v))
}
