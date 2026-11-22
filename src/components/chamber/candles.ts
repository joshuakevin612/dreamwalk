import type { Geo } from './geometry'
import { mulberry32 } from './rng'

export interface Drip {
  x: number // -1..1 across the candle width
  len: number // fraction of candle height
  w: number // fraction of candle width
}

export interface CandleSpec {
  seed: number
  ang: number
  rf: number
  hu: number
  wu: number
  tone: number
  puddle: number
  lean: number
  fl: number
  drips: Drip[]
}

export interface Placed {
  spec: CandleSpec
  /** Floor contact point. */
  x: number
  y: number
  sc: number
  cw: number
  ch: number
  /** Base of the flame. */
  fx: number
  fy: number
  fh: number
  front: boolean
}

/** Rows of the ring, as multiples of the ring radius: outer (near), middle, inner (far). */
const ROWS = [1.12, 0.98, 0.85]

function build(): CandleSpec[] {
  const rnd = mulberry32(1313)
  const out: CandleSpec[] = []
  const clumps = 27
  for (let c = 0; c < clumps; c++) {
    const centre = ((c + (rnd() - 0.5) * 0.6) / clumps) * Math.PI * 2
    const n = 3 + (rnd() < 0.2 ? 1 : 0)
    for (let k = 0; k < n; k++) {
      const drips: Drip[] = []
      const nd = 3 + Math.floor(rnd() * 4)
      for (let j = 0; j < nd; j++) drips.push({ x: rnd() * 1.8 - 0.9, len: 0.15 + rnd() * rnd() * 0.85, w: 0.12 + rnd() * 0.2 })
      const wu = 0.026 + rnd() * 0.03
      const ang = centre + (rnd() - 0.5) * 0.24
      // keep an opening in the front-centre of the ring for the landing form
      if (Math.abs(Math.atan2(Math.sin(ang + Math.PI / 2), Math.cos(ang + Math.PI / 2))) < 0.7) continue
      out.push({
        seed: out.length * 7.31 + 1.7,
        ang,
        rf: ROWS[Math.floor(rnd() * 3)] + (rnd() - 0.5) * 0.07,
        hu: wu * (1.3 + rnd() * rnd() * 4.4),
        wu,
        tone: rnd(),
        puddle: rnd() * 0.6,
        lean: rnd() * 2 - 1,
        fl: 0.85 + rnd() * 0.4,
        drips,
      })
    }
  }
  return out
}

export const CANDLES: CandleSpec[] = build()

const cache = new WeakMap<Geo, Placed[]>()

/** Puts every candle on the perspective ring. Sorted far to near so painting order is right. */
export function placeCandles(geo: Geo): Placed[] {
  const hit = cache.get(geo)
  if (hit) return hit
  const placed = CANDLES.filter((_, i) => !geo.mobile || i % 3 !== 2)
    .map((spec): Placed => {
      const r = geo.ringR * spec.rf
      const X = r * Math.cos(spec.ang)
      const Z = geo.zc + r * Math.sin(spec.ang)
      const p = geo.project(X, Z)
      const sc = p.s
      const k = geo.mobile ? 0.7 : 1
      const cw = spec.wu * geo.S * sc * k
      const ch = spec.hu * geo.S * sc * k
      return {
        spec,
        x: p.x,
        y: p.y,
        sc,
        cw,
        ch,
        fx: p.x + spec.lean * cw * 0.12,
        fy: p.y - ch - cw * 0.1,
        fh: geo.S * 0.075 * sc * spec.fl * (geo.mobile ? 0.7 : 1),
        front: Math.sin(spec.ang) < -0.12,
      }
    })
    .sort((a, b) => a.y - b.y)
  cache.set(geo, placed)
  return placed
}

/** Independent flicker per flame: a few detuned sines plus an occasional gust. 0.6..1.2 */
export function flicker(seed: number, t: number): number {
  const a = Math.sin(t * (6.3 + (seed % 3)) + seed * 13.1)
  const b = Math.sin(t * (13.7 + (seed % 5) * 0.6) + seed * 4.7)
  const c = Math.sin(t * (29.3 + (seed % 7)) + seed * 1.9)
  const g = Math.pow(Math.max(0, Math.sin(t * (0.7 + (seed % 4) * 0.13) + seed * 7.7)), 14)
  return 0.93 + 0.1 * a + 0.06 * b + 0.04 * c - 0.3 * g
}

/** Horizontal sway of the flame tip, -1..1 */
export function sway(seed: number, t: number): number {
  return Math.sin(t * (2.1 + (seed % 3) * 0.4) + seed * 2.3) * 0.6 + Math.sin(t * 7.9 + seed * 5.1) * 0.4
}

// ---------------------------------------------------------------------------
// Sprites (drawn once, reused every frame)
// ---------------------------------------------------------------------------

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')]
}

function teardrop(ctx: CanvasRenderingContext2D, s: number, cx: number, baseY: number) {
  const tip = baseY - 96 * s
  const r = 21 * s
  const by = baseY - r * 0.6
  ctx.beginPath()
  ctx.moveTo(cx, tip)
  ctx.bezierCurveTo(cx + r * 0.3, tip + 36 * s, cx + r, by - r * 1.3, cx + r, by)
  ctx.arc(cx, by, r, 0, Math.PI, false)
  ctx.bezierCurveTo(cx - r, by - r * 1.3, cx - r * 0.3, tip + 36 * s, cx, tip)
  ctx.closePath()
}

let flameSprite: HTMLCanvasElement | null = null
/** Layered teardrop, 64x128, base centred at (32, 118). Drawn with additive blending. */
export function getFlameSprite(): HTMLCanvasElement {
  if (flameSprite) return flameSprite
  const [c, ctx] = makeCanvas(64, 128)
  if (ctx) {
    ctx.globalCompositeOperation = 'lighter'
    const layers: [number, string][] = [
      [1.0, 'rgba(200,100,30,0.30)'],
      [0.86, 'rgba(235,125,40,0.42)'],
      [0.7, 'rgba(255,170,60,0.55)'],
      [0.52, 'rgba(255,200,110,0.7)'],
      [0.34, 'rgba(255,236,190,0.85)'],
      [0.18, 'rgba(255,252,238,0.95)'],
    ]
    for (const [s, color] of layers) {
      teardrop(ctx, s, 32, 118)
      ctx.fillStyle = color
      ctx.fill()
    }
  }
  flameSprite = c
  return c
}

let haloSprite: HTMLCanvasElement | null = null
/** Soft amber glow, 128x128, bright centre falling off smoothly. */
export function getHaloSprite(): HTMLCanvasElement {
  if (haloSprite) return haloSprite
  const [c, ctx] = makeCanvas(128, 128)
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'rgba(255,200,110,0.85)')
    g.addColorStop(0.18, 'rgba(255,179,71,0.5)')
    g.addColorStop(0.5, 'rgba(200,100,30,0.16)')
    g.addColorStop(1, 'rgba(200,100,30,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
  }
  haloSprite = c
  return c
}

const softSprites = new Map<string, HTMLCanvasElement>()
/** White-to-clear radial falloff, optionally tinted. Used for light pools and masks. */
export function getSoftSprite(rgb: string): HTMLCanvasElement {
  const hit = softSprites.get(rgb)
  if (hit) return hit
  const [c, ctx] = makeCanvas(128, 128)
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, `rgba(${rgb},1)`)
    g.addColorStop(0.35, `rgba(${rgb},0.55)`)
    g.addColorStop(0.7, `rgba(${rgb},0.15)`)
    g.addColorStop(1, `rgba(${rgb},0)`)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
  }
  softSprites.set(rgb, c)
  return c
}

// ---------------------------------------------------------------------------
// Candle bodies (static, drawn once per resize)
// ---------------------------------------------------------------------------

const WAX: [number, number, number][] = [
  [238, 218, 152],
  [224, 198, 130],
  [198, 166, 100],
  [160, 122, 76],
  [130, 44, 40],
]

const rgb = (c: [number, number, number], k: number, a = 1) =>
  `rgba(${Math.round(Math.min(255, c[0] * k))},${Math.round(Math.min(255, c[1] * k))},${Math.round(Math.min(255, c[2] * k))},${a})`

export function drawCandleBody(ctx: CanvasRenderingContext2D, p: Placed): void {
  const { x, y, cw, ch, sc } = p
  const { tone, puddle, drips, seed, lean } = p.spec
  const wax = WAX[Math.min(WAX.length - 1, Math.floor(tone * tone * WAX.length))]
  const half = cw / 2
  const topY = y - ch
  const ry = Math.max(1, cw * 0.22)
  // the slumped top leans to one side: that rim sits lower
  const tilt = lean * 0.2
  const yl = topY - Math.sin(tilt) * half
  const yr = topY + Math.sin(tilt) * half

  // contact shadow
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.6)'
  ctx.beginPath()
  ctx.ellipse(x, y + cw * 0.08, cw * (1.6 + puddle), cw * 0.5, 0, 0, Math.PI * 2)
  ctx.fill()

  // wax puddle spreading across the floor
  const pw = cw * (0.85 + puddle * 1.2)
  const pg = ctx.createRadialGradient(x, y - cw * 0.1, 0, x, y, pw)
  pg.addColorStop(0, rgb(wax, 0.6))
  pg.addColorStop(0.7, rgb(wax, 0.38))
  pg.addColorStop(1, rgb(wax, 0.1))
  ctx.fillStyle = pg
  ctx.beginPath()
  ctx.ellipse(x, y, pw, pw * 0.3, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = rgb(wax, 0.9, 0.35)
  ctx.lineWidth = Math.max(0.6, sc * 0.8)
  ctx.beginPath()
  ctx.ellipse(x, y - 0.5, pw * 0.98, pw * 0.28, 0, Math.PI * 1.05, Math.PI * 1.95)
  ctx.stroke()

  const bodyPath = () => {
    ctx.beginPath()
    ctx.moveTo(x - half, yl)
    ctx.lineTo(x - half * 1.08, y)
    ctx.ellipse(x, y, half * 1.08, ry, 0, Math.PI, 0, true)
    ctx.lineTo(x + half, yr)
    ctx.ellipse(x, topY, half, ry, tilt, 0, Math.PI, false)
    ctx.closePath()
  }

  // body: cream-yellow where the flame shines through, sinking into shadow towards the floor
  const body = ctx.createLinearGradient(0, topY, 0, y)
  body.addColorStop(0, rgb(wax, 0.98))
  body.addColorStop(0.3, rgb(wax, 0.7))
  body.addColorStop(0.7, rgb(wax, 0.36))
  body.addColorStop(1, rgb(wax, 0.12))
  ctx.fillStyle = body
  bodyPath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(15,6,4,0.75)'
  ctx.lineWidth = Math.max(1, sc * 1.1)
  ctx.stroke()

  ctx.save()
  bodyPath()
  ctx.clip()
  // subsurface glow: light from the flame scatters down through the wax
  ctx.globalCompositeOperation = 'lighter'
  const ss = ctx.createRadialGradient(x, topY, 0, x, topY, Math.max(cw * 1.5, ch * 0.45))
  ss.addColorStop(0, 'rgba(255,226,130,0.28)')
  ss.addColorStop(0.5, 'rgba(255,170,70,0.08)')
  ss.addColorStop(1, 'rgba(200,100,30,0)')
  ctx.fillStyle = ss
  ctx.fillRect(x - half * 1.2, topY - ry, cw * 1.2, ch + ry * 2)
  ctx.globalCompositeOperation = 'source-over'
  // cylinder shading across the width
  const side = ctx.createLinearGradient(x - half, 0, x + half, 0)
  side.addColorStop(0, 'rgba(0,0,0,0.7)')
  side.addColorStop(0.28, 'rgba(0,0,0,0)')
  side.addColorStop(0.62, 'rgba(255,200,130,0.1)')
  side.addColorStop(1, 'rgba(0,0,0,0.82)')
  ctx.fillStyle = side
  ctx.fillRect(x - half, topY - ry, cw, ch + ry * 2)
  // faint vertical runs in the wax
  const r2 = mulberry32(Math.floor(seed * 100))
  for (let i = 0; i < 4; i++) {
    const sx = x + (r2() * 1.7 - 0.85) * half
    ctx.strokeStyle = r2() < 0.5 ? 'rgba(80,40,10,0.18)' : 'rgba(255,230,160,0.14)'
    ctx.lineWidth = Math.max(0.5, cw * 0.03)
    ctx.beginPath()
    ctx.moveTo(sx, topY + ry)
    ctx.lineTo(sx + (r2() - 0.5) * cw * 0.1, topY + ch * (0.4 + r2() * 0.6))
    ctx.stroke()
  }
  ctx.restore()

  // heavy wax drips running down from the rim
  for (let i = 0; i < drips.length; i++) {
    const d = drips[i]
    const dx = x + d.x * (half - cw * 0.08)
    const rimY = topY + ry * Math.sqrt(Math.max(0, 1 - d.x * d.x)) + Math.sin(tilt) * d.x * half
    const len = ch * d.len
    const dw = Math.max(1.2, cw * d.w)
    ctx.lineCap = 'round'
    ctx.strokeStyle = rgb(wax, 0.98, 0.9)
    ctx.lineWidth = dw
    ctx.beginPath()
    ctx.moveTo(dx, rimY)
    ctx.lineTo(dx, rimY + len)
    ctx.stroke()
    ctx.fillStyle = rgb(wax, 1.1, 0.95)
    ctx.beginPath()
    ctx.ellipse(dx, rimY + len, dw * 0.85, dw * 1.05, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,224,150,0.4)'
    ctx.lineWidth = Math.max(0.5, dw * 0.25)
    ctx.beginPath()
    ctx.moveTo(dx - dw * 0.2, rimY + 1)
    ctx.lineTo(dx - dw * 0.2, rimY + len * 0.85)
    ctx.stroke()
  }

  // top face: a molten well with a lower, slumped lip on one side
  ctx.fillStyle = rgb(wax, 0.95)
  ctx.beginPath()
  ctx.ellipse(x, topY, half, ry, tilt, 0, Math.PI * 2)
  ctx.fill()
  const well = ctx.createRadialGradient(x, topY, 0, x, topY, half * 0.95)
  well.addColorStop(0, 'rgba(255,226,140,1)')
  well.addColorStop(0.55, 'rgba(255,170,70,0.65)')
  well.addColorStop(1, 'rgba(200,100,30,0)')
  ctx.fillStyle = well
  ctx.beginPath()
  ctx.ellipse(x, topY + ry * 0.1, half * 0.9, ry * 0.8, tilt, 0, Math.PI * 2)
  ctx.fill()

  // a dark wick
  ctx.strokeStyle = 'rgba(20,12,8,0.95)'
  ctx.lineWidth = Math.max(0.8, sc * 0.9)
  ctx.beginPath()
  ctx.moveTo(x + lean * cw * 0.12, topY + 1)
  ctx.lineTo(p.fx, p.fy + 1)
  ctx.stroke()

  // wax lip catching the light
  ctx.strokeStyle = 'rgba(255,220,150,0.55)'
  ctx.lineWidth = Math.max(0.6, sc * 0.7)
  ctx.beginPath()
  ctx.ellipse(x, topY, half, ry, tilt, Math.PI * 0.08 + (seed % 1) * 0.1, Math.PI * 0.92)
  ctx.stroke()
  ctx.restore()
}
