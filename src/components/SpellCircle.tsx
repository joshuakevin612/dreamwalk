import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { usePrefersReducedMotion } from '../usePrefersReducedMotion'
import { VISIONS } from '../mock/visions'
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

/** Deterministic pseudo-rune: a stem with one or two angled branches. Drawn at origin, ~16 tall. */
const rune = (seed: number) => {
  const h = (n: number) => ((Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1
  let d = 'M0 -8 L0 8'
  const a = -6 + Math.floor(h(1) * 8)
  d += ` M0 ${a} L${h(2) > 0.5 ? 5 : -5} ${a - 5}`
  if (h(3) > 0.35) d += ` M0 ${a + 5} L${h(4) > 0.5 ? 5 : -5} ${a + 10}`
  if (h(5) > 0.7) d += ' M-4 -8 L4 -4'
  return d
}

const TICKS = Array.from({ length: 96 }, (_, i) => {
  const long = i % 8 === 0
  const [x0, y0] = pt(long ? 262 : 268, i * 3.75)
  const [x1, y1] = pt(280, i * 3.75)
  return `M${f(x0)} ${f(y0)} L${f(x1)} ${f(y1)}`
}).join(' ')

const RUNES = Array.from({ length: 36 }, (_, i) => {
  const [x, y] = pt(251, i * 10)
  return { d: rune(i + 3), t: `translate(${f(x)} ${f(y)}) rotate(${i * 10})` }
})

const star = (r: number, off: number) =>
  [0, 120, 240].map((a, i) => `${i ? 'L' : 'M'}${P(r, a + off)}`).join(' ') + 'Z'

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
    const list = Array.from({ length: 10 }, (_, i) => {
      const a = (Math.random() - 0.5) * 1.6
      const d = 18 + Math.random() * 26
      return { id: i, dx: Math.sin(a) * d, dy: -Math.cos(a) * d, gold: i % 5 === 0 }
    })
    setSparks((s) => ({ wedge: active, list, key: (s?.key ?? 0) + 1 }))
  }, [active, reduced])

  const wedges = useMemo(
    () =>
      VISIONS.map((v, i) => {
        const centre = i * SPAN
        const flip = Math.cos((centre * Math.PI) / 180) < -0.01
        const [ox, oy] = [Math.sin((centre * Math.PI) / 180), -Math.cos((centre * Math.PI) / 180)]
        return {
          name: v.name,
          centre,
          flip,
          ox,
          oy,
          d: sector(R_IN, R_OUT, centre - SPAN / 2 + 1.2, centre + SPAN / 2 - 1.2),
          arc: textArc(flip ? 210 : 196, centre, flip),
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
      <svg viewBox="0 0 600 600" className="circle__svg">
        <defs>
          <radialGradient id="sc-fill" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#0b6b3a" stopOpacity="0.05" />
            <stop offset="1" stopColor="#0b6b3a" stopOpacity="0.2" />
          </radialGradient>
        </defs>

        <circle className="ring ring--bold" cx={C} cy={C} r="292" />
        <circle className="ring" cx={C} cy={C} r="286" />

        <g className="spin spin--cw-slow">
          <path className="ticks" d={TICKS} />
        </g>

        <circle className="ring" cx={C} cy={C} r="262" />
        <g className="spin spin--ccw">
          {RUNES.map((r, i) => (
            <path key={i} className="rune" d={r.d} transform={r.t} />
          ))}
        </g>
        <circle className="ring" cx={C} cy={C} r="240" />

        <g className="spin spin--cw">
          <circle className="ring ring--dash" cx={C} cy={C} r="226" />
          <path className="star" d={star(230, 0)} />
          <path className="star" d={star(230, 60)} />
        </g>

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
              style={{ transform: on ? `translate(${w.ox * 9}px, ${w.oy * 9}px)` : undefined }}
              onClick={() => onSelect(i)}
            >
              <path className="wedge__shape" d={w.d} />
              <path id={`arc-${i}`} d={w.arc} fill="none" />
              <text className="wedge__label">
                <textPath href={`#arc-${i}`} startOffset="50%" textAnchor="middle">
                  {w.name}
                </textPath>
              </text>
            </g>
          )
        })}

        {sparks && (
          <g key={sparks.key} className="sparks" aria-hidden="true">
            {sparks.list.map((s) => {
              const [x, y] = pt(R_OUT + 4, sparks.wedge * SPAN)
              return (
                <circle
                  key={s.id}
                  className={`spark${s.gold ? ' spark--gold' : ''}`}
                  cx={f(x)}
                  cy={f(y)}
                  r="2"
                  style={{ ['--dx' as string]: `${s.dx}px`, ['--dy' as string]: `${s.dy}px` }}
                />
              )
            })}
          </g>
        )}

        <circle className="ring" cx={C} cy={C} r={R_IN - 4} />
        <g className="sigil" aria-hidden="true">
          <circle className="ring" cx={C} cy={C} r="52" />
          <path className="sigil__line" d={star(40, 0)} />
          <path className="sigil__line" d={star(40, 60)} />
          <circle className="sigil__eye" cx={C} cy={C} r="7" />
        </g>
      </svg>
    </div>
  )
}
