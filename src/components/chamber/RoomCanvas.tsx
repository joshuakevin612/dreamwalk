import { useCallback, useRef } from 'react'
import { makeStoneTile, mulberry32 } from './rng'
import type { Geo } from './geometry'
import { useCanvasLoop, type FrameFn } from './useCanvasLoop'

type Pt = { x: number; y: number }

/**
 * The ritual chamber, painted once per resize in one-point perspective: stone floor with a
 * carved circle, courses of wall blocks, an arched recess, banners, pillars and a ceiling
 * with beams. It is deliberately bright-ish; LightCanvas darkens it and pools light on top.
 */
function paintRoom(ctx: CanvasRenderingContext2D, w: number, h: number, geo: Geo): void {
  const { hy, f, d, cx, zc, ringR, project } = geo
  const rnd = mulberry32(42)
  const tile = makeStoneTile(256, 11)
  const pat = ctx.createPattern(tile, 'repeat')

  const Zw = 14
  const wallHalf = w * 0.27
  const Xw = (wallHalf * Zw) / f
  const yb = hy + f / Zw
  const Hc = 1 + ((hy - h * 0.02) * Zw) / f
  const yt = hy - ((Hc - 1) * f) / Zw
  const left = cx - wallHalf
  const right = cx + wallHalf
  const wallY = (Y: number, Z: number) => hy + ((1 - Y) * f) / Z

  const texture = (m: DOMMatrix2DInit, alpha: number) => {
    if (!pat) return
    pat.setTransform(m)
    ctx.globalAlpha = alpha
    ctx.fillStyle = pat
  }

  ctx.fillStyle = '#0b0809'
  ctx.fillRect(0, 0, w, h)

  // ---------------------------------------------------------------- floor
  if (pat) {
    ctx.fillStyle = pat
    for (let y = Math.floor(yb); y < h; y++) {
      const k = (y + 0.5 - hy) / d
      const v = (d * f) / (y + 0.5 - hy)
      pat.setTransform(new DOMMatrix([k, 0, 0, 1, cx * (1 - k), y - v]))
      ctx.fillRect(0, y, w, 1.3)
    }
  }
  const TS = 0.42
  const zMin = f / (h - hy)
  ctx.lineJoin = 'round'
  for (let Z0 = Math.floor(zMin / TS) * TS; Z0 < Zw; Z0 += TS) {
    for (let X0 = -Math.ceil(Xw / TS) * TS; X0 < Xw; X0 += TS) {
      const a = project(X0, Z0)
      const b = project(X0 + TS, Z0)
      const c = project(X0 + TS, Z0 + TS)
      const e = project(X0, Z0 + TS)
      const r = rnd()
      ctx.fillStyle = r < 0.55 ? `rgba(0,0,0,${0.04 + rnd() * 0.3})` : `rgba(255,220,180,${rnd() * 0.05})`
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
      ctx.lineTo(c.x, c.y)
      ctx.lineTo(e.x, e.y)
      ctx.closePath()
      ctx.fill()
    }
  }
  ctx.globalAlpha = 1
  const gridLine = (pts: Pt[], width: number) => {
    ctx.beginPath()
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
    ctx.lineWidth = width
    ctx.stroke()
  }
  for (let pass = 0; pass < 2; pass++) {
    ctx.save()
    ctx.translate(0, pass ? 1.3 : 0)
    ctx.strokeStyle = pass ? 'rgba(255,214,160,0.07)' : 'rgba(0,0,0,0.85)'
    for (let X = -Math.ceil(Xw / TS) * TS; X <= Xw; X += TS) {
      gridLine([project(X, zMin), project(X, Zw)], pass ? 1 : 1.8)
    }
    for (let Z = Math.floor(zMin / TS) * TS; Z <= Zw; Z += TS) {
      const a = project(-Xw, Z)
      const b = project(Xw, Z)
      gridLine([a, b], (pass ? 0.8 : 1.2) + project(0, Z).s * 1.6)
    }
    ctx.restore()
  }

  // the carved ritual circle inlaid in the floor
  const circle = (R: number, n = 120): Pt[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const t = (i / n) * Math.PI * 2
      return project(R * Math.cos(t), zc + R * Math.sin(t))
    })
  const groove = (pts: Pt[], width: number) => {
    ctx.save()
    ctx.lineCap = 'round'
    ctx.strokeStyle = 'rgba(0,0,0,0.9)'
    gridLine(pts, width * 1.6)
    ctx.translate(0, width * 0.9)
    ctx.strokeStyle = 'rgba(255,200,140,0.22)'
    gridLine(pts, width * 0.7)
    ctx.restore()
  }
  const sc = project(0, zc).s
  groove(circle(ringR * 1.32), 3.4 * sc)
  groove(circle(ringR * 1.22), 1.6 * sc)
  groove(circle(ringR * 0.84), 2.2 * sc)
  groove(circle(ringR * 0.5), 1.8 * sc)
  const star = (R: number, step: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2 - Math.PI / 2
      const a1 = (((i + step) % n) / n) * Math.PI * 2 - Math.PI / 2
      groove([project(R * Math.cos(a0), zc + R * Math.sin(a0)), project(R * Math.cos(a1), zc + R * Math.sin(a1))], 1.8 * sc)
    }
  }
  star(ringR * 0.84, 2, 6)
  star(ringR * 0.5, 2, 5)
  for (let i = 0; i < 72; i++) {
    const t = (i / 72) * Math.PI * 2
    const r0 = ringR * (i % 3 === 0 ? 1.22 : 1.25)
    groove([project(r0 * Math.cos(t), zc + r0 * Math.sin(t)), project(ringR * 1.32 * Math.cos(t), zc + ringR * 1.32 * Math.sin(t))], 1.3 * sc)
  }

  // rubble and wax crumbs scattered around the ring
  for (let i = 0; i < 320; i++) {
    const t = rnd() * Math.PI * 2
    const R = ringR * (0.55 + rnd() * 0.95)
    const q = project(R * Math.cos(t), zc + R * Math.sin(t))
    const sz = (1 + rnd() * 3.2) * q.s
    ctx.fillStyle = rnd() < 0.6 ? `rgba(20,10,8,${0.4 + rnd() * 0.4})` : `rgba(150,70,40,${0.18 + rnd() * 0.25})`
    ctx.beginPath()
    ctx.ellipse(q.x, q.y, sz * 1.6, sz * 0.7, rnd() * 0.6, 0, Math.PI * 2)
    ctx.fill()
  }

  // ---------------------------------------------------------- side walls
  const zLo = Math.max(2, ((Xw * f) / cx) * 0.85)
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(cx + (side * Xw * f) / zLo, wallY(0, zLo))
    ctx.lineTo(cx + (side * Xw * f) / Zw, wallY(0, Zw))
    ctx.lineTo(cx + (side * Xw * f) / Zw, wallY(Hc, Zw))
    ctx.lineTo(cx + (side * Xw * f) / zLo, wallY(Hc, zLo))
    ctx.closePath()
    ctx.clip()
    ctx.fillStyle = '#2e1a15'
    ctx.fillRect(0, 0, w, h)
    const rows = 11
    for (let r = 0; r < rows; r++) {
      const Y0 = (r / rows) * Hc
      const Y1 = ((r + 1) / rows) * Hc
      for (let Z = zLo - (r % 2) * 0.5 - 1; Z < Zw; Z += 1.0) {
        const Za = Math.max(zLo, Z)
        const Zb = Math.min(Zw, Z + 1.0)
        if (Zb <= Za) continue
        const px = (Z2: number) => cx + (side * Xw * f) / Z2
        ctx.fillStyle = rnd() < 0.5 ? `rgba(255,225,190,${rnd() * 0.07})` : `rgba(0,0,0,${rnd() * 0.3})`
        ctx.beginPath()
        ctx.moveTo(px(Za), wallY(Y0, Za))
        ctx.lineTo(px(Zb), wallY(Y0, Zb))
        ctx.lineTo(px(Zb), wallY(Y1, Zb))
        ctx.lineTo(px(Za), wallY(Y1, Za))
        ctx.closePath()
        ctx.fill()
        ctx.strokeStyle = 'rgba(0,0,0,0.8)'
        ctx.lineWidth = 1.4
        ctx.stroke()
      }
    }
    // blind arcade: deep arched recesses with lit rims, receding down the wall
    const px2 = (Z2: number) => cx + (side * Xw * f) / Z2
    for (let Zc = zLo + 0.6; Zc < Zw - 1; Zc += 2.6) {
      const hw2 = 0.95
      const Ys = Hc * 0.42
      const ra = Hc * 0.2
      const pts: Pt[] = [{ x: px2(Zc - hw2), y: wallY(Hc * 0.04, Zc - hw2) }]
      for (let i = 0; i <= 16; i++) {
        const tt = (i / 16) * Math.PI
        const Z2 = Zc - hw2 * Math.cos(tt)
        pts.push({ x: px2(Z2), y: wallY(Ys + ra * Math.sin(tt), Z2) })
      }
      pts.push({ x: px2(Zc + hw2), y: wallY(Hc * 0.04, Zc + hw2) })
      ctx.beginPath()
      pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)))
      ctx.closePath()
      ctx.fillStyle = 'rgba(0,0,0,0.55)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,190,130,0.22)'
      ctx.lineWidth = 1.6
      ctx.stroke()
    }
    texture(new DOMMatrix([0.8, 0, 0, 0.8, 0, 0]), 0.5)
    ctx.fillRect(0, 0, w, h)
    ctx.globalAlpha = 1
    ctx.restore()
  }

  // ------------------------------------------------------------- ceiling
  ctx.fillStyle = '#160a0a'
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(w, 0)
  ctx.lineTo(w, wallY(Hc, zLo))
  ctx.lineTo(cx + wallHalf, yt)
  ctx.lineTo(cx - wallHalf, yt)
  ctx.lineTo(0, wallY(Hc, zLo))
  ctx.closePath()
  ctx.fill()
  for (const Z of [7.5, 10, 12.5]) {
    const y = wallY(Hc, Z)
    const th = (0.3 * f) / Z
    const xa = cx - (Xw * f) / Z
    const xb = cx + (Xw * f) / Z
    ctx.fillStyle = '#2a1613'
    ctx.fillRect(xa, y, xb - xa, th)
    ctx.fillStyle = 'rgba(255,200,140,0.12)'
    ctx.fillRect(xa, y + th, xb - xa, 1.2)
  }

  // ----------------------------------------------------------- back wall
  ctx.save()
  ctx.beginPath()
  ctx.rect(left, yt, right - left, yb - yt)
  ctx.clip()
  ctx.fillStyle = '#2e1a15'
  ctx.fillRect(left, yt, right - left, yb - yt)
  const courses = 9
  const ch = (yb - yt) / courses
  for (let r = 0; r < courses; r++) {
    const y0 = yt + r * ch
    let x = left - (r % 2) * ch
    while (x < right) {
      const bw = ch * (1.7 + rnd() * 1.1)
      ctx.fillStyle = rnd() < 0.5 ? `rgba(255,225,190,${rnd() * 0.09})` : `rgba(0,0,0,${rnd() * 0.32})`
      ctx.fillRect(x, y0, bw, ch)
      ctx.strokeStyle = 'rgba(0,0,0,0.85)'
      ctx.lineWidth = 1.6
      ctx.strokeRect(x, y0, bw, ch)
      ctx.strokeStyle = 'rgba(255,214,160,0.07)'
      ctx.beginPath()
      ctx.moveTo(x + 1, y0 + ch + 1.4)
      ctx.lineTo(x + bw, y0 + ch + 1.4)
      ctx.stroke()
      x += bw
    }
  }
  texture(new DOMMatrix([0.9, 0, 0, 0.9, left, yt]), 0.55)
  ctx.fillRect(left, yt, right - left, yb - yt)
  ctx.globalAlpha = 1

  // arched recess with stepped depth
  const halfA = wallHalf * 0.4
  const yA = yb - (yb - yt) * 0.5
  const archPath = (grow = 0) => {
    ctx.beginPath()
    ctx.moveTo(cx - halfA - grow, yb)
    ctx.lineTo(cx - halfA - grow, yA)
    ctx.arc(cx, yA, halfA + grow, Math.PI, 0, false)
    ctx.lineTo(cx + halfA + grow, yb)
    ctx.closePath()
  }
  // moulding stones around the arch
  ctx.save()
  archPath(0)
  ctx.lineWidth = halfA * 0.34
  ctx.strokeStyle = '#2a211d'
  ctx.stroke()
  ctx.strokeStyle = 'rgba(0,0,0,0.85)'
  ctx.lineWidth = 1.6
  for (let i = 0; i <= 14; i++) {
    const t = Math.PI + (i / 14) * Math.PI
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(t) * (halfA - 4), yA + Math.sin(t) * (halfA - 4))
    ctx.lineTo(cx + Math.cos(t) * (halfA + halfA * 0.36), yA + Math.sin(t) * (halfA + halfA * 0.36))
    ctx.stroke()
  }
  ctx.restore()
  for (let n = 0; n < 5; n++) {
    const s = 1 - n * 0.085
    const k = n / 4
    ctx.save()
    ctx.translate(cx, hy)
    ctx.scale(s, s)
    ctx.translate(-cx, -hy)
    archPath(0)
    const g = ctx.createLinearGradient(0, yA - halfA, 0, yb)
    g.addColorStop(0, `rgba(${34 + k * 50},${10 + k * 16},8,1)`)
    g.addColorStop(1, `rgba(${120 + k * 100},${44 + k * 44},${14 + k * 8},1)`)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,170,100,0.22)'
    ctx.lineWidth = 1.4
    ctx.stroke()
    if (n === 4) {
      // a lattice screen glowing in the innermost frame
      ctx.clip()
      const warm = ctx.createRadialGradient(cx, yb - halfA * 0.9, 0, cx, yb - halfA * 0.9, halfA * 1.4)
      warm.addColorStop(0, 'rgba(255,190,100,0.95)')
      warm.addColorStop(0.5, 'rgba(230,110,40,0.6)')
      warm.addColorStop(1, 'rgba(140,50,20,0)')
      ctx.fillStyle = warm
      ctx.fillRect(cx - halfA, yA - halfA, halfA * 2, yb - yA + halfA)
      ctx.strokeStyle = 'rgba(40,12,6,0.55)'
      ctx.lineWidth = 1.5
      const step = halfA * 0.2
      for (let i = -5; i <= 5; i++) {
        ctx.beginPath()
        ctx.moveTo(cx + i * step, yA - halfA)
        ctx.lineTo(cx + i * step, yb)
        ctx.stroke()
      }
      for (let y = yA - halfA; y < yb; y += step) {
        ctx.beginPath()
        ctx.moveTo(cx - halfA, y)
        ctx.lineTo(cx + halfA, y)
        ctx.stroke()
      }
      ctx.strokeStyle = 'rgba(30,10,5,0.8)'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(cx, yA - halfA)
      ctx.lineTo(cx, yb)
      ctx.stroke()
    }
    ctx.restore()
  }

  // banners
  for (const side of [-1, 1]) {
    const bx = cx + side * wallHalf * 0.72
    const bw = wallHalf * 0.11
    const by = yt + (yb - yt) * 0.1
    const bh = (yb - yt) * 0.52
    const g = ctx.createLinearGradient(0, by, 0, by + bh)
    g.addColorStop(0, '#5a0f14')
    g.addColorStop(1, '#2a070a')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(bx - bw, by)
    ctx.lineTo(bx + bw, by)
    ctx.lineTo(bx + bw * 0.9, by + bh)
    const teeth = 7
    for (let i = teeth; i >= 0; i--) {
      const tx = bx - bw * 0.9 + (i / teeth) * bw * 1.8
      ctx.lineTo(tx, by + bh + (i % 2 ? 0 : 12 + rnd() * 18))
    }
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'
    ctx.lineWidth = 1.2
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath()
      ctx.moveTo(bx + i * bw * 0.36, by + 6)
      ctx.lineTo(bx + i * bw * 0.34, by + bh)
      ctx.stroke()
    }
    ctx.fillStyle = '#0c0807'
    ctx.fillRect(bx - bw * 1.2, by - 5, bw * 2.4, 6)
  }
  ctx.restore()

  // -------------------------------------------------------------- pillars
  const pillar = (Xp: number, Z: number, rad: number) => {
    const p = project(Xp, Z)
    const top = hy - ((Hc - 1) * f) / Z
    const bot = hy + f / Z
    const hw = (rad * f) / Z
    const g = ctx.createLinearGradient(p.x - hw, 0, p.x + hw, 0)
    g.addColorStop(0, '#050404')
    g.addColorStop(0.2, '#2c2521')
    g.addColorStop(0.4, '#4d423b')
    g.addColorStop(0.7, '#1e1816')
    g.addColorStop(1, '#040303')
    ctx.fillStyle = g
    ctx.fillRect(p.x - hw, top, hw * 2, bot - top)
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'
    ctx.lineWidth = Math.max(0.8, hw * 0.05)
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath()
      ctx.moveTo(p.x + i * hw * 0.25, top)
      ctx.lineTo(p.x + i * hw * 0.25, bot)
      ctx.stroke()
    }
    if (pat) {
      pat.setTransform(new DOMMatrix([0.7, 0, 0, 0.7, p.x, 0]))
      ctx.globalAlpha = 0.35
      ctx.fillStyle = pat
      ctx.fillRect(p.x - hw, top, hw * 2, bot - top)
      ctx.globalAlpha = 1
    }
    // carved bands: rows of small recessed blocks climbing the shaft
    const bands = 7
    for (let r = 0; r < bands; r++) {
      const by = top + hw * 0.9 + ((bot - top - hw * 2.4) * (r + 0.5)) / bands
      const bh = Math.max(2, hw * 0.34)
      ctx.fillStyle = 'rgba(0,0,0,0.38)'
      ctx.fillRect(p.x - hw, by - bh * 0.6, hw * 2, 1.4)
      for (let i = -2; i <= 2; i++) {
        if ((i + r) % 2 === 0) continue
        ctx.fillStyle = 'rgba(0,0,0,0.42)'
        ctx.fillRect(p.x + i * hw * 0.3 - hw * 0.11, by - bh * 0.4, hw * 0.22, bh)
        ctx.fillStyle = 'rgba(255,190,120,0.1)'
        ctx.fillRect(p.x + i * hw * 0.3 - hw * 0.11, by + bh * 0.58, hw * 0.22, 1)
      }
    }
    const cap = (y: number, hgt: number, grow: number, col: string) => {
      ctx.fillStyle = col
      ctx.fillRect(p.x - hw * grow, y, hw * 2 * grow, hgt)
      ctx.fillStyle = 'rgba(255,200,140,0.14)'
      ctx.fillRect(p.x - hw * grow, y, hw * 2 * grow, 1.4)
    }
    cap(bot - hw * 0.9, hw * 0.9, 1.35, '#1c1614')
    cap(bot - hw * 0.3, hw * 0.3, 1.5, '#241c19')
    cap(top, hw * 0.55, 1.5, '#241c19')
    cap(top + hw * 0.55, hw * 0.4, 1.28, '#171210')
  }
  for (const side of [-1, 1]) pillar(side * Xw * 0.62, 12.4, 0.3)
  for (const side of [-1, 1]) pillar(side * Xw * 0.8, 7.2, 0.3)

  // --------------------------------------------------------------- cracks
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'
  ctx.lineWidth = 1
  for (let i = 0; i < 18; i++) {
    let x = left + rnd() * (right - left)
    let y = yt + rnd() * (yb - yt)
    ctx.beginPath()
    ctx.moveTo(x, y)
    for (let k = 0; k < 6; k++) {
      x += (rnd() - 0.5) * 22
      y += rnd() * 16
      ctx.lineTo(x, y)
    }
    ctx.stroke()
  }

  // haze along the horizon, then warm the stone so light pools read amber
  const hz = ctx.createLinearGradient(0, yb - 80, 0, yb + 90)
  hz.addColorStop(0, 'rgba(90,15,20,0)')
  hz.addColorStop(0.55, 'rgba(110,22,26,0.3)')
  hz.addColorStop(1, 'rgba(90,15,20,0)')
  ctx.fillStyle = hz
  ctx.fillRect(0, yb - 80, w, 170)
  ctx.globalCompositeOperation = 'multiply'
  ctx.fillStyle = '#e9b78e'
  ctx.fillRect(0, 0, w, h)
  ctx.globalCompositeOperation = 'source-over'
}

export default function RoomCanvas() {
  const ref = useRef<HTMLCanvasElement>(null)
  const setup = useCallback((ctx: CanvasRenderingContext2D, w: number, h: number, geo: Geo): FrameFn => {
    let done = false
    return () => {
      if (done) return
      done = true
      paintRoom(ctx, w, h, geo)
    }
  }, [])
  useCanvasLoop(ref, setup, { animate: false })
  return <canvas ref={ref} className="chamber__canvas par-bg" aria-hidden="true" />
}
