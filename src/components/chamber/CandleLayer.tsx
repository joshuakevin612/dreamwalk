import { useCallback, useRef } from 'react'
import { usePrefersReducedMotion } from '../../usePrefersReducedMotion'
import { drawCandleBody, flicker, getFlameSprite, getHaloSprite, getSoftSprite, placeCandles, sway } from './candles'
import { clamp } from './rng'
import { getCircle, getLevel } from './lightState'
import { useCanvasLoop, type FrameFn } from './useCanvasLoop'
import type { Geo } from './geometry'

/**
 * Half of the candle ring. "back" candles sit behind the sorcerer, "front" ones in front of
 * him. Each layer is two canvases: wax bodies painted once, flames repainted every frame.
 */
export default function CandleLayer({ layer }: { layer: 'back' | 'front' }) {
  const reduced = usePrefersReducedMotion()
  const bodies = useRef<HTMLCanvasElement>(null)
  const flames = useRef<HTMLCanvasElement>(null)
  const isFront = layer === 'front'

  const setupBodies = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, geo: Geo): FrameFn => {
      const list = placeCandles(geo).filter((p) => p.front === isFront)
      return () => {
        ctx.clearRect(0, 0, w, h)
        for (const p of list) drawCandleBody(ctx, p)
      }
    },
    [isFront],
  )

  const setupFlames = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, geo: Geo): FrameFn => {
      const list = placeCandles(geo).filter((p) => p.front === isFront)
      const flame = getFlameSprite()
      const halo = getHaloSprite()
      const green = getSoftSprite('60,255,143')
      const cxm = geo.cx
      return (t) => {
        const tt = reduced ? 3.2 : t
        const lev = Math.min(getLevel(t), 1.7)
        const circ = Math.min(getCircle(t), 1.8)
        ctx.clearRect(0, 0, w, h)
        ctx.globalCompositeOperation = 'lighter'
        for (const p of list) {
          const seed = p.spec.seed
          const i = reduced ? 1 : flicker(seed, tt)
          const sw = reduced ? 0 : sway(seed, tt)
          const hs = (0.5 + 0.5 * Math.min(lev, 1.4)) * i
          const wide = 0.8 + 0.2 * Math.min(lev, 1.4)
          const k = (p.fh * hs) / 96

          // the wax glows translucently around the flame
          const topY = p.y - p.ch
          const wr = p.cw * 0.9
          ctx.globalAlpha = clamp(0.1 * lev * i, 0, 0.25)
          ctx.drawImage(halo, p.x - wr, topY - wr * 0.7, wr * 2, wr * 1.5)

          // green from the circle catches the top and the side facing it
          if (circ > 0.01) {
            const near = clamp(0.45 + p.sc * 0.4, 0.4, 1)
            const toward = p.x < cxm ? 1 : -1
            ctx.globalAlpha = clamp(0.6 * circ * near, 0, 0.95)
            ctx.drawImage(green, p.x - p.cw * 0.8, topY - p.cw * 0.5, p.cw * 1.6, p.cw)
            ctx.globalAlpha = clamp(0.5 * circ * near, 0, 0.85)
            ctx.drawImage(green, p.x + toward * p.cw * 0.1 - p.cw * 0.6, topY, p.cw * 1.2, p.ch * 0.9)
          }

          // large soft amber halo around the flame
          const hr = p.fh * (2.0 + 0.6 * lev) * (0.9 + 0.2 * i)
          ctx.globalAlpha = clamp(0.24 * lev * (0.7 + 0.5 * i), 0, 0.6)
          ctx.drawImage(halo, p.fx - hr, p.fy - p.fh * 0.5 * hs - hr, hr * 2, hr * 2)

          // the flame itself, leaning with the draught
          ctx.save()
          ctx.translate(p.fx, p.fy)
          ctx.transform(1, 0, sw * 0.2, 1, 0, 0)
          ctx.globalAlpha = clamp(0.4 + 0.6 * Math.pow(lev, 0.8), 0, 1)
          ctx.drawImage(flame, -32 * k * wide, -118 * k, 64 * k * wide, 128 * k)
          ctx.restore()
        }
        ctx.globalAlpha = 1
        ctx.globalCompositeOperation = 'source-over'
      }
    },
    [isFront, reduced],
  )

  useCanvasLoop(bodies, setupBodies, { animate: false })
  useCanvasLoop(flames, setupFlames, { animate: !reduced, reactToLight: true })

  return (
    <>
      <canvas ref={bodies} className="chamber__canvas par-candles" aria-hidden="true" />
      <canvas ref={flames} className="chamber__canvas chamber__canvas--add par-candles" aria-hidden="true" />
    </>
  )
}
