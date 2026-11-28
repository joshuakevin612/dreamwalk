/**
 * The chamber's light level. 0.4 is the dormant, low-candle state, 1 is awake, and a
 * short flare rides on top when the sorcerer wakes. Canvases read it every frame.
 */
const DORMANT = 0.4
let from = DORMANT
let to = DORMANT
let startedAt = 0
let flareAt = -1e9
let still = false
const listeners = new Set<() => void>()

const ease = (x: number) => x * x * (3 - 2 * x)

function baseLevel(now: number): number {
  if (still) return to
  return from + (to - from) * ease(Math.min(1, Math.max(0, (now - startedAt) / 1.4)))
}

export function getLevel(now: number): number {
  const b = baseLevel(now)
  if (still) return b
  const dt = now - flareAt
  if (dt < 0 || dt > 4) return b
  return b + 0.8 * (dt < 0.3 ? dt / 0.3 : Math.exp(-(dt - 0.3) * 1.7))
}

/** 0 when dormant, 1 when awake. Used for the green light, which only exists once he wakes. */
export function getAwakeness(now: number): number {
  return Math.min(1, Math.max(0, (baseLevel(now) - DORMANT) / (1 - DORMANT)))
}

export function setAwake(awake: boolean, now: number, reducedMotion: boolean): void {
  from = baseLevel(now)
  to = awake ? 1 : DORMANT
  startedAt = now
  still = reducedMotion
  if (awake && !reducedMotion) flareAt = now
  listeners.forEach((l) => l())
}

export function onLightChange(cb: () => void): () => void {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

// ---------------------------------------------------------------------------
// The spell circle's own light. App says how strongly it should burn (0 dormant,
// ~0.45 idle, 1 while a wedge is hovered); the value here eases toward that, and a
// click adds a short flare on top.
// ---------------------------------------------------------------------------
let circleTarget = 0
let circleCur = 0
let circleT = -1
let circleFlareAt = -1e9

export function setCircleTarget(target: number): void {
  circleTarget = target
  listeners.forEach((l) => l())
}

export function flareCircle(now: number): void {
  if (!still) circleFlareAt = now
}

/** The circle-flare kick on its own, 0..1: a fast rise then a ~1.5s decay. Rooms react to it. */
export function getFlare(now: number): number {
  const fd = now - circleFlareAt
  if (fd < 0 || fd > 3) return 0
  return fd < 0.12 ? fd / 0.12 : Math.exp(-(fd - 0.12) * 2.4)
}

/** Whether the scene is frozen for reduced motion. */
export function isStill(): boolean {
  return still
}

/** Eased circle energy, roughly 0..2. Safe to call from several canvases per frame. */
export function getCircle(now: number): number {
  if (still) {
    circleCur = circleTarget
    return circleTarget
  }
  if (circleT < 0) circleT = now
  const dt = Math.max(0, Math.min(0.25, now - circleT))
  if (dt > 0) {
    const rate = circleTarget > circleCur ? 5 : 2.2
    circleCur += (circleTarget - circleCur) * (1 - Math.exp(-dt * rate))
    circleT = now
  }
  const fd = now - circleFlareAt
  const flare = fd < 0 || fd > 3 ? 0 : (fd < 0.15 ? fd / 0.15 : Math.exp(-(fd - 0.15) * 2.2)) * 0.9
  const breathe = 1 + 0.1 * Math.sin(now * 0.9) + 0.04 * Math.sin(now * 2.3)
  return circleCur * breathe + flare * Math.min(1, circleTarget + 0.4)
}
