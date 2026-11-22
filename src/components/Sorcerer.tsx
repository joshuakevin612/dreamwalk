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
 * Each pose is a hard-coded variant of the head: the hood shifts a little, the face a lot
 * (parallax sells the turn), and the whole head tilts and skews. Looking left/right also
 * narrows the face; looking up lifts the chin, looking down tucks it.
 */
const POSES: Transform[] = Array.from({ length: 9 }, (_, k) => {
  if (k === 8) return { hood: '', face: '', head: '' } // front
  const a = (k * 45 * Math.PI) / 180
  const dx = Math.round(Math.sin(a) * 100) / 100
  const dy = Math.round(-Math.cos(a) * 100) / 100
  return {
    hood: `translate(${dx * 4}px, ${dy * 3}px)`,
    face: `translate(${dx * 13}px, ${dy * 9}px) scale(${1 - Math.abs(dx) * 0.16}, 1)`,
    head: `rotate(${dx * 9}deg) skewX(${-dx * 5}deg) translateY(${dy * -2}px)`,
  }
})

export default function Sorcerer({ pose }: { pose: number }) {
  const p = POSES[pose === FRONT_POSE ? 8 : pose]
  return (
    <svg className="sorc" viewBox="0 0 400 500" role="img" aria-label="A hooded sorcerer floating in meditation">
      <defs>
        <radialGradient id="so-aura" cx="50%" cy="45%" r="50%">
          <stop offset="0" stopColor="#3cff8f" stopOpacity="0.28" />
          <stop offset="1" stopColor="#3cff8f" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="so-robe" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#10261a" />
          <stop offset="1" stopColor="#050c08" />
        </linearGradient>
        <radialGradient id="so-hand" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#d6ffe8" />
          <stop offset="0.35" stopColor="#3cff8f" />
          <stop offset="1" stopColor="#3cff8f" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="200" cy="250" rx="190" ry="220" fill="url(#so-aura)" />

      <g className="sorc__float">
        {/* shadow-free levitation: a faint ground glow far below */}
        <ellipse className="sorc__under" cx="200" cy="486" rx="110" ry="9" />

        {/* crossed legs / skirt of the robe */}
        <path className="robe" d="M52 408 Q200 352 348 408 Q386 446 336 466 Q200 496 64 466 Q14 446 52 408Z" />
        <path className="fold" d="M110 436 Q200 462 290 436 M150 420 Q200 436 250 420" />

        {/* torso */}
        <path className="robe" d="M128 232 Q200 204 272 232 L304 404 Q200 436 96 404Z" />
        <path className="fold" d="M200 238 L200 420 M160 250 L146 400 M240 250 L254 400" />

        {/* arms resting on knees */}
        <path className="sleeve" d="M138 246 Q82 310 92 388" />
        <path className="sleeve" d="M262 246 Q318 310 308 388" />

        {/* hands: glow plus orbiting rune sparks */}
        {[92, 308].map((x, i) => (
          <g key={x} transform={`translate(${x} 396)`}>
            <circle className="hand-glow" r="30" fill="url(#so-hand)" style={{ animationDelay: `${i * -1.1}s` }} />
            <circle r="7" fill="#eafff3" />
            <g className="sorc__detail">
              <path className="spark-rune r1" d={i ? 'M-2 -16 L2 -22 M0 -22 L0 -12' : 'M0 -22 L0 -12 M-3 -17 L3 -17'} />
              <path className="spark-rune r2" d={i ? 'M-16 -4 L-22 0 L-16 4' : 'M16 -4 L22 0 L16 4'} />
              <path className="spark-rune r3" d="M-6 -28 L6 -28" />
            </g>
          </g>
        ))}

        {/* high collar */}
        <path className="collar" d="M126 232 L146 150 L186 206 L200 196 L214 206 L254 150 L274 232 Q200 262 126 232Z" />

        {/* head: hood and face turn as separate layers */}
        <g className="sorc__head" style={{ transform: p.head }}>
          <g className="sorc__layer" style={{ transform: p.hood }}>
            <path className="hood" d="M146 170 Q142 96 176 70 Q192 52 202 40 Q212 56 226 70 Q260 96 256 170 Q246 208 200 212 Q154 208 146 170Z" />
            <path className="hood-rim" d="M158 168 Q158 108 200 98 Q242 108 242 168" />
          </g>
          <g className="sorc__layer" style={{ transform: p.face }}>
            <ellipse className="face" cx="200" cy="150" rx="34" ry="42" />
            <path className="eye" d="M180 144 L193 148 L180 150Z" />
            <path className="eye" d="M220 144 L207 148 L220 150Z" />
            <rect className="mouth" x="190" y="176" width="20" height="3" rx="1.5" />
            <path className="sorc__detail mouth-rune" d="M200 182 L200 192 M195 186 L205 186" />
          </g>
        </g>
      </g>
    </svg>
  )
}
