import { useEffect, useState } from 'react'
import { mulberry32 } from './chamber/rng'
import './Sorcerer.css'

/** Pose -1 is the front-facing idle; 0..7 look toward 0, 45, 90 ... 315 degrees (0 = up, clockwise). */
export const FRONT_POSE = -1

/**
 * The cursor angle snaps to the nearest 45 degree direction. Adding half a step before
 * flooring rounds to the nearest pose, and the modulo wraps 337.5..360 back to pose 0.
 */
export function poseFromAngle(angleDeg: number | null): number {
  if (angleDeg === null) return FRONT_POSE
  return Math.floor(((angleDeg % 360) + 360 + 22.5) / 45) % 8
}

interface Transform {
  hood: string
  face: string
  head: string
}

/**
 * Each pose is a variant of the head built from three layers: the hood shifts a little, the
 * face a lot (parallax sells the turn), and the whole head tilts. Looking left/right also
 * narrows the face; looking up lifts the chin, looking down tucks it. Percentages are of the
 * figure box, so the turn scales with the sorcerer.
 */
const POSES: Transform[] = Array.from({ length: 9 }, (_, k) => {
  if (k === 8) return { hood: '', face: '', head: '' } // front
  const a = (k * 45 * Math.PI) / 180
  const dx = Math.round(Math.sin(a) * 100) / 100
  const dy = Math.round(-Math.cos(a) * 100) / 100
  return {
    hood: `translate(${dx * 1}%, ${dy * 0.6}%)`,
    face: `translate(${dx * 3.4}%, ${dy * 1.9}%) scale(${1 - Math.abs(dx) * 0.16}, 1)`,
    head: `rotate(${dx * 9}deg) skewX(${-dx * 5}deg) translateY(${dy * -0.4}%)`,
  }
})

/** Head bowed and face sunk into the hood: the dormant state. */
const BOWED: Transform = {
  hood: 'translate(0%, 1.6%)',
  face: 'translate(0%, 2.6%) scale(0.97, 1)',
  head: 'translateY(2.4%) rotate(1.5deg)',
}

// ---------------------------------------------------------------------------
// Shapes (viewBox 0 0 400 500). Everything is smooth bezier work; no zig-zags.
// ---------------------------------------------------------------------------

/** One organic silhouette: bony shoulders, arms draped to the knees, cloak spreading into the mist. */
const CLOAK =
  'M200 150 C170 150 140 157 118 175 C96 191 84 213 78 243 C70 290 62 338 52 378 C40 410 18 434 -6 472 C60 490 130 496 200 496 C270 496 340 490 406 472 C382 434 360 410 348 378 C338 338 330 290 322 243 C316 213 304 191 282 175 C260 157 230 150 200 150Z'
/** The robe's front opening: a thin dark-crimson lining seen between the arms. */
const INNER = 'M192 168 C190 230 186 300 180 380 C192 392 208 392 220 380 C214 300 210 230 208 168 C204 172 196 172 192 168Z'
const HOOD_OUTER =
  'M206 -34 C220 -8 240 20 260 50 C288 90 296 136 286 178 C264 160 236 152 200 152 C164 152 136 160 114 178 C104 136 112 90 140 50 C162 18 188 -10 206 -34Z'
const OPENING = 'M200 56 C174 58 158 86 160 118 C162 144 180 162 200 166 C220 162 238 144 240 118 C242 86 226 58 200 56Z'
const FACE =
  'M200 66 C184 66 173 86 173 108 C173 124 179 140 188 152 C192 158 196 162 200 164 C204 162 208 158 212 152 C221 140 227 124 227 108 C227 86 216 66 200 66Z'


type P = [number, number]
function cubic(p0: P, p1: P, p2: P, p3: P, t: number): P {
  const u = 1 - t
  return [
    u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
    u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
  ]
}

/** A tapering ribbon along a cubic curve: smoke tendrils, hem wisps and fold strips. */
function ribbon(p0: P, p1: P, p2: P, p3: P, w: number, taper = 1.1, steps = 22): string {
  const left: P[] = []
  const right: P[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const [x, y] = cubic(p0, p1, p2, p3, t)
    const [xa, ya] = cubic(p0, p1, p2, p3, Math.max(0, t - 0.01))
    const [xb, yb] = cubic(p0, p1, p2, p3, Math.min(1, t + 0.01))
    const l = Math.hypot(xb - xa, yb - ya) || 1
    const nx = -(yb - ya) / l
    const ny = (xb - xa) / l
    const ww = w * Math.pow(1 - t, taper) * (0.78 + 0.22 * Math.sin(t * 9 + w)) + 0.3
    left.push([x + nx * ww, y + ny * ww])
    right.push([x - nx * ww, y - ny * ww])
  }
  const pts = [...left, ...right.reverse()]
  return 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L') + 'Z'
}

/** Long vertical fold strips across a region, alternating dark valleys and lit ridges. */
function folds(xs: number[], y0: number, y1: number, lean: number, seed: number) {
  const rnd = mulberry32(seed)
  return xs.map((x, i) => ({
    ridge: i % 2 === 1,
    d: ribbon(
      [x, y0],
      [x + (rnd() - 0.5) * 16, y0 + (y1 - y0) * 0.35],
      [x + lean + (rnd() - 0.5) * 16, y0 + (y1 - y0) * 0.7],
      [x + lean * 1.4, y1],
      3 + rnd() * 3.5,
      0.25,
    ),
  }))
}

const FOLD_CLOAK = folds([96, 112, 128, 146, 164, 236, 254, 272, 288, 304], 200, 470, 0, 3)

const TENDRILS: { d: string; layer: 1 | 2 | 3 }[] = [
  { layer: 1, d: ribbon([162, 206], [30, 176], [78, 40], [14, -110], 17, 0.9) },
  { layer: 1, d: ribbon([176, 196], [118, 96], [160, -20], [104, -150], 13, 0.9) },
  { layer: 2, d: ribbon([224, 196], [282, 96], [240, -20], [296, -150], 13, 0.9) },
  { layer: 2, d: ribbon([238, 206], [372, 176], [322, 40], [388, -110], 17, 0.9) },
  { layer: 3, d: ribbon([200, 190], [190, 70], [228, -50], [196, -170], 12, 0.9) },
  { layer: 3, d: ribbon([150, 270], [10, 270], [-10, 170], [-70, 110], 14, 0.8) },
]
const tendrilD = (layer: number) => TENDRILS.filter((t) => t.layer === layer).map((t) => t.d)

/** Hem tails: tapering cloth that hangs below the lap and fades into smoke. */
const HEM_TAILS = (seed: number, x0: number, x1: number, n: number) => {
  const rnd = mulberry32(seed)
  return Array.from({ length: n }, (_, i) => {
    const x = x0 + ((x1 - x0) * (i + rnd() * 0.6)) / n
    const dx = (rnd() - 0.5) * 50
    return ribbon([x, 440], [x + dx * 0.2, 472], [x + dx * 0.8, 504], [x + dx, 548 + rnd() * 30], 11 + rnd() * 9, 0.55)
  })
}
const HEMS_1 = HEM_TAILS(4, 44, 214, 9)
const HEMS_2 = HEM_TAILS(9, 190, 358, 9)

// ---------------------------------------------------------------------------
// Parts
// ---------------------------------------------------------------------------

function Defs() {
  const stops = (list: [number, string, number][]) =>
    list.map(([o, c, a]) => <stop key={o} offset={o} stopColor={c} stopOpacity={a} />)
  return (
    <svg className="sorc__defs" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="sx-robe" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#0d0607', 1], [0.5, '#080405', 1], [1, '#050304', 1]])}</linearGradient>
        <linearGradient id="sx-robe-fade" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#0d0607', 1], [0.6, '#070405', 1], [0.86, '#050304', 0.85], [1, '#050304', 0]])}</linearGradient>
        <linearGradient id="sx-robe-lit" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#100809', 1], [0.6, '#0a0506', 1], [1, '#050304', 1]])}</linearGradient>
        <linearGradient id="sx-crimson" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#3a0a0e', 1], [0.5, '#220609', 1], [1, '#0e0304', 1]])}</linearGradient>
        <linearGradient id="sx-hood" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#0f0809', 1], [1, '#050304', 1]])}</linearGradient>
        <linearGradient id="sx-valley" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#000', 0.55], [0.7, '#000', 0.4], [1, '#000', 0.1]])}</linearGradient>
        <linearGradient id="sx-ridge" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#ffb347', 0], [0.55, '#c8641e', 0.06], [1, '#ffb347', 0.34]])}</linearGradient>
        <linearGradient id="sx-hemgrad" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#240709', 0.85], [0.4, '#0e0405', 0.55], [1, '#050304', 0]])}</linearGradient>
        <linearGradient id="sx-tendril" x1="0" y1="1" x2="0" y2="0">{stops([[0, '#2a0a10', 0.95], [0.5, '#5a1016', 0.6], [1, '#8b1a1a', 0]])}</linearGradient>
        <linearGradient id="sx-rim-amber" gradientUnits="userSpaceOnUse" x1="0" y1="470" x2="0" y2="290">{stops([[0, '#ffb347', 0.95], [0.5, '#c8641e', 0.45], [1, '#c8641e', 0]])}</linearGradient>
        <linearGradient id="sx-rim-green" gradientUnits="userSpaceOnUse" x1="0" y1="6" x2="0" y2="230">{stops([[0, '#3cff8f', 0.7], [1, '#3cff8f', 0]])}</linearGradient>
        <linearGradient id="sx-eye-rim" gradientUnits="userSpaceOnUse" x1="0" y1="64" x2="0" y2="150">{stops([[0, '#3cff8f', 0], [0.45, '#3cff8f', 0.9], [1, '#3cff8f', 0.1]])}</linearGradient>
        <linearGradient id="sx-lowlight" x1="0" y1="1" x2="0" y2="0">{stops([[0, '#ffb347', 0.4], [0.5, '#c8641e', 0.12], [1, '#c8641e', 0]])}</linearGradient>
        <radialGradient id="sx-face" cx="0.5" cy="0.6" r="0.62">{stops([[0, '#3b3f39', 1], [0.55, '#1a1c19', 1], [1, '#080908', 1]])}</radialGradient>
        <linearGradient id="sx-face-shadow" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#020101', 0.99], [0.5, '#020101', 0.96], [0.72, '#020101', 0.68], [0.9, '#020101', 0.3], [1, '#020101', 0.12]])}</linearGradient>
        <radialGradient id="sx-eye-halo">{stops([[0, '#b8ffd8', 0.95], [0.3, '#3cff8f', 0.6], [1, '#3cff8f', 0]])}</radialGradient>
        <radialGradient id="sx-eye-spill">{stops([[0, '#3cff8f', 0.4], [1, '#3cff8f', 0]])}</radialGradient>
        <linearGradient id="sx-streak" x1="0" y1="0" x2="1" y2="0">{stops([[0, '#3cff8f', 0], [0.5, '#c9ffe0', 0.9], [1, '#3cff8f', 0]])}</linearGradient>
        <radialGradient id="sx-fire-glow">{stops([[0, '#3cff8f', 0.55], [1, '#3cff8f', 0]])}</radialGradient>
        <linearGradient id="sx-flame" x1="0" y1="1" x2="0" y2="0">{stops([[0, '#eafff3', 1], [0.35, '#3cff8f', 1], [1, '#0b6b3a', 0]])}</linearGradient>
        <linearGradient id="sx-skin" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#c4d6ca', 1], [0.6, '#5d6a62', 1], [1, '#0e1210', 1]])}</linearGradient>
        <linearGradient id="sx-bone" x1="0" y1="0" x2="1" y2="0">{stops([[0, '#9c9078', 1], [0.5, '#e8dec4', 1], [1, '#7d7260', 1]])}</linearGradient>
        <linearGradient id="sx-iron" x1="0" y1="0" x2="1" y2="1">{stops([[0, '#8c9198', 1], [1, '#30343a', 1]])}</linearGradient>

        {/* cloth: warp the outline into uneven edges, then mottle with a fine weave */}
        <filter id="sx-cloth" x="-6%" y="-6%" width="112%" height="112%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.011 0.034" numOctaves="3" seed="3" result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale="8" xChannelSelector="R" yChannelSelector="G" result="shape" />
          <feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="2" seed="8" result="weave" />
          <feColorMatrix in="weave" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 0.72" result="speck" />
          <feComposite in="speck" in2="shape" operator="in" result="speckIn" />
          <feMerge>
            <feMergeNode in="shape" />
            <feMergeNode in="speckIn" />
          </feMerge>
        </filter>
        <filter id="sx-smoke-f" x="-30%" y="-30%" width="160%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.014 0.022" numOctaves="2" seed="12" result="w" />
          <feDisplacementMap in="SourceGraphic" in2="w" scale="30" xChannelSelector="R" yChannelSelector="G" />
          <feGaussianBlur stdDeviation="1.2" />
        </filter>
        <filter id="sx-wisp" x="-20%" y="-10%" width="140%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.02 0.05" numOctaves="2" seed="5" result="w" />
          <feDisplacementMap in="SourceGraphic" in2="w" scale="22" xChannelSelector="R" yChannelSelector="G" />
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
        <filter id="sx-soft" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="1.1" />
        </filter>
        <filter id="sx-blur3" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
        <filter id="sx-blur8" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="8" />
        </filter>
        <filter id="sx-dissolve" x="-15%" y="-15%" width="130%" height="130%">
          <feTurbulence type="fractalNoise" baseFrequency="0.018 0.026" numOctaves="2" seed="21" result="d" />
          <feDisplacementMap in="SourceGraphic" in2="d" scale="16" xChannelSelector="R" yChannelSelector="G" />
          <feGaussianBlur stdDeviation="1" />
        </filter>
        <linearGradient id="sx-maskgrad" gradientUnits="userSpaceOnUse" x1="0" y1="392" x2="0" y2="486">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.45" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <mask id="sx-bodymask" maskUnits="userSpaceOnUse" x="-120" y="-120" width="640" height="700">
          <rect x="-120" y="-120" width="640" height="700" fill="url(#sx-maskgrad)" />
        </mask>
        <clipPath id="sx-clip-cloak"><path d={CLOAK} /></clipPath>
      </defs>
    </svg>
  )
}

function Tendrils() {
  const one = (layer: 1 | 2 | 3, cls: string) => (
    <svg className={`sl tend ${cls}`} viewBox="0 0 400 500" aria-hidden="true">
      <g filter="url(#sx-blur8)" opacity="0.55" fill="#5a0f14">
        {tendrilD(layer).map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      <g filter="url(#sx-smoke-f)">
        {tendrilD(layer).map((d, i) => (
          <path key={i} d={d} fill="url(#sx-tendril)" stroke="rgba(139,26,26,0.75)" strokeWidth="1.4" />
        ))}
      </g>
    </svg>
  )
  return (
    <>
      {one(1, 'tend--1')}
      {one(2, 'tend--2')}
      {one(3, 'tend--3')}
    </>
  )
}

function Body() {
  return (
    <svg className="sl sl--body" viewBox="0 0 400 500" aria-hidden="true">
      <g mask="url(#sx-bodymask)">
        <g filter="url(#sx-dissolve)">
          <g filter="url(#sx-cloth)">
            <path d={CLOAK} fill="url(#sx-robe-lit)" />
            <path d={INNER} fill="url(#sx-crimson)" opacity="0.55" />
          </g>
        </g>

        {/* form comes from light, not outlines: soft valleys where the arms meet the body */}
        <g fill="none" stroke="#000" strokeWidth="10" strokeLinecap="round" opacity="0.7" filter="url(#sx-blur8)">
          <path d="M142 196 C136 260 132 330 136 392" />
          <path d="M258 196 C264 260 268 330 264 392" />
        </g>
        <g className="sorc__detail" clipPath="url(#sx-clip-cloak)" filter="url(#sx-soft)" opacity="0.4">
          {FOLD_CLOAK.map((f, i) => (
            <path key={i} d={f.d} fill="url(#sx-ridge)" opacity={f.ridge ? 1 : 0.35} />
          ))}
        </g>

        {/* knees: never drawn, only implied by candlelight catching them from below */}
        <g filter="url(#sx-blur8)">
          <ellipse cx="112" cy="420" rx="62" ry="22" fill="url(#sx-lowlight)" opacity="0.75" />
          <ellipse cx="288" cy="420" rx="62" ry="22" fill="url(#sx-lowlight)" opacity="0.75" />
        </g>
        <g fill="none" stroke="rgba(255,179,71,0.32)" strokeWidth="1.3" strokeLinecap="round" filter="url(#sx-soft)">
          <path d="M60 428 C74 404 104 396 136 402" />
          <path d="M340 428 C326 404 296 396 264 402" />
        </g>

        <circle cx="194" cy="232" r="1.2" fill="#ffd9a0" opacity="0.6" />
        <circle cx="207" cy="268" r="0.9" fill="#c8d4dc" opacity="0.5" />

        {/* rim light: amber climbing from the candles, a faint green kiss from the circle above */}
        <path d={CLOAK} fill="none" stroke="url(#sx-rim-amber)" strokeWidth="2" filter="url(#sx-soft)" />
        <path d={CLOAK} fill="none" stroke="url(#sx-rim-green)" strokeWidth="3" filter="url(#sx-blur3)" opacity="0.35" />
      </g>
    </svg>
  )
}

/** The hem dissolves: tapering tails that fade out under a smoky displacement. */
function Hems() {
  return (
    <>
      <svg className="sl hem hem--1" viewBox="0 0 400 500" aria-hidden="true">
        <g filter="url(#sx-wisp)">
          {HEMS_1.map((d, i) => (
            <path key={i} d={d} fill="url(#sx-hemgrad)" />
          ))}
        </g>
      </svg>
      <svg className="sl hem hem--2" viewBox="0 0 400 500" aria-hidden="true">
        <g filter="url(#sx-wisp)">
          {HEMS_2.map((d, i) => (
            <path key={i} d={d} fill="url(#sx-hemgrad)" />
          ))}
        </g>
      </svg>
    </>
  )
}

/** One skeletal open hand with green fire. Placed over the knee; the right hand is mirrored by CSS. */
function Hand({ x, mirror }: { x: number; mirror?: boolean }) {
  const fin = (w: number) => ({ fill: 'none', stroke: 'url(#sx-skin)', strokeWidth: w * 0.75, strokeLinecap: 'round' as const })
  return (
    <svg
      className={`sorc__hand${mirror ? ' sorc__hand--r' : ''}`}
      viewBox="-34 -78 68 98"
      style={{ left: `${((x - 34) / 400) * 100}%`, top: `${((392 - 78) / 500) * 100}%`, width: '17%', height: '19.6%' }}
      aria-hidden="true"
    >
      <path d="M-3 10 L-4 24 L4 24 L3 10Z" fill="#0c0f0d" />
      <path d="M-6 8 C-7 1 -5 -5 0 -5 C5 -5 7 1 6 8 C4 12 -4 12 -6 8Z" fill="#0e1210" />
      <g className="sorc__fire" transform="translate(0 4)">
        <circle cx="0" cy="-26" r="32" fill="url(#sx-fire-glow)" />
        <path className="fire fire--a" d="M0 -14 C-9 -26 -6 -42 0 -66 C8 -46 11 -28 0 -14Z" fill="url(#sx-flame)" />
        <path className="fire fire--b" d="M-5 -14 C-15 -24 -11 -36 -8 -50 C-4 -40 1 -30 -5 -14Z" fill="url(#sx-flame)" opacity="0.8" />
        <path className="fire fire--c" d="M5 -14 C14 -24 12 -34 10 -46 C5 -36 0 -28 5 -14Z" fill="url(#sx-flame)" opacity="0.8" />
        <ellipse cx="0" cy="-16" rx="3.4" ry="6" fill="#eafff3" opacity="0.9" />
      </g>
      <g className="sorc__fingers" opacity="0.8">
        <path {...fin(1.5)} d="M-6 -4 C-9 -16 -10 -26 -8 -35" />
        <path {...fin(1.4)} d="M-2 -6 C-3 -20 -3 -32 -1 -44" />
        <path {...fin(1.4)} d="M2.5 -6 C4 -19 5 -29 6 -38" />
        <path {...fin(1.2)} d="M6.5 -3 C10 -13 12 -21 12 -29" />
        <path {...fin(1.5)} d="M-8 6 C-17 4 -22 -4 -23 -15" />
        {[[-9, -17], [-3, -22], [4.5, -20], [10, -15], [-20, -3]].map(([cx, cy]) => (
          <circle key={`${cx}${cy}`} cx={cx} cy={cy} r="1.6" fill="#c8d8cd" />
        ))}
      </g>
    </svg>
  )
}

function HoodBack() {
  return (
    <svg className="sl" viewBox="0 0 400 500" aria-hidden="true">
      <path d={OPENING} fill="#020101" stroke="#020101" strokeWidth="10" strokeLinejoin="round" />
    </svg>
  )
}

function Face() {
  return (
    <svg className="sl" viewBox="0 0 400 500" aria-hidden="true">
      <path d={FACE} fill="url(#sx-face)" />
      <g fill="rgba(0,0,0,0.65)" filter="url(#sx-blur3)">
        <ellipse cx="181" cy="126" rx="6" ry="14" />
        <ellipse cx="219" cy="126" rx="6" ry="14" />
      </g>
      <g fill="rgba(0,0,0,0.95)" filter="url(#sx-soft)">
        <ellipse cx="188" cy="98" rx="10" ry="6.5" />
        <ellipse cx="212" cy="98" rx="10" ry="6.5" />
      </g>
      <path d="M200 106 L196 126 Q200 129 204 126Z" fill="#2a211c" opacity="0.9" />
      <g fill="none" stroke="#1a0d0c" strokeLinecap="round">
        <path d="M189 142 Q200 146 211 142" strokeWidth="1.5" />
        <path d="M192 140 L192.5 145 M196 141 L196 146 M200 141.5 L200 146.5 M204 141 L204 146 M208 140 L207.5 145" strokeWidth="0.8" />
        <path d="M192 76 L196 88 L191 100 M214 82 L210 96 L214 110 M183 120 L190 128 L186 140 M217 124 L211 134 M200 66 L203 74 L199 82" strokeWidth="0.9" opacity="0.75" />
      </g>
      <rect x="160" y="58" width="80" height="112" fill="url(#sx-face-shadow)" />
      <g fill="none" stroke="rgba(190,226,205,0.55)" strokeWidth="1.5" strokeLinecap="round" filter="url(#sx-soft)">
        <path d="M176 108 C181 114 184 116 188 116" />
        <path d="M224 108 C219 114 216 116 212 116" />
        <path d="M178 132 C182 148 192 158 200 163 C208 158 218 148 222 132" strokeWidth="1.3" />
      </g>
    </svg>
  )
}

function Eyes() {
  return (
    <svg className="sorc__eyesvg" viewBox="150 60 100 80" aria-hidden="true">
      <circle cx="188" cy="98" r="8" fill="url(#sx-eye-spill)" />
      <circle cx="212" cy="98" r="8" fill="url(#sx-eye-spill)" />
      <circle cx="188.5" cy="97.5" r="4.5" fill="url(#sx-eye-halo)" />
      <circle cx="211.5" cy="97.5" r="4.5" fill="url(#sx-eye-halo)" />
      <g className="sorc__flare">
        <circle cx="188" cy="98" r="8" fill="url(#sx-eye-halo)" />
        <circle cx="212" cy="98" r="8" fill="url(#sx-eye-halo)" />
        <ellipse cx="200" cy="97.5" rx="34" ry="1.5" fill="url(#sx-streak)" />
      </g>
      <g fill="#f4fff9" stroke="#3cff8f" strokeWidth="0.5" strokeLinejoin="round">
        <path d="M182 95 C186 93.6 191 95 194 98.6 C190 98.6 186 98 182 95Z" />
        <path d="M218 95 C214 93.6 209 95 206 98.6 C210 98.6 214 98 218 95Z" />
      </g>
    </svg>
  )
}

function HoodFront() {
  return (
    <svg className="sl" viewBox="0 0 400 500" aria-hidden="true">
      <g filter="url(#sx-cloth)">
        <path d={`${HOOD_OUTER} ${OPENING}`} fillRule="evenodd" fill="url(#sx-hood)" />
      </g>
      <path d={OPENING} fill="none" stroke="#000" strokeWidth="9" opacity="0.8" filter="url(#sx-blur3)" />
      <g className="sorc__detail" fill="none" stroke="rgba(0,0,0,0.7)" strokeWidth="1.5" strokeLinecap="round">
        <path d="M140 160 C134 116 146 78 170 52" />
        <path d="M152 168 C146 126 158 86 182 60" />
        <path d="M260 160 C266 116 254 78 230 52" />
        <path d="M248 168 C254 126 242 86 218 60" />
        <path d="M204 6 C198 24 196 42 198 56" />
      </g>
      <path d={OPENING} fill="none" stroke="url(#sx-eye-rim)" strokeWidth="2.4" filter="url(#sx-soft)" className="sorc__eyerim" />
      <path d={HOOD_OUTER} fill="none" stroke="url(#sx-rim-green)" strokeWidth="3" filter="url(#sx-blur3)" opacity="0.3" />
    </svg>
  )
}

// ---------------------------------------------------------------------------

/**
 * Layered SVG sorcerer. The head is split into hood, face and eyes so a turn can slide the
 * layers by different amounts. Each animated part is its own element, so motion stays on the
 * compositor. `awake` false is the dormant state: bowed head, dark eyes, no palm fire.
 */
export default function Sorcerer({ pose, awake = true }: { pose: number; awake?: boolean }) {
  const [prevAwake, setPrevAwake] = useState(awake)
  const [rising, setRising] = useState(false)
  if (prevAwake !== awake) {
    setPrevAwake(awake)
    setRising(awake)
  }
  useEffect(() => {
    if (!rising) return
    const id = window.setTimeout(() => setRising(false), 2400)
    return () => window.clearTimeout(id)
  }, [rising])

  const p = awake ? POSES[pose === FRONT_POSE ? 8 : pose] : BOWED
  const looking = awake && pose !== FRONT_POSE
  const cls = ['sorc', awake ? 'sorc--awake' : 'sorc--dormant', looking ? 'sorc--look' : '', rising ? 'sorc--rising' : '']
    .filter(Boolean)
    .join(' ')

  return (
    <div className={cls} role="img" aria-label="A hooded sorcerer floating in meditation">
      <Defs />
      <div className="sorc__float">
        <Tendrils />
        <Body />
        <Hems />
        <Hand x={108} />
        <Hand x={292} mirror />
        <div className="sorc__head" style={{ transform: p.head }}>
          <div className="sorc__layer sorc__layer--hood" style={{ transform: p.hood }}>
            <HoodBack />
          </div>
          <div className="sorc__layer sorc__layer--face" style={{ transform: p.face }}>
            <Face />
            <div className="sorc__eyes">
              <div className="sorc__cast" />
              <Eyes />
            </div>
          </div>
          <div className="sorc__layer sorc__layer--trail" style={{ transform: p.face }} aria-hidden="true">
            <div className="sorc__eyes">
              <Eyes />
            </div>
          </div>
          <div className="sorc__layer sorc__layer--hood" style={{ transform: p.hood }}>
            <HoodFront />
          </div>
        </div>
      </div>
    </div>
  )
}
