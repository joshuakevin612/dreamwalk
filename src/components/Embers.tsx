import { useEffect, useRef } from 'react'
import { usePrefersReducedMotion } from '../usePrefersReducedMotion'
import './Embers.css'

interface Ember {
  x: number
  y: number
  r: number
  vy: number
  drift: number
  phase: number
  gold: boolean
}

const COUNT = 70

export default function Embers() {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduced = usePrefersReducedMotion()

  useEffect(() => {
    const canvas = ref.current
    if (!canvas || reduced) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let w = 0
    let h = 0
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()

    const spawn = (anywhere: boolean): Ember => ({
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : h + 10,
      r: 0.6 + Math.random() * 1.8,
      vy: 8 + Math.random() * 26,
      drift: 6 + Math.random() * 14,
      phase: Math.random() * Math.PI * 2,
      gold: Math.random() < 0.08,
    })
    const embers = Array.from({ length: COUNT }, () => spawn(true))

    let raf = 0
    let last = performance.now()
    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      ctx.clearRect(0, 0, w, h)
      for (let i = 0; i < embers.length; i++) {
        const e = embers[i]
        e.y -= e.vy * dt
        e.phase += dt * 0.8
        const x = e.x + Math.sin(e.phase) * e.drift
        if (e.y < -10) {
          embers[i] = spawn(false)
          continue
        }
        const fade = Math.min(1, e.y / (h * 0.25)) * Math.min(1, (h - e.y) / 60)
        ctx.globalAlpha = Math.max(0, fade) * 0.85
        ctx.fillStyle = e.gold ? '#e8b95a' : '#3cff8f'
        ctx.shadowColor = ctx.fillStyle
        ctx.shadowBlur = 8
        ctx.beginPath()
        ctx.arc(x, e.y, e.r, 0, Math.PI * 2)
        ctx.fill()
      }
      raf = requestAnimationFrame(frame)
    }

    const start = () => {
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    const onVisibility = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden) start()
    }
    if (!document.hidden) start()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('resize', resize)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('resize', resize)
    }
  }, [reduced])

  return <canvas ref={ref} className="embers" aria-hidden="true" />
}
