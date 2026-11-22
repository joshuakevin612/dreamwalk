import { useCallback, useRef } from 'react'
import { usePrefersReducedMotion } from '../../usePrefersReducedMotion'
import { flicker, getHaloSprite, getSoftSprite, placeCandles } from './candles'
import { doorway, floorEllipse, type Geo } from './geometry'
import { clamp } from './rng'
import { getCircle, getLevel } from './lightState'
import { useCanvasLoop, type FrameFn } from './useCanvasLoop'

/**
 * Screen-blended bloom drawn over everything but the UI: huge soft halos on the flames and
 * the doorway, the circle's green bloom, and a green tint drifting through the floor mist.
 * Half resolution; every sprite is cached, only alpha and position move.
 */
export default function GlowCanvas() {
  const reduced = usePrefersReducedMotion()
  const ref = useRef<HTMLCanvasElement>(null)

  const setup = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, geo: Geo): FrameFn => {
      const list = placeCandles(geo)
      const halo = getHaloSprite()
      const green = getSoftSprite('60,255,143')
      const ember = getSoftSprite('255,120,40')
      const { S, cx, stageCy } = geo
      const door = doorway(geo)
      const pool = floorEllipse(geo, geo.ringR * 1.9)
      const blob = (img: HTMLCanvasElement, x: number, y: number, rx: number, ry: number) =>
        ctx.drawImage(img, x - rx, y - ry, rx * 2, ry * 2)

      return (t) => {
        const tt = reduced ? 3.2 : t
        const lev = Math.min(getLevel(t), 1.6)
        const E = clamp(getCircle(t), 0, 1.9)
        ctx.clearRect(0, 0, w, h)
        ctx.globalCompositeOperation = 'lighter'

        // bloom: big soft halos around every flame, strongest for the near candles
        for (const p of list) {
          const i = reduced ? 1 : flicker(p.spec.seed, tt)
          const r = p.fh * (2.6 + 0.6 * lev)
          ctx.globalAlpha = clamp(0.035 * lev * i * (0.6 + 0.4 * p.sc), 0, 0.1)
          blob(halo, p.fx, p.fy - p.fh * 0.4, r, r)
        }

        // the doorway bleeds light into the haze
        ctx.globalAlpha = 0.07 * Math.min(lev, 1.2)
        blob(ember, door.x, door.y, door.r * 1.7, door.r * 1.9)

        if (E > 0.005) {
          // gentle bloom around the circle itself
          ctx.globalAlpha = clamp(0.07 * E, 0, 0.18)
          blob(green, cx, stageCy, S * 0.78, S * 0.62)
          // green stains in the floor mist: slow patches sliding across the pool
          for (let k = 0; k < 5; k++) {
            const drift = reduced ? 0 : Math.sin(t * 0.07 + k * 1.7) * pool.rx * 0.28
            const rise = reduced ? 0 : Math.sin(t * 0.11 + k * 2.9) * pool.ry * 0.12
            const px = pool.x + (k - 2) * pool.rx * 0.34 + drift
            const py = pool.y + pool.ry * (0.15 + (k % 2) * 0.2) + rise
            ctx.globalAlpha = clamp(0.1 * E * (0.75 + 0.25 * Math.sin(t * 0.3 + k)), 0, 0.25)
            blob(green, px, py, pool.rx * 0.4, pool.ry * 0.62)
          }
        }
        ctx.globalAlpha = 1
        ctx.globalCompositeOperation = 'source-over'
      }
    },
    [reduced],
  )

  useCanvasLoop(ref, setup, { animate: !reduced, scale: 0.5, reactToLight: true })
  return <canvas ref={ref} className="chamber__canvas chamber__canvas--add" aria-hidden="true" />
}
