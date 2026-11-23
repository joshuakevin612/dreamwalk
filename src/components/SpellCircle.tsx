import { useEffect, useMemo, useState, type KeyboardEvent, type ReactNode } from 'react'
import { usePrefersReducedMotion } from '../usePrefersReducedMotion'
import { VISIONS } from '../mock/visions'
import { mulberry32 } from './chamber/rng'
import './SpellCircle.css'

const C = 300 // viewBox centre
const WEDGES = VISIONS.length
const SPAN = 360 / WEDGES
const R_IN = 82 // inner edge of wedges; matches the 0.25 dead zone on a 300 radius
const R_OUT = 232

/** Polar to cartesian where 0 deg is straight up and angles grow clockwise. */
const pt = (r: number, deg: number): [number, number] => {
  const a = (deg * Math.PI) / 180
  return [C + r * Math.sin(a), C - r * Math.cos(a)]
}
const f = (n: number) => n.toFixed(2)
const P = (r: number, deg: number) => pt(r, deg).map(f).join(' ')

/** Annular sector from deg0 to deg1 (clockwise): outer arc forward, inner arc back. */
const sector = (r0: number, r1: number, deg0: number, deg1: number) =>
  `M${P(r0, deg0)} L${P(r1, deg0)} A${r1} ${r1} 0 0 1 ${P(r1, deg1)} L${P(r0, deg1)} A${r0} ${r0} 0 0 0 ${P(r0, deg0)}Z`

/** Arc used as a text baseline. Bottom wedges run counter-clockwise so lettering stays upright. */
const textArc = (r: number, centre: number, flip: boolean) =>
  flip
    ? `M${P(r, centre + SPAN / 2)} A${r} ${r} 0 0 0 ${P(r, centre - SPAN / 2)}`
    : `M${P(r, centre - SPAN / 2)} A${r} ${r} 0 0 1 ${P(r, centre + SPAN / 2)}`

/**
 * An invented rune: a stem with branches, bars, rings and chevrons chosen from a seed.
 * Drawn around the origin, `h` tall, pointing "up" (outward once placed on the circle).
 */
function glyph(seed: number, h: number): string {
  const rnd = mulberry32(seed * 131 + 7)
  const r1 = (n: number) => n.toFixed(1)
  const w = h * 0.34
  const out: string[] = []
  const stem = rnd() < 0.72
  if (stem) out.push(`M0 ${r1(-h / 2)} L0 ${r1(h / 2)}`)
  const n = 1 + Math.floor(rnd() * 3)
  for (let i = 0; i < n; i++) {
    const y = (rnd() - 0.5) * h * 0.68
    const s = rnd() < 0.5 ? -1 : 1
    switch (Math.floor(rnd() * 5)) {
      case 0:
        out.push(`M0 ${r1(y)} L${r1(s * w)} ${r1(y - w * 0.9)}`)
        break
      case 1:
        out.push(`M${r1(-w)} ${r1(y)} L${r1(w)} ${r1(y)}`)
        break
      case 2: {
        const r = h * 0.12
        out.push(`M${r1(-r)} ${r1(y)} a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0 a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0`)
        break
      }
      case 3:
        out.push(`M${r1(-w)} ${r1(y - w * 0.7)} L0 ${r1(y)} L${r1(w)} ${r1(y - w * 0.7)}`)
        break
      default:
        out.push(`M${r1(-w)} ${r1(y)} Q0 ${r1(y + w * 1.1)} ${r1(w)} ${r1(y)}`)
    }
  }
  if (!stem) out.push(`M${r1(-w)} ${r1(-h / 2)} L${r1(w)} ${r1(h / 2)}`)
  return out.join(' ')
}

const glyphBand = (rMid: number, h: number, n: number, seed: number) =>
  Array.from({ length: n }, (_, i) => {
    const ang = (i * 360) / n
    const [x, y] = pt(rMid, ang)
    return { d: glyph(seed + i, h), t: `translate(${f(x)} ${f(y)}) rotate(${ang.toFixed(1)})` }
  })

const GLYPHS_1 = glyphBand(263, 12, 56, 11)
const GLYPHS_2 = glyphBand(243, 6.5, 80, 301)
const GLYPHS_WEDGE = Array.from({ length: WEDGES }, (_, i) => glyph(900 + i * 17, 18))

/** Star polygon {n/step}: every vertex joined to the one `step` places on. */
const star = (r: number, n: number, step: number, off = 0) =>
  Array.from({ length: n }, (_, i) => `M${P(r, off + (i * 360) / n)} L${P(r, off + (((i + step) % n) * 360) / n)}`).join(' ')

const ring = (r: number) => `M${C - r} ${C} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0`

const TICKS = Array.from({ length: 144 }, (_, i) => {
  const long = i % 6 === 0
  const [x0, y0] = pt(long ? 277 : 281, i * 2.5)
  const [x1, y1] = pt(287, i * 2.5)
  return `M${f(x0)} ${f(y0)} L${f(x1)} ${f(y1)}`
}).join(' ')

const GEMS = Array.from({ length: 12 }, (_, i) => pt(291, i * 30))

/** Draws its children twice: once blurred underneath for the green bloom, once crisp. */
function Glow({ children }: { children: ReactNode }) {
  return (
    <>
      <g filter="url(#sc-bloom2)" opacity="0.55">
        {children}
      </g>
      <g filter="url(#sc-bloom)" opacity="0.8">
        {children}
      </g>
      <g>{children}</g>
      <g className="core">{children}</g>
    </>
  )
}

interface Spark {
  id: number
  dx: number
  dy: number
  gold: boolean
}

interface Props {
  /** Wedge to highlight (hover or keyboard). */
  active: number | null
  onSelect: (index: number) => void
  /** Keyboard focus moved to a wedge. */
  onKeyActive: (index: number | null) => void
}

export default function SpellCircle({ active, onSelect, onKeyActive }: Props) {
  const reduced = usePrefersReducedMotion()
  const [sparks, setSparks] = useState<{ wedge: number; list: Spark[]; key: number } | null>(null)

  useEffect(() => {
    if (active === null || reduced) return
    const list = Array.from({ length: 16 }, (_, i) => {
      const a = (Math.random() - 0.5) * 1.8
      const d = 20 + Math.random() * 34
      return { id: i, dx: Math.sin(a) * d, dy: -Math.cos(a) * d, gold: i % 4 === 0 }
    })
    setSparks((s) => ({ wedge: active, list, key: (s?.key ?? 0) + 1 }))
  }, [active, reduced])

  const wedges = useMemo(
    () =>
      VISIONS.map((v, i) => {
        const centre = i * SPAN
        const flip = Math.cos((centre * Math.PI) / 180) < -0.01
        const [ox, oy] = [Math.sin((centre * Math.PI) / 180), -Math.cos((centre * Math.PI) / 180)]
        const [gx, gy] = pt(112, centre)
        const [dx, dy] = pt(R_OUT - 7, centre)
        return {
          name: v.name,
          centre,
          flip,
          ox,
          oy,
          gx,
          gy,
          dx,
          dy,
          d: sector(R_IN, R_OUT, centre - SPAN / 2 + 1.2, centre + SPAN / 2 - 1.2),
          inner: sector(R_IN + 6, R_OUT - 6, centre - SPAN / 2 + 3.5, centre + SPAN / 2 - 3.5),
          arc: textArc(flip ? 196 : 176, centre, flip),
        }
      }),
    [],
  )

  const onKeyDown = (e: KeyboardEvent) => {
    const cur = active ?? -1
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault()
      onKeyActive((cur + 1) % WEDGES)
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault()
      onKeyActive((cur - 1 + WEDGES) % WEDGES)
    } else if ((e.key === 'Enter' || e.key === ' ') && active !== null) {
      e.preventDefault()
      onSelect(active)
    }
  }

  return (
    <div
      className="circle"
      role="listbox"
      tabIndex={0}
      aria-label="Fate wheel. Use arrow keys to choose, Enter to select."
      aria-activedescendant={active !== null ? `wedge-${active}` : undefined}
      onKeyDown={onKeyDown}
      onFocus={() => active === null && onKeyActive(0)}
      onBlur={() => onKeyActive(null)}
    >
      <svg className="circle__defs" width="0" height="0" aria-hidden="true" focusable="false">
        <defs>
          <filter id="sc-bloom" x="-15%" y="-15%" width="130%" height="130%">
            <feGaussianBlur stdDeviation="1.6" />
          </filter>
          <filter id="sc-bloom2" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
          <filter id="sc-feather" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="11" />
          </filter>
          <radialGradient id="sc-fill" gradientUnits="userSpaceOnUse" cx="300" cy="300" r="232">
            <stop offset="0.3" stopColor="#020a06" stopOpacity="0" />
            <stop offset="1" stopColor="#020a06" stopOpacity="0.2" />
          </radialGradient>
          <radialGradient id="sc-fill-on" gradientUnits="userSpaceOnUse" cx="300" cy="300" r="232">
            <stop offset="0.3" stopColor="#3cff8f" stopOpacity="0" />
            <stop offset="1" stopColor="#3cff8f" stopOpacity="0.24" />
          </radialGradient>
          <radialGradient id="sc-glow-on" gradientUnits="userSpaceOnUse" cx="300" cy="300" r="232">
            <stop offset="0.3" stopColor="#3cff8f" stopOpacity="0" />
            <stop offset="0.7" stopColor="#3cff8f" stopOpacity="0.12" />
            <stop offset="0.92" stopColor="#7dffb8" stopOpacity="0.38" />
            <stop offset="1" stopColor="#3cff8f" stopOpacity="0.1" />
          </radialGradient>
        </defs>
      </svg>

      {/* Decorative layers. Each rotates as a whole element, so spinning costs no repainting. */}
      <div className="circle__layer circle__layer--1" aria-hidden="true">
        <svg viewBox="0 0 600 600" className="spin spin--cw-a">
          <Glow>
            <path className="stroke stroke--dim" d={TICKS} />
            {GEMS.map(([x, y], i) => (
              <path key={i} className="stroke stroke--hot" d={`M${f(x)} ${f(y - 4)} L${f(x + 3)} ${f(y)} L${f(x)} ${f(y + 4)} L${f(x - 3)} ${f(y)}Z`} transform={`rotate(${i * 30} ${f(x)} ${f(y)})`} />
            ))}
          </Glow>
        </svg>
      </div>
      <div className="circle__layer circle__layer--2" aria-hidden="true">
        <svg viewBox="0 0 600 600" className="spin spin--ccw-a">
          <Glow>
            <path className="stroke stroke--dash" d={ring(256)} />
            {GLYPHS_1.map((g, i) => (
              <path key={i} className="stroke" d={g.d} transform={g.t} />
            ))}
          </Glow>
        </svg>
      </div>
      <div className="circle__layer circle__layer--3" aria-hidden="true">
        <svg viewBox="0 0 600 600" className="spin spin--cw-b">
          <Glow>
            {GLYPHS_2.map((g, i) => (
              <path key={i} className="stroke stroke--dim" d={g.d} transform={g.t} />
            ))}
          </Glow>
        </svg>
      </div>
      <div className="circle__layer circle__layer--4" aria-hidden="true">
        <svg viewBox="0 0 600 600" className="spin spin--cw-c">
          <Glow>
            <path className="stroke stroke--thin" d={star(230, 6, 2)} />
          </Glow>
        </svg>
      </div>
      <div className="circle__layer circle__layer--5" aria-hidden="true">
        <svg viewBox="0 0 600 600" className="spin spin--ccw-b">
          <Glow>
            <path className="stroke stroke--thin stroke--dim" d={star(214, 8, 3)} />
          </Glow>
        </svg>
      </div>
      <div className="circle__layer circle__layer--7" aria-hidden="true">
        <svg viewBox="0 0 600 600">
          <Glow>
            <circle className="ring ring--bold" cx={C} cy={C} r="296" pathLength="1" />
          </Glow>
          <circle className="ring" cx={C} cy={C} r="291" pathLength="1" />
          <circle className="ring" cx={C} cy={C} r="274" pathLength="1" />
          <circle className="ring ring--bold" cx={C} cy={C} r="252" pathLength="1" />
          <circle className="ring" cx={C} cy={C} r="249" pathLength="1" />
          <circle className="ring" cx={C} cy={C} r="237" pathLength="1" />
          <circle className="ring ring--bold" cx={C} cy={C} r={R_OUT} pathLength="1" />
          <circle className="ring" cx={C} cy={C} r={R_IN - 4} pathLength="1" />
        </svg>
      </div>

      {/* Interactive layer: wedges, labels, sparks and the centre sigil. */}
      <svg viewBox="0 0 600 600" className="circle__svg circle__wedges">
        {wedges.map((w, i) => {
          const on = active === i
          return (
            <g
              key={w.name}
              id={`wedge-${i}`}
              role="option"
              aria-selected={on}
              aria-label={w.name}
              className={`wedge${on ? ' wedge--on' : ''}`}
              style={{ transform: on ? `translate(${w.ox * 7}px, ${w.oy * 7}px)` : undefined }}
              onClick={() => onSelect(i)}
            >
              <path className="wedge__glow" d={w.inner} filter="url(#sc-feather)" />
              <path className="wedge__shape" d={w.d} />
              <path className="wedge__inner" d={w.inner} />
              <path className="wedge__glyph" d={GLYPHS_WEDGE[i]} transform={`translate(${f(w.gx)} ${f(w.gy)}) rotate(${w.centre})`} />
              <path
                className="wedge__gem"
                d={`M${f(w.dx)} ${f(w.dy - 4)} L${f(w.dx + 3)} ${f(w.dy)} L${f(w.dx)} ${f(w.dy + 4)} L${f(w.dx - 3)} ${f(w.dy)}Z`}
                transform={`rotate(${w.centre} ${f(w.dx)} ${f(w.dy)})`}
              />
              <path id={`arc-${i}`} d={w.arc} fill="none" />
              <text className="wedge__label">
                <textPath href={`#arc-${i}`} startOffset="50%" textAnchor="middle">
                  {w.name}
                </textPath>
              </text>
            </g>
          )
        })}

        {/* a slow pulse of light runs outward along the dividing lines and then around the rim */}
        <g className="pulses" aria-hidden="true">
          {Array.from({ length: WEDGES }, (_, i) => {
            const a = i * SPAN + SPAN / 2
            return <path key={i} className="pulse pulse--line" pathLength="1" d={`M${P(R_IN, a)} L${P(R_OUT, a)}`} />
          })}
          <circle className="pulse pulse--ring" cx={C} cy={C} r={R_OUT} pathLength="1" />
        </g>

        {sparks && (
          <g key={sparks.key} className="sparks" aria-hidden="true">
            {sparks.list.map((s) => {
              const [x, y] = pt(R_OUT + 2, sparks.wedge * SPAN)
              return (
                <circle
                  key={s.id}
                  className={`spark${s.gold ? ' spark--gold' : ''}`}
                  cx={f(x)}
                  cy={f(y)}
                  r="2.2"
                  style={{ ['--dx' as string]: `${s.dx}px`, ['--dy' as string]: `${s.dy}px` }}
                />
              )
            })}
          </g>
        )}

        <g className="sigil" aria-hidden="true">
          <circle className="ring" cx={C} cy={C} r="52" />
          <path className="sigil__line" d={star(40, 6, 2)} />
          <path className="sigil__line" d={star(26, 5, 2)} />
          <circle className="sigil__eye" cx={C} cy={C} r="6" />
        </g>
      </svg>
    </div>
  )
}
