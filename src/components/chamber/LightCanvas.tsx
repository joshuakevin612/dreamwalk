import { useCallback, useRef } from 'react'
import { usePrefersReducedMotion } from '../../usePrefersReducedMotion'
import { flicker, getSoftSprite, placeCandles } from './candles'
import { doorway, floorEllipse, type Geo } from './geometry'
import { clamp } from './rng'
import { getCircle, getLevel } from './lightState'
import { useCanvasLoop, type FrameFn } from './useCanvasLoop'

/**
 * Lighting for the room, drawn as a darkness mask over the stone: fill with near-black,
 * then punch warm pools out of it for every flame, the doorway and the
 * spell circle's green fire. Colour is added on top so amber, crimson and green mix.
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
      const ember = getSoftSprite('255,120,40')
      const crimson = getSoftSprite('139,26,26')
      const green = getSoftSprite('60,255,143')
      const { S, cx, hy, f, baseY } = geo
      const door = doorway(geo)
      const pool = floorEllipse(geo, geo.ringR * 1.75)
      const inner = floorEllipse(geo, geo.ringR * 0.9)

      // pillars the green wash should graze: [x, mid-y, half-height]
      const Zw = 14
      const Hc = 1 + ((hy - h * 0.02) * Zw) / f
      const pillars = ([
        [0.62 * 0.27 * w * (Zw / 12.4), 12.4],
        [0.8 * 0.27 * w * (Zw / 7.2), 7.2],
      ] as [number, number][]).flatMap(([dx, Z]) => {
        const top = hy - ((Hc - 1) * f) / Z
        const bot = hy + f / Z
        return [cx - dx, cx + dx].map((x) => ({ x, y: (top + bot) / 2, hh: (bot - top) / 2, Z }))
      })

      const blob = (img: HTMLCanvasElement, x: number, y: number, rx: number, ry: number) =>
        ctx.drawImage(img, x - rx, y - ry, rx * 2, ry * 2)

      return (t) => {
        const tt = reduced ? 3.2 : t
        const lev = Math.min(getLevel(t), 1.8)
        const E = clamp(getCircle(t), 0, 1.9)
        const breathe = reduced ? 1 : 1 + 0.045 * Math.sin(t * 0.7) + 0.02 * Math.sin(t * 1.9)
        const exposure = 0.1 + 0.1 * Math.min(lev, 1)

        ctx.globalCompositeOperation = 'source-over'
        ctx.globalAlpha = 1
        ctx.clearRect(0, 0, w, h)
        ctx.fillStyle = 'rgba(2,1,3,0.87)'
        ctx.fillRect(0, 0, w, h)

        // punch the light out of the dark: a base exposure so the architecture reads
        ctx.globalCompositeOperation = 'destination-out'
        ctx.globalAlpha = exposure
        ctx.fillStyle = '#fff'
        ctx.fillRect(0, 0, w, h)

        // the far wall catches a wash of the whole ring's light
        ctx.globalAlpha = clamp(0.5 * lev * breathe, 0, 0.8)
        ctx.save()
        ctx.translate(cx, hy - h * 0.06)
        ctx.scale(1, 0.62)
        ctx.drawImage(white, -w * 0.55, -w * 0.55, w * 1.1, w * 1.1)
        ctx.restore()

        // the warm doorway is the brightest thing in the back wall
        ctx.globalAlpha = clamp(0.75 * Math.min(lev, 1.2), 0, 0.9)
        blob(white, door.x, door.y, door.r * 1.5, door.r * 1.7)

        const I: number[] = []
        for (let n = 0; n < list.length; n++) {
          const p = list[n]
          const k = (reduced ? 1 : flicker(p.spec.seed, tt)) * lev * breathe
          I.push(k)
          const rP = S * 0.34 * p.sc
          ctx.globalAlpha = clamp(0.4 * k, 0, 0.7)
          ctx.save()
          ctx.translate(p.x, p.y)
          ctx.scale(1, 0.4)
          ctx.drawImage(white, -rP, -rP, rP * 2, rP * 2)
          ctx.restore()
          const rW = S * 0.22 * p.sc
          ctx.globalAlpha = clamp(0.2 * k, 0, 0.4)
          ctx.drawImage(white, p.fx - rW, p.fy - rW, rW * 2, rW * 2)
        }

        // the circle reveals the floor, the wall and the pillars behind him
        if (E > 0.005) {
          ctx.globalAlpha = clamp(0.6 * E, 0, 0.85)
          blob(white, pool.x, pool.y, pool.rx, pool.ry)
          ctx.globalAlpha = clamp(0.4 * E, 0, 0.8)
          blob(white, cx, hy - h * 0.08, w * 0.34, h * 0.3)
          ctx.globalAlpha = clamp(0.35 * E, 0, 0.7)
          for (const p of pillars) blob(white, p.x, p.y, (f * 0.75) / p.Z, p.hh * 0.9)
        }

        // warm and crimson colour on top of the revealed stone
        ctx.globalCompositeOperation = 'lighter'
        for (let n = 0; n < list.length; n++) {
          const p = list[n]
          const rP = S * 0.3 * p.sc
          ctx.globalAlpha = clamp(0.06 * I[n], 0, 0.16)
          ctx.save()
          ctx.translate(p.x, p.y)
          ctx.scale(1, 0.4)
          ctx.drawImage(amber, -rP, -rP, rP * 2, rP * 2)
          ctx.restore()
        }
        // stone walls lit deep red-orange
        const lv = Math.min(lev, 1.2)
        ctx.globalAlpha = 0.34 * lv * breathe
        blob(crimson, cx, hy - h * 0.12, w * 0.62, h * 0.5)
        ctx.globalAlpha = 0.16 * lv * breathe
        blob(ember, cx - w * 0.36, hy - h * 0.05, w * 0.26, h * 0.42)
        blob(ember, cx + w * 0.36, hy - h * 0.05, w * 0.26, h * 0.42)
        // doorway glow
        ctx.globalAlpha = 0.34 * lv
        blob(ember, door.x, door.y, door.r * 1.25, door.r * 1.5)
        ctx.globalAlpha = 0.18 * lv
        blob(amber, door.x, door.bottom - door.r * 0.2, door.r * 1.8, door.r * 0.6)
        // deep red ambient bounce: one smooth haze in the dark, breathing very slowly
        const haze = (reduced ? 1 : 1 + 0.06 * Math.sin(t * 0.35)) * lv
        ctx.globalAlpha = 0.2 * haze
        blob(crimson, cx - w * 0.3, hy - h * 0.2, w * 0.42, h * 0.5)
        blob(crimson, cx + w * 0.3, hy - h * 0.2, w * 0.42, h * 0.5)
        ctx.globalAlpha = 0.14 * haze
        blob(crimson, cx, hy - h * 0.34, w * 0.7, h * 0.3)

        // green fire from the spell circle: floor pool, wall wash, pillars
        if (E > 0.005) {
          ctx.globalAlpha = clamp(0.6 * E, 0, 0.9)
          blob(green, pool.x, pool.y, pool.rx, pool.ry)
          ctx.globalAlpha = clamp(0.5 * E, 0, 0.85)
          blob(green, inner.x, inner.y, inner.rx, inner.ry)
          // wide, low-alpha bloom so the glow falls off smoothly up the figure
          ctx.globalAlpha = clamp(0.07 * E, 0, 0.2)
          blob(green, cx, geo.circleCy - geo.Sc * 0.1, S * 0.9, S * 0.8)
          ctx.globalAlpha = clamp(0.13 * E, 0, 0.35)
          blob(green, cx, geo.circleCy, geo.Sc * 0.75, geo.Sc * 0.6)
          ctx.globalAlpha = clamp(0.17 * E, 0, 0.4)
          blob(green, cx, hy - h * 0.08, w * 0.3, h * 0.26)
          ctx.globalAlpha = clamp(0.2 * E, 0, 0.45)
          for (const p of pillars) blob(green, p.x, p.y + p.hh * 0.25, (f * 0.55) / p.Z, p.hh * 0.7)
          // a thin green rim where the floor meets the wall behind the circle
          ctx.globalAlpha = clamp(0.1 * E, 0, 0.25)
          blob(green, cx, baseY - S * 0.22, w * 0.4, S * 0.1)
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
