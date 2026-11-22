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
