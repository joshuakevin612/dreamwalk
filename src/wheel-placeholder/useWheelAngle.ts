// TEMPORARY placeholder. Replaced by Kiro's spec implementation in src/wheel/. Delete after swap.
import { useEffect, useState, type RefObject } from 'react'

export interface WheelOpts {
  wedges: number
  deadZoneRatio: number
}

/** 0 deg is straight up, angles grow clockwise. Wedge 0 is centred at the top. */
export function angleToWedge(
  dx: number,
  dy: number,
  radius: number,
  opts: WheelOpts,
): { angleDeg: number; wedgeIndex: number | null } {
  const angleDeg = ((((Math.atan2(dx, -dy) * 180) / Math.PI) % 360) + 360) % 360
  if (Math.hypot(dx, dy) < radius * opts.deadZoneRatio) return { angleDeg, wedgeIndex: null }
  const size = 360 / opts.wedges
  return { angleDeg, wedgeIndex: Math.floor((angleDeg + size / 2) / size) % opts.wedges }
}

interface State {
  angleDeg: number | null
  wedgeIndex: number | null
  distance: number
}
const EMPTY: State = { angleDeg: null, wedgeIndex: null, distance: 0 }

export function useWheelAngle(
  ref: RefObject<HTMLElement>,
  opts?: { wedges?: number; deadZoneRatio?: number },
): State {
  const wedges = opts?.wedges ?? 6
  const deadZoneRatio = opts?.deadZoneRatio ?? 0.25
  const [state, setState] = useState<State>(EMPTY)

  useEffect(() => {
    const update = (e: PointerEvent) => {
      const el = ref.current
      if (!el) return
      const r = el.getBoundingClientRect()
      const radius = Math.min(r.width, r.height) / 2
      const dx = e.clientX - (r.left + r.width / 2)
      const dy = e.clientY - (r.top + r.height / 2)
      const distance = Math.hypot(dx, dy)
      if (distance > radius) return setState((s) => (s === EMPTY ? s : EMPTY))
      const { angleDeg, wedgeIndex } = angleToWedge(dx, dy, radius, { wedges, deadZoneRatio })
      const a = Math.round(angleDeg)
      setState((s) =>
        s.angleDeg === a && s.wedgeIndex === wedgeIndex
          ? s
          : { angleDeg: a, wedgeIndex, distance: Math.round(distance) },
      )
    }
    const clear = () => setState(EMPTY)
    const up = (e: PointerEvent) => {
      if (e.pointerType === 'touch') clear()
    }
    window.addEventListener('pointermove', update)
    window.addEventListener('pointerdown', update)
    window.addEventListener('pointerup', up)
    document.documentElement.addEventListener('pointerleave', clear)
    return () => {
      window.removeEventListener('pointermove', update)
      window.removeEventListener('pointerdown', update)
      window.removeEventListener('pointerup', up)
      document.documentElement.removeEventListener('pointerleave', clear)
    }
  }, [ref, wedges, deadZoneRatio])

  return state
}
