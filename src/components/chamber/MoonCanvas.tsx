import { useCallback, useRef } from 'react'
import { usePrefersReducedMotion } from '../../usePrefersReducedMotion'
import { getSoftSprite } from './candles'
import type { Geo } from './geometry'
import { getAwakeness, getFlare, getLevel } from './lightState'
import { CHAINS, lancet, MOON, moonCloud, project3 } from './plate'
import { clamp, mulberry32, smoothstep, tileNoise } from './rng'
import { useCanvasLoop, type FrameFn } from './useCanvasLoop'

type V3 = [number, number, number]
const L: V3 = MOON.dir

/** Clip a world polygon to the half-space Y >= 0 (above the floor). */
function clipFloor(poly: V3[]): V3[] {
  const out: V3[] = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    if (a[1] >= 0) out.push(a)
    if (a[1] >= 0 !== b[1] >= 0) {
      const k = a[1] / (a[1] - b[1])
      out.push([a[0] + (b[0] - a[0]) * k, 0, a[2] + (b[2] - a[2]) * k])
    }
  }
  return out
}

/** Clip a 2D outline to u in [lo, hi]. */
function clipU(poly: [number, number][], lo: number, hi: number): [number, number][] {
  let p = poly
  for (const [edge, keep] of [
    [lo, (u: number) => u >= lo],
    [hi, (u: number) => u <= hi],
  ] as [number, (u: number) => boolean][]) {
    const out: [number, number][] = []
    for (let i = 0; i < p.length; i++) {
      const a = p[i]
      const b = p[(i + 1) % p.length]
      if (keep(a[0])) out.push(a)
      if (keep(a[0]) !== keep(b[0])) {
        const k = (edge - a[0]) / (b[0] - a[0])
        out.push([edge, a[1] + (b[1] - a[1]) * k])
      }
    }
    p = out
  }
  return p
}

/** Where a world point's moonlight entered: true if the ray back along the beam passes the window. */
function inBeam(P: V3): number {
  const t = (P[2] - MOON.z) / L[2]
  if (t < 0) return 0
  const u = P[0] - L[0] * t
  const v = P[1] - L[1] * t
  const half = MOON.width / 2
  const du = 1 - smoothstep(half - 0.12, half + 0.05, Math.abs(u - MOON.x))
  const dv = smoothstep(MOON.sill - 0.05, MOON.sill + 0.12, v) * (1 - smoothstep(MOON.apex - 0.5, MOON.apex, v))
  return du * dv
}

/**
 * The air of the room: a volumetric moonbeam with haze rolling through it and dust glittering
 * in it, iron chains swinging slowly in the dark (one through the beam, throwing a shadow into
 * the moon pool), and a few embers lifting off the candle ring. The beam's shape is cached per
 * resize; per frame only alphas, offsets and a few hundred small sprites move.
 */
export default function MoonCanvas() {
  const reduced = usePrefersReducedMotion()
  const ref = useRef<HTMLCanvasElement>(null)

  const setup = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, geo: Geo): FrameFn => {
      const P = (v: V3) => project3(geo, v[0], v[1], v[2])
      // ---- the beam volume: slices of the window panes stepped along the light, cached and blurred
      const q = 0.5
      const shaft = document.createElement('canvas')
      shaft.width = Math.max(1, Math.round(w * q))
      shaft.height = Math.max(1, Math.round(h * q))
      const sc = shaft.getContext('2d')
      const outline = lancet(MOON.x, MOON.width, MOON.sill, MOON.spring, MOON.apex)
      const barW = 0.03
      const edges = [MOON.x - MOON.width, MOON.x + MOON.bars[0] - barW, MOON.x + MOON.bars[0] + barW, MOON.x + MOON.bars[1] - barW, MOON.x + MOON.bars[1] + barW, MOON.x + MOON.width]
      const panes = [0, 2, 4].map((i) => clipU(outline, edges[i], edges[i + 1]))
      const tMax = MOON.apex / -L[1]
      const floorPool: { x: number; y: number }[][] = []
      if (sc) {
        sc.scale(q, q)
        const N = 46
        sc.globalCompositeOperation = 'lighter'
        for (let s = 0; s <= N; s++) {
          const t = (s / N) * tMax
          const a = 0.022 * (1 - 0.35 * (s / N))
          sc.fillStyle = `rgba(168,184,210,${a.toFixed(4)})`
          for (const pane of panes) {
            const poly = clipFloor(pane.map(([u, v]) => [u + L[0] * t, v + L[1] * t, MOON.z + L[2] * t] as V3))
            if (poly.length < 3) continue
            sc.beginPath()
            let ok = true
            poly.forEach((v, i) => {
              const p = P(v)
              if (!p) ok = false
              else if (i) sc.lineTo(p.x, p.y)
              else sc.moveTo(p.x, p.y)
            })
            if (ok) sc.fill()
          }
        }
        // the pool outline on the floor, for clipping the chain's shadow
        for (const pane of panes) {
          const pts = pane.map(([u, v]) => {
            const t = v / -L[1]
            return P([u + L[0] * t, 0, MOON.z + L[2] * t])
          })
          if (pts.every(Boolean)) floorPool.push(pts as { x: number; y: number }[])
        }
      }
      const soft = document.createElement('canvas')
      soft.width = shaft.width
      soft.height = shaft.height
      const so = soft.getContext('2d')
      if (so) {
        so.filter = `blur(${Math.max(2, geo.f * 0.004 * q).toFixed(1)}px)`
        so.drawImage(shaft, 0, 0)
        so.filter = 'none'
      }
      // ---- haze rolling through the beam: a noise tile masked by the shaft each frame
      const haze = document.createElement('canvas')
      haze.width = shaft.width
      haze.height = shaft.height
      const hz = haze.getContext('2d')
      const tile = document.createElement('canvas')
      tile.width = tile.height = 128
      const tc = tile.getContext('2d')
      if (tc) {
        const n = tileNoise(128, 91, 3, 4, 0.55)
        const img = tc.createImageData(128, 128)
        for (let i = 0; i < n.length; i++) {
          img.data[i * 4] = 190
          img.data[i * 4 + 1] = 202
          img.data[i * 4 + 2] = 222
          img.data[i * 4 + 3] = smoothstep(0.35, 0.8, n[i]) * 255
        }
        tc.putImageData(img, 0, 0)
      }
      const hazePat = hz ? hz.createPattern(tile, 'repeat') : null

      // ---- dust motes living inside the beam volume
      const rnd = mulberry32(77)
      const dust = Array.from({ length: geo.mobile ? 70 : 130 }, () => ({
        t: rnd(),
        u: (rnd() - 0.5) * MOON.width * 0.9,
        v: MOON.sill + rnd() * (MOON.apex - MOON.sill - 0.3),
        sp: 0.2 + rnd() * 0.8,
        ph: rnd() * 100,
        tw: 0.4 + rnd() * 2.4,
        sz: 0.5 + rnd() * rnd() * 1.6,
      }))
      const mote = getSoftSprite('220,228,240')
      const ember = getSoftSprite('255,160,70')

      // ---- embers lifting off the candle ring
      const embers = Array.from({ length: geo.mobile ? 8 : 16 }, () => ({
        a: rnd() * Math.PI * 2,
        r: geo.ringR * (0.85 + rnd() * 0.3),
        life: 5 + rnd() * 6,
        off: rnd() * 20,
        drift: (rnd() - 0.5) * 0.4,
      }))

      const linkLen = 0.085
      return (t) => {
        const tt = reduced ? 40 : t
        ctx.clearRect(0, 0, w, h)
        const lev = Math.min(getLevel(t), 1.6)
        const awake = getAwakeness(t)
        const flare = reduced ? 0 : getFlare(t)
        const cloud = reduced ? 0.85 : moonCloud(tt)
        const stutter = flare > 0.02 ? 1 - 0.5 * flare * (0.5 + 0.5 * Math.sin(t * 47)) : 1
        const moonK = cloud * stutter * (0.55 + 0.45 * awake)

        // beam
        ctx.globalCompositeOperation = 'lighter'
        ctx.globalAlpha = clamp(moonK * 0.95, 0, 1)
        ctx.drawImage(soft, 0, 0, w, h)
        if (hz && hazePat) {
          hz.globalCompositeOperation = 'source-over'
          hz.clearRect(0, 0, haze.width, haze.height)
          hz.drawImage(shaft, 0, 0)
          hz.globalCompositeOperation = 'source-in'
          for (const [sx, sy, sc2, al] of [
            [-11, 3, 2.4, 0.9],
            [7, -2, 1.5, 0.6],
          ] as [number, number, number, number][]) {
            hazePat.setTransform(new DOMMatrix([sc2, 0, 0, sc2, (tt * sx) % (128 * sc2), (tt * sy) % (128 * sc2)]))
            hz.globalAlpha = al
            hz.fillStyle = hazePat
            hz.fillRect(0, 0, haze.width, haze.height)
          }
          hz.globalAlpha = 1
          ctx.globalAlpha = clamp(moonK * 1.6, 0, 1)
          ctx.drawImage(haze, 0, 0, w, h)
        }

        // dust: drifting slowly, glinting as it turns in the light
        for (const d of dust) {
          const tb = ((d.t + tt * 0.004 * d.sp) % 1) * (MOON.apex / -L[1])
          const u = d.u + Math.sin(tt * 0.13 * d.sp + d.ph) * 0.12
          const v = d.v + Math.sin(tt * 0.09 * d.sp + d.ph * 1.7) * 0.15 - ((tt * 0.01 * d.sp) % 0.3)
          const pw: V3 = [MOON.x + u + L[0] * tb, v + L[1] * tb, MOON.z + L[2] * tb]
          if (pw[1] < 0.03) continue
          const p = P(pw)
          if (!p || p.x < -10 || p.x > w + 10 || p.y < -10 || p.y > h + 10) continue
          const glint = Math.pow(Math.max(0, Math.sin(tt * d.tw + d.ph)), 10)
          const a = (0.2 + 0.8 * glint) * moonK
          const s = Math.max(0.8, d.sz * p.k * 0.006) * (1 + glint * 0.8)
          ctx.globalAlpha = clamp(a, 0, 1)
          ctx.drawImage(mote, p.x - s * 2, p.y - s * 2, s * 4, s * 4)
        }

        // embers: rare sparks rising off the ring into the dark
        const ringLit = clamp(lev * awake, 0, 1.4)
        if (ringLit > 0.05 && !reduced) {
          for (const e of embers) {
            const age = ((tt + e.off) % e.life) / e.life
            const Y = 0.25 + age * 2.6
            const X = Math.cos(e.a) * e.r + Math.sin(tt * 0.7 + e.off) * 0.08 + e.drift * age
            const Z = geo.zc + Math.sin(e.a) * e.r
            const p = P([X, Y, Z])
            if (!p) continue
            const a = Math.sin(age * Math.PI) * (0.5 + 0.5 * Math.sin(tt * 9 + e.off * 3)) * 0.55 * ringLit
            const s = Math.max(0.8, p.k * 0.006)
            ctx.globalAlpha = clamp(a, 0, 1)
            ctx.drawImage(ember, p.x - s * 2, p.y - s * 2, s * 4, s * 4)
          }
        }

        // chains: dark iron, swinging slowly; moon-lit where they cross the beam
        ctx.globalCompositeOperation = 'source-over'
        for (const c of CHAINS) {
          const kick = flare * 0.14 * Math.sin(t * 5.5 + c.phase)
          const th = reduced ? 0 : c.amp * Math.sin(tt * 0.42 + c.phase) + c.amp * 0.4 * Math.sin(tt * 0.97 + c.phase * 2) + kick
          const twist = reduced ? 0 : 0.3 * Math.sin(tt * 0.3 + c.phase)
          const n = Math.floor(c.len / linkLen)
          const pts: V3[] = []
          for (let i = 0; i <= n; i++) {
            const s = i * linkLen
            // a hanging chain bends a little more toward its free end
            const bend = th * (1 + 0.25 * (s / c.len))
            pts.push([c.X + Math.sin(bend) * s, c.top - Math.cos(bend) * s, c.Z + Math.sin(twist) * 0.15 * (s / c.len)])
          }
          // shadow in the moon pool
          ctx.save()
          ctx.beginPath()
          for (const poly of floorPool) poly.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
          ctx.clip()
          ctx.lineCap = 'round'
          let started = false
          ctx.beginPath()
          for (const pw of pts) {
            const lit = inBeam(pw)
            if (lit < 0.2) {
              started = false
              continue
            }
            const tf = pw[1] / -L[1]
            const s = P([pw[0] + L[0] * tf, 0, pw[2] + L[2] * tf])
            if (!s) continue
            if (started) ctx.lineTo(s.x, s.y)
            else ctx.moveTo(s.x, s.y)
            started = true
          }
          const kf = geo.f / 6
          for (const [lw, al] of [
            [0.05, 0.18],
            [0.022, 0.32],
          ]) {
            ctx.lineWidth = lw * kf
            ctx.strokeStyle = `rgba(0,0,0,${(al * moonK).toFixed(3)})`
            ctx.stroke()
          }
          ctx.restore()

          // the links themselves
          for (let i = 0; i < n; i++) {
            const a = P(pts[i])
            const b = P(pts[i + 1])
            if (!a || !b) continue
            if (Math.max(a.y, b.y) < -20 || Math.min(a.x, b.x) > w + 20 || Math.max(a.x, b.x) < -20) continue
            const mx = (a.x + b.x) / 2
            const my = (a.y + b.y) / 2
            const ang = Math.atan2(b.y - a.y, b.x - a.x)
            const len = Math.hypot(b.x - a.x, b.y - a.y) * 0.62
            const wid = len * (i % 2 ? 0.16 : 0.5)
            const lit = inBeam(pts[i]) * moonK
            const lw = Math.max(0.9, len * 0.22)
            ctx.save()
            ctx.translate(mx, my)
            ctx.rotate(ang)
            ctx.beginPath()
            ctx.ellipse(0, 0, len, Math.max(0.6, wid), 0, 0, Math.PI * 2)
            ctx.lineWidth = lw
            ctx.strokeStyle = 'rgba(9,9,10,0.96)'
            ctx.stroke()
            // rim: cool where the moon catches it, a faint warm edge from the candles below
            ctx.beginPath()
            ctx.ellipse(0, -wid * 0.15, len, Math.max(0.5, wid), 0, Math.PI * 1.1, Math.PI * 1.9)
            ctx.lineWidth = lw * 0.45
            ctx.strokeStyle = `rgba(178,192,215,${clamp(0.06 + 0.7 * lit, 0, 0.8).toFixed(3)})`
            ctx.stroke()
            ctx.beginPath()
            ctx.ellipse(0, wid * 0.15, len, Math.max(0.5, wid), 0, Math.PI * 0.15, Math.PI * 0.85)
            ctx.strokeStyle = `rgba(255,170,90,${clamp(0.05 * lev, 0, 0.12).toFixed(3)})`
            ctx.stroke()
            ctx.restore()
          }
          // an open shackle at the end
          const end = P(pts[pts.length - 1])
          if (end) {
            const r = Math.max(2, end.k * 0.06)
            ctx.beginPath()
            ctx.arc(end.x, end.y + r, r, -Math.PI * 0.35, Math.PI * 1.35)
            ctx.lineWidth = Math.max(1.2, end.k * 0.018)
            ctx.strokeStyle = 'rgba(9,9,10,0.96)'
            ctx.stroke()
            ctx.lineWidth *= 0.4
            ctx.strokeStyle = `rgba(178,192,215,${clamp(0.05 + 0.6 * inBeam(pts[pts.length - 1]) * moonK, 0, 0.7).toFixed(3)})`
            ctx.stroke()
          }
        }
        ctx.globalAlpha = 1
      }
    },
    [reduced],
  )

  useCanvasLoop(ref, setup, { animate: !reduced, reactToLight: true })
  return <canvas ref={ref} className="chamber__canvas par-bg" aria-hidden="true" />
}
