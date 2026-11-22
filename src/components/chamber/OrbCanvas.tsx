import { useCallback, useRef } from 'react'
import { usePrefersReducedMotion } from '../../usePrefersReducedMotion'
import { placeOrbs, type Orb } from './orbs'
import { mulberry32 } from './rng'
import { getLevel } from './lightState'
import { useCanvasLoop, type FrameFn } from './useCanvasLoop'
import type { Geo } from './geometry'

/** One orb with its branching vein tendrils, painted once into its own small canvas. */
function makeOrbSprite(o: Orb, mobile: boolean): { c: HTMLCanvasElement; ext: number } {
  const ext = Math.round(o.r * (mobile ? 3.6 : 5))
  const c = document.createElement('canvas')
  c.width = c.height = ext * 2
  const ctx = c.getContext('2d')
  if (!ctx) return { c, ext }
  const rnd = mulberry32(Math.floor(o.seed * 1000))
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'

  // wide haze
  const haze = ctx.createRadialGradient(ext, ext, 0, ext, ext, o.r * 2.6)
  haze.addColorStop(0, 'rgba(139,26,26,0.55)')
  haze.addColorStop(0.4, 'rgba(110,18,22,0.2)')
  haze.addColorStop(1, 'rgba(90,15,20,0)')
  ctx.fillStyle = haze
  ctx.fillRect(0, 0, ext * 2, ext * 2)

  // crackling veins: a few short random walks that fork, fading with distance
  const vein = (x: number, y: number, ang: number, len: number, width: number, depth: number) => {
    let cx = x
    let cy = y
    let a = ang
    const seg = Math.max(3, o.r * 0.3)
    for (let d = 0; d < len; d += seg) {
      const nx = cx + Math.cos((a += (rnd() - 0.5) * 0.9)) * seg
      const ny = cy + Math.sin(a) * seg
      const fade = Math.pow(1 - Math.min(1, Math.hypot(nx - ext, ny - ext) / ext), 1.4)
      ctx.strokeStyle = `rgba(255,70,60,${0.5 * fade})`
      ctx.lineWidth = Math.max(0.5, width)
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.lineTo(nx, ny)
      ctx.stroke()
      cx = nx
      cy = ny
      if (depth < 1 && rnd() < 0.18) vein(cx, cy, a + (rnd() < 0.5 ? -1 : 1) * (0.6 + rnd() * 0.6), (len - d) * 0.5, width * 0.7, depth + 1)
    }
  }
  const arms = mobile ? 2 : 2 + Math.floor(rnd() * 3)
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * Math.PI * 2 + rnd() * 1.2
    vein(ext + Math.cos(a) * o.r * 0.6, ext + Math.sin(a) * o.r * 0.6, a, ext * (0.5 + rnd() * 0.3), Math.max(0.6, o.r * 0.03), 0)
  }

  // the molten core: dark red rim, bright red body, hot centre
  const core = ctx.createRadialGradient(ext, ext, 0, ext, ext, o.r * 1.15)
  core.addColorStop(0, 'rgba(255,225,215,0.95)')
  core.addColorStop(0.22, 'rgba(255,90,80,0.95)')
  core.addColorStop(0.55, 'rgba(255,59,59,0.7)')
  core.addColorStop(0.85, 'rgba(139,26,26,0.5)')
  core.addColorStop(1, 'rgba(90,15,20,0)')
  ctx.fillStyle = core
  ctx.beginPath()
  ctx.arc(ext, ext, o.r * 1.15, 0, Math.PI * 2)
  ctx.fill()
  // grainy clots inside the core
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2
    const d = Math.sqrt(rnd()) * o.r * 0.9
    ctx.fillStyle = `rgba(255,${120 + rnd() * 100},${100 + rnd() * 80},${0.15 + rnd() * 0.3})`
    ctx.beginPath()
    ctx.arc(ext + Math.cos(a) * d, ext + Math.sin(a) * d, o.r * (0.04 + rnd() * 0.08), 0, Math.PI * 2)
    ctx.fill()
  }
  return { c, ext }
}

/**
 * Crimson energy orbs with crackling veins on the upper walls and ceiling. Each orb is drawn
 * once into a sprite; per frame only alpha and scale change.
 */
export default function OrbCanvas() {
  const reduced = usePrefersReducedMotion()
  const ref = useRef<HTMLCanvasElement>(null)

  const setup = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, geo: Geo): FrameFn => {
      const orbs = placeOrbs(geo).map((o) => ({ o, ...makeOrbSprite(o, geo.mobile) }))
      return (t) => {
        const lev = Math.min(getLevel(t), 1.5)
        const base = 0.4 + 0.5 * Math.min(lev, 1.2)
        ctx.clearRect(0, 0, w, h)
        ctx.globalCompositeOperation = 'lighter'
        for (const { o, c, ext } of orbs) {
          const p = reduced
            ? 1
            : 0.8 + 0.16 * Math.sin(t * (0.5 + (o.seed % 0.6)) + o.seed * 3) + 0.05 * Math.sin(t * 9.1 + o.seed * 7)
          const s = reduced ? 1 : 0.95 + 0.07 * p
          ctx.globalAlpha = Math.min(1, p * base)
          ctx.drawImage(c, o.x - ext * s, o.y - ext * s, ext * 2 * s, ext * 2 * s)
        }
        ctx.globalAlpha = 1
        ctx.globalCompositeOperation = 'source-over'
      }
    },
    [reduced],
  )

  useCanvasLoop(ref, setup, { animate: !reduced, reactToLight: true })
  return <canvas ref={ref} className="chamber__canvas chamber__canvas--add par-bg" aria-hidden="true" />
}
