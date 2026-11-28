import { useCallback, useRef } from 'react'
import { usePrefersReducedMotion } from '../../usePrefersReducedMotion'
import { flicker, getHaloSprite, getSoftSprite, placeCandles } from './candles'
import { floorEllipse, type Geo } from './geometry'
import { getAwakeness, getFlare } from './lightState'
import { lancet, MOON, moonCloud, project3 } from './plate'
import { clamp } from './rng'
import { getCircle, getLevel } from './lightState'
import { useCanvasLoop, type FrameFn } from './useCanvasLoop'

/**
 * Screen-blended bloom drawn over everything but the UI: huge soft halos on the flames, a cold
 * bloom round the moon window, and the circle's green light (hot ring core, bloom, cloak and floor spill).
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
      const { Sc: S, cx, circleCy: stageCy } = geo
      const moonGlow = getSoftSprite('150,168,198')
      const win = lancet(MOON.x, MOON.width, MOON.sill, MOON.spring, MOON.apex)
        .map(([u, v]) => project3(geo, u, v, MOON.z))
        .filter((p): p is { x: number; y: number; k: number } => !!p)
      const wx = win.reduce((a, p) => a + p.x, 0) / Math.max(1, win.length)
      const wy = win.reduce((a, p) => a + p.y, 0) / Math.max(1, win.length)
      const wk = win.length ? win[0].k : 0
      const pool = floorEllipse(geo, geo.ringR * 1.9)
      // ring bloom sprite: normalised radius 1 = Z/2; the ring sits at 0.76 of it
      const Z = S * 1.3
      const ringR = Z / 2
      const ringSprite = document.createElement('canvas')
      ringSprite.width = ringSprite.height = 256
      const sg = ringSprite.getContext('2d')
      if (sg) {
        const g = sg.createRadialGradient(128, 128, 0, 128, 128, 128)
        g.addColorStop(0.5, 'rgba(11,107,58,0)')
        g.addColorStop(0.68, 'rgba(11,107,58,0.3)')
        g.addColorStop(0.735, 'rgba(60,255,143,0.7)')
        g.addColorStop(0.758, 'rgba(200,255,225,1)')
        g.addColorStop(0.78, 'rgba(60,255,143,0.7)')
        g.addColorStop(0.84, 'rgba(11,107,58,0.32)')
        g.addColorStop(1, 'rgba(11,107,58,0)')
        sg.fillStyle = g
        sg.fillRect(0, 0, 256, 256)
      }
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

        // the moon window bleeds cold light into the haze around it
        const flare = reduced ? 0 : getFlare(t)
        const mk = (reduced ? 0.85 : moonCloud(tt)) * (0.55 + 0.45 * getAwakeness(t)) * (1 - 0.4 * flare)
        ctx.globalAlpha = clamp(0.2 * mk, 0, 0.3)
        blob(moonGlow, wx, wy, wk * MOON.width * 1.6, wk * (MOON.apex - MOON.sill) * 1.1)

        // all circle light fades out below E 0.3, so a dormant circle leaves no ghost halo
        const fade = Math.min(1, E / 0.3)
        if (E > 0.005) {
          const hot = clamp((0.35 + 0.5 * E) * fade, 0, 1)
          const pulse = reduced ? 1 : 1 + 0.03 * Math.sin(t * 1.3)
          // the ring itself: hot light-green core falling off to deep green, as emitted light
          ctx.globalAlpha = clamp(hot * pulse, 0, 1)
          blob(ringSprite, cx, stageCy, ringR, ringR)
          // the lit disc inside the ring and a wide bloom around it
          ctx.globalAlpha = clamp(0.1 * E * fade, 0, 0.22)
          blob(green, cx, stageCy, S * 0.52, S * 0.52)
          ctx.globalAlpha = clamp(0.08 * E * fade, 0, 0.2)
          blob(green, cx, stageCy, S * 0.95, S * 0.8)
          // light thrown up onto the cloak's lower edge and the hands
          ctx.globalAlpha = clamp(0.07 * E * fade, 0, 0.16)
          blob(green, cx, stageCy + S * 0.08, S * 0.5, S * 0.3)
          // one continuous spill across the floor in front of the circle
          ctx.globalAlpha = clamp(0.14 * E * fade, 0, 0.3)
          blob(green, pool.x, pool.y + pool.ry * 0.25, pool.rx * 0.85, pool.ry * 0.9)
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
