import { useCallback, useRef } from 'react'
import { usePrefersReducedMotion } from '../../usePrefersReducedMotion'
import { flicker, getSoftSprite, placeCandles } from './candles'
import { clamp } from './rng'
import { getAwakeness, getLevel } from './lightState'
import { useCanvasLoop, type FrameFn } from './useCanvasLoop'
import type { Geo } from './geometry'

/**
 * Lighting for the room, drawn as a darkness mask over the stone: fill with near-black,
 * then punch warm pools out of it for every flame. The result breathes with the flicker.
 * It runs at half resolution because the pools are soft anyway.
 */
export default function LightCanvas() {
  const reduced = usePrefersReducedMotion()
  const ref = useRef<HTMLCanvasElement>(null)

  const setup = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, geo: Geo): FrameFn => {
      const list = placeCandles(geo)
      const white = getSoftSprite('255,255,255')
      const amber = getSoftSprite('200,100,30')
      const crimson = getSoftSprite('139,26,26')
      const green = getSoftSprite('60,255,143')
      const { S, cx, hy, baseY, stageCy } = geo

      return (t) => {
        const tt = reduced ? 3.2 : t
        const lev = Math.min(getLevel(t), 1.8)
        const aw = getAwakeness(t)
        const breathe = reduced ? 1 : 1 + 0.045 * Math.sin(t * 0.7) + 0.02 * Math.sin(t * 1.9)

        ctx.globalCompositeOperation = 'source-over'
        ctx.globalAlpha = 1
        ctx.clearRect(0, 0, w, h)
        ctx.fillStyle = 'rgba(2,1,3,0.95)'
        ctx.fillRect(0, 0, w, h)

        // punch the light out of the dark
        ctx.globalCompositeOperation = 'destination-out'
        ctx.globalAlpha = 0.05
        ctx.fillStyle = '#fff'
        ctx.fillRect(0, 0, w, h)

        // the far wall catches a wash of the whole ring's light
        ctx.globalAlpha = clamp(0.5 * lev * breathe, 0, 0.9)
        ctx.save()
        ctx.translate(cx, hy - h * 0.06)
        ctx.scale(1, 0.62)
        ctx.drawImage(white, -w * 0.55, -w * 0.55, w * 1.1, w * 1.1)
        ctx.restore()

        const I: number[] = []
        for (let n = 0; n < list.length; n++) {
          const p = list[n]
          const k = (reduced ? 1 : flicker(p.spec.seed, tt)) * lev * breathe
          I.push(k)
          const rP = S * 0.5 * p.sc
          ctx.globalAlpha = clamp(0.62 * k, 0, 0.95)
          ctx.save()
          ctx.translate(p.x, p.y)
          ctx.scale(1, 0.4)
          ctx.drawImage(white, -rP, -rP, rP * 2, rP * 2)
          ctx.restore()
          const rW = S * 0.3 * p.sc
          ctx.globalAlpha = clamp(0.3 * k, 0, 0.6)
          ctx.drawImage(white, p.fx - rW, p.fy - rW, rW * 2, rW * 2)
        }

        // his own green light reveals the room around him
        if (aw > 0) {
          ctx.globalAlpha = 0.5 * aw
          ctx.drawImage(white, cx - S * 0.62, stageCy - S * 0.25 - S * 0.62, S * 1.24, S * 1.24)
        }

        // warm and crimson colour on top of the revealed stone
        ctx.globalCompositeOperation = 'lighter'
        for (let n = 0; n < list.length; n++) {
          const p = list[n]
          const rP = S * 0.42 * p.sc
          ctx.globalAlpha = clamp(0.11 * I[n], 0, 0.3)
          ctx.save()
          ctx.translate(p.x, p.y)
          ctx.scale(1, 0.4)
          ctx.drawImage(amber, -rP, -rP, rP * 2, rP * 2)
          ctx.restore()
        }
        ctx.globalAlpha = 0.16 * breathe
        ctx.drawImage(crimson, cx - w * 0.6, hy - h * 0.42, w * 1.2, h * 0.9)
        if (aw > 0) {
          ctx.globalAlpha = 0.2 * aw * breathe
          ctx.save()
          ctx.translate(cx, baseY)
          ctx.scale(1, 0.32)
          ctx.drawImage(green, -S * 0.78, -S * 0.78, S * 1.56, S * 1.56)
          ctx.restore()
          ctx.globalAlpha = 0.07 * aw
          ctx.drawImage(green, cx - S * 0.5, stageCy - S * 0.3 - S * 0.5, S, S)
        }
        ctx.globalAlpha = 1
        ctx.globalCompositeOperation = 'source-over'
      }
    },
    [reduced],
  )

  useCanvasLoop(ref, setup, { animate: !reduced, scale: 0.5, reactToLight: true })
  return <canvas ref={ref} className="chamber__canvas par-bg" aria-hidden="true" />
}
