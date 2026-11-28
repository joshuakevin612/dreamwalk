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

const PORTRAITS = ['front', 'left', 'right', 'up', 'down', 'dormant'] as const
type Portrait = (typeof PORTRAITS)[number]

/** Diagonals fall back to up/down; a clean vertical turn reads better than a half-turn. */
const POSE_PORTRAIT: Portrait[] = ['up', 'up', 'right', 'down', 'down', 'down', 'left', 'up']

/** Palm fire: one green flame with a soft halo, placed just above an open palm. */
function Fire({ x, y }: { x: number; y: number }) {
  return (
    <svg className="sorc__fire" viewBox="-34 -78 68 98" style={{ left: `${x - 8}%`, top: `${y - 11}%`, width: '16%', height: '12%' }} aria-hidden="true">
      <defs>
        <radialGradient id="sx-fire-glow">
          <stop offset="0" stopColor="#3cff8f" stopOpacity="0.55" />
          <stop offset="1" stopColor="#3cff8f" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="sx-flame" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#eafff3" />
          <stop offset="0.35" stopColor="#3cff8f" />
          <stop offset="1" stopColor="#0b6b3a" stopOpacity="0" />
        </linearGradient>
        <filter id="sx-blur3" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>
      <circle cx="0" cy="-22" r="44" fill="url(#sx-fire-glow)" />
      <g filter="url(#sx-blur3)">
        <path className="fire" d="M-9 -8 C-17 -26 -8 -44 0 -68 C9 -46 18 -26 9 -8 C4 -2 -4 -2 -9 -8Z" fill="url(#sx-flame)" />
      </g>
    </svg>
  )
}

/** The photographed figure. All six images stay mounted so pose swaps never flicker. */
function Figure({ active }: { active: Portrait }) {
  // the world light is clipped to the visible pose's own alpha, so it lands on the robe
  // and never tints the room around him as a box
  const mask = `url(/sorcerer/full/web/${active}.webp)`
  const lit = { WebkitMaskImage: mask, maskImage: mask }
  return (
    <div className="sorc__photo">
      {PORTRAITS.map((n) => (
        <img key={n} src={`/sorcerer/full/web/${n}.webp`} alt="" draggable={false} style={{ opacity: n === active ? 1 : 0 }} />
      ))}
      {/* light from the world: overlay/soft-light keep black black */}
      <div className="sorc__up" style={lit} />
      <div className="sorc__rim" style={lit} />
    </div>
  )
}

// ---------------------------------------------------------------------------

/**
 * Photo sorcerer: six full-body images swapped by pose, feathered into the dark.
 * `awake` false is the dormant state: eyes closed, hands down, no palm fire.
 */
export default function Sorcerer({ pose, awake = true }: { pose: number; awake?: boolean }) {
  const shown: Portrait = !awake ? 'dormant' : pose === FRONT_POSE ? 'front' : POSE_PORTRAIT[pose]
  const looking = awake && pose !== FRONT_POSE
  const cls = ['sorc', awake ? 'sorc--awake' : 'sorc--dormant', looking ? 'sorc--look' : ''].filter(Boolean).join(' ')

  return (
    <div className={cls} role="img" aria-label="A hooded sorcerer floating in meditation">
      <div className="sorc__float">
        <Figure active={shown} />
        <Fire x={11.3} y={67.5} />
        <Fire x={88.7} y={68.2} />
      </div>
    </div>
  )
}
