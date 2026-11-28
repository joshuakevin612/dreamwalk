import { useCallback, useEffect, useRef, useState } from 'react'
import { usePrefersReducedMotion } from '../../usePrefersReducedMotion'
import { CANDLES, flicker } from './candles'
import type { Geo } from './geometry'
import { getAwakeness, getCircle, getFlare, getLevel } from './lightState'
import {
  loadPlate,
  moonCloud,
  PLATE_BOUNDS,
  PLATE_BOUNDS_M,
  PLATE_NAMES,
  plateRect,
  TAPESTRY,
  type PlateName,
} from './plate'
import { clamp } from './rng'
import { useCanvasLoop, type FrameFn } from './useCanvasLoop'

type Plates = Record<PlateName, HTMLImageElement> & { tapestry: HTMLImageElement }

/** Loads the desktop or mobile set of Blender light layers. */
function usePlates(mobile: boolean): Plates | null {
  const [plates, setPlates] = useState<Plates | null>(null)
  useEffect(() => {
    let live = true
    const sfx = mobile ? '-m' : ''
    Promise.all([...PLATE_NAMES.map((n) => loadPlate(`${n}${sfx}.webp`)), loadPlate('tapestry.webp')])
      .then((imgs) => {
        if (!live) return
        const out = { tapestry: imgs[PLATE_NAMES.length] } as Plates
        PLATE_NAMES.forEach((n, i) => (out[n] = imgs[i]))
        setPlates(out)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [mobile])
  return plates
}

/** Average flicker of the whole candle ring: many flames, so it wavers gently, never strobes. */
function ringFlicker(t: number): number {
  let s = 0
  for (let i = 0; i < 6; i++) s += flicker(CANDLES[i * 7].seed, t)
  return s / 6
}

/**
 * The ritual chamber. Blender renders the room once per light source (scripts/chamber_render.py);
 * light adds up, so each frame stacks the layers with its own live strength: a near-black base,
 * moonlight under drifting cloud, the candle ring's flicker, the spell circle's green and the
 * wall runes breathing with it. The tapestry is a separate cut-out that stirs in the draught.
 */
export default function RoomCanvas() {
  const reduced = usePrefersReducedMotion()
  const ref = useRef<HTMLCanvasElement>(null)
  const [mobile, setMobile] = useState(() => window.innerWidth < 768)
  useEffect(() => {
    const on = () => setMobile(window.innerWidth < 768)
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  const plates = usePlates(mobile)

  const setup = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, geo: Geo): FrameFn => {
      const r = plateRect(geo, geo.mobile ? PLATE_BOUNDS_M : PLATE_BOUNDS)
      const tap = plateRect(geo, TAPESTRY)
      const loadedAt = performance.now() / 1000
      const add = (img: HTMLImageElement, k: number) => {
        // light is additive; strengths over 1 are drawn as repeated passes
        for (let left = k; left > 0.003; left -= 1) {
          ctx.globalAlpha = Math.min(1, left)
          ctx.drawImage(img, r.x, r.y, r.w, r.h)
        }
      }
      const strips = 36

      return (t) => {
        const tt = reduced ? 40 : t
        ctx.globalCompositeOperation = 'source-over'
        ctx.globalAlpha = 1
        ctx.fillStyle = '#010101'
        ctx.fillRect(0, 0, w, h)
        if (!plates) return
        const fadeIn = reduced ? 1 : clamp((t - loadedAt) / 1.2, 0, 1)
        const lev = Math.min(getLevel(t), 1.8)
        const awake = getAwakeness(t)
        const E = clamp(getCircle(t), 0, 1.9)
        const flare = reduced ? 0 : getFlare(t)

        // base: barely-there ambient plus the altar, shelf and candelabrum candles
        ctx.globalAlpha = fadeIn * clamp(0.55 + 0.45 * awake + 0.15 * (lev - 1), 0.4, 1.15)
        ctx.drawImage(plates.base, r.x, r.y, r.w, r.h)

        ctx.globalCompositeOperation = 'lighter'
        // moonlight: clouds drift across it; it stutters when the circle flares
        const cloud = reduced ? 0.85 : moonCloud(tt)
        const stutter = flare > 0.02 ? 1 - 0.5 * flare * (0.5 + 0.5 * Math.sin(t * 47)) : 1
        add(plates.moon, fadeIn * 0.62 * cloud * stutter * (0.55 + 0.45 * awake))

        // the candle ring: bows and dims as the flare's gust hits, then recovers
        const fl = reduced ? 1 : ringFlicker(tt)
        add(plates.ring, fadeIn * clamp(lev * 0.92 * fl * (1 - 0.35 * flare), 0, 1.9))

        // the spell circle's green
        if (E > 0.004) add(plates.green, fadeIn * E * 0.85)

        // runes: faint breathing in sync with the circle, a hard pulse on flare
        const breathe = reduced ? 1 : 0.72 + 0.28 * Math.sin(t * 0.9 - 0.6)
        const runes = E * 0.8 * breathe + flare * 1.3 * Math.min(1, E + 0.3)
        if (runes > 0.004) add(plates.runes, fadeIn * runes)

        // tapestry: hung from a rod, its lower edge stirs in slow draughts
        ctx.globalCompositeOperation = 'source-over'
        ctx.globalAlpha = fadeIn * clamp(0.45 + 0.4 * awake + 0.15 * lev, 0, 1)
        const img = plates.tapestry
        const sh = img.naturalHeight / strips
        const dh = tap.h / strips
        const gust = reduced ? 0 : 0.6 + 0.4 * Math.sin(t * 0.17) + flare * 2.2
        for (let i = 0; i < strips; i++) {
          const v = i / strips
          const sway = reduced
            ? 0
            : (Math.sin(t * 0.9 + v * 3.1) * 0.6 + Math.sin(t * 2.3 + v * 7.0) * 0.25) * Math.pow(v, 1.6) * tap.w * 0.035 * gust
          ctx.drawImage(img, 0, i * sh, img.naturalWidth, sh + 1, tap.x + sway, tap.y + i * dh, tap.w, dh + 0.6)
        }
        ctx.globalAlpha = 1
      }
    },
    [plates, reduced],
  )

  useCanvasLoop(ref, setup, { animate: !reduced, reactToLight: true })
  return <canvas ref={ref} className="chamber__canvas par-bg" aria-hidden="true" />
}
