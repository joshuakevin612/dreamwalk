import { useEffect, type RefObject } from 'react'
import { computeGeo, type Geo } from './geometry'
import { onLightChange } from './lightState'

/** Draws one frame. `t` is seconds, `dt` is seconds since the last frame. */
export type FrameFn = (t: number, dt: number) => void

interface Options {
  /** Run a requestAnimationFrame loop. When false the canvas is drawn once per resize. */
  animate: boolean
  /** Extra resolution factor, e.g. 0.5 for soft light maps. */
  scale?: number
  /** Redraw when the light level changes (needed when not animating). */
  reactToLight?: boolean
}

/**
 * Sizes a full-viewport canvas (devicePixelRatio capped at 1.5), calls `setup` on every
 * resize to build caches and get a frame function, and runs one rAF loop that pauses
 * while the tab is hidden.
 */
export function useCanvasLoop(
  ref: RefObject<HTMLCanvasElement | null>,
  setup: (ctx: CanvasRenderingContext2D, w: number, h: number, geo: Geo) => FrameFn,
  { animate, scale = 1, reactToLight = false }: Options,
): void {
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let frame: FrameFn = () => {}
    let raf = 0
    let last = performance.now()
    let timer = 0

    const build = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5) * scale
      const w = window.innerWidth
      const h = window.innerHeight
      canvas.width = Math.max(1, Math.round(w * dpr))
      canvas.height = Math.max(1, Math.round(h * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      frame = setup(ctx, w, h, computeGeo(w, h))
      frame(performance.now() / 1000, 0)
    }

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1)
      last = now
      frame(now / 1000, dt)
      raf = requestAnimationFrame(loop)
    }
    const start = () => {
      cancelAnimationFrame(raf)
      last = performance.now()
      raf = requestAnimationFrame(loop)
    }
    const onVisibility = () => {
      cancelAnimationFrame(raf)
      if (animate && !document.hidden) start()
    }
    const onResize = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(build, 180)
    }

    build()
    if (animate && !document.hidden) start()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('resize', onResize)
    const offLight =
      reactToLight && !animate ? onLightChange(() => frame(performance.now() / 1000, 0)) : () => {}
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('resize', onResize)
      offLight()
    }
  }, [ref, setup, animate, scale, reactToLight])
}
