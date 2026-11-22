import { useCallback, useRef } from 'react'
import { usePrefersReducedMotion } from '../usePrefersReducedMotion'
import { useCanvasLoop, type FrameFn } from './chamber/useCanvasLoop'
import { clamp } from './chamber/rng'
import type { Geo } from './chamber/geometry'
import './Embers.css'

type Kind = 'amber' | 'red' | 'green' | 'dust'

interface Ember {
  x: number
  y: number
  vy: number
  drift: number
  phase: number
  size: number
  kind: Kind
  age: number
  life: number
}

function dot(rgb: string): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = c.height = 32
  const ctx = c.getContext('2d')
  if (ctx) {
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
    g.addColorStop(0, `rgba(${rgb},1)`)
    g.addColorStop(0.25, `rgba(${rgb},0.6)`)
    g.addColorStop(1, `rgba(${rgb},0)`)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 32, 32)
  }
  return c
}

/** Drifting sparks and dust: amber and red from the flames, a few green motes. */
export default function Embers() {
  const reduced = usePrefersReducedMotion()
  const ref = useRef<HTMLCanvasElement>(null)

  const setup = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, geo: Geo): FrameFn => {
      const sprites: Record<Kind, HTMLCanvasElement> = {
        amber: dot('255,179,71'),
        red: dot('214,72,40'),
        green: dot('60,255,143'),
        dust: dot('255,232,200'),
      }
      const count = geo.mobile ? 40 : 90
      const pick = (): Kind => {
        const r = Math.random()
        return r < 0.4 ? 'amber' : r < 0.62 ? 'red' : r < 0.68 ? 'green' : 'dust'
      }
      const spawn = (anywhere: boolean): Ember => {
        const kind = pick()
        const dust = kind === 'dust'
        return {
          x: geo.cx + (Math.random() + Math.random() - 1) * w * 0.5,
          y: anywhere ? geo.hy * 0.4 + Math.random() * (h - geo.hy * 0.4) : geo.baseY + Math.random() * geo.S * 0.25,
          vy: dust ? 3 + Math.random() * 6 : 14 + Math.random() * 34,
          drift: 4 + Math.random() * 16,
          phase: Math.random() * Math.PI * 2,
          size: dust ? 3 + Math.random() * 3 : kind === 'green' ? 6 + Math.random() * 4 : 5 + Math.random() * 7,
          kind,
          age: anywhere ? Math.random() * 6 : 0,
          life: 5 + Math.random() * 7,
        }
      }
      const list = Array.from({ length: count }, () => spawn(true))

      return (t, dt) => {
        ctx.clearRect(0, 0, w, h)
        ctx.globalCompositeOperation = 'lighter'
        for (let i = 0; i < list.length; i++) {
          const e = list[i]
          e.age += dt
          e.y -= e.vy * dt
          e.phase += dt * 0.9
          if (e.age > e.life || e.y < h * 0.04) {
            list[i] = spawn(false)
            continue
          }
          const x = e.x + Math.sin(e.phase) * e.drift
          const fade = Math.min(1, e.age / 0.8) * Math.min(1, (e.life - e.age) / 1.5)
          const twinkle = e.kind === 'dust' ? 0.5 : 0.65 + 0.35 * Math.sin(t * 7 + e.phase * 3)
          ctx.globalAlpha = clamp(fade * twinkle * (e.kind === 'dust' ? 0.5 : 0.95), 0, 1)
          const s = e.size
          ctx.drawImage(sprites[e.kind], x - s / 2, e.y - s / 2, s, s)
        }
        ctx.globalAlpha = 1
        ctx.globalCompositeOperation = 'source-over'
      }
    },
    [],
  )

  useCanvasLoop(ref, setup, { animate: !reduced })
  return <canvas ref={ref} className="embers" aria-hidden="true" />
}
