import { useEffect, useState, type RefObject } from 'react'
import { angleToWedge } from './angleToWedge'

interface WheelState {
  angleDeg: number | null
  wedgeIndex: number | null
  distance: number
}

const IDLE: WheelState = { angleDeg: null, wedgeIndex: null, distance: 0 }

/**
 * React hook that tracks which spell-circle wedge the pointer or finger is over.
 *
 * @param ref - ref to the circle element; radius is derived from its bounding rect.
 * @param opts - optional wedge count (default 6) and dead-zone ratio (default 0.25).
 * @returns current angle in degrees, wedge index (null = dead zone / not over element), and distance from center.
 */
export function useWheelAngle(
  ref: RefObject<HTMLElement>,
  opts?: { wedges?: number; deadZoneRatio?: number },
): WheelState {
  const wedges = opts?.wedges ?? 6
  const deadZoneRatio = opts?.deadZoneRatio ?? 0.25

  const [state, setState] = useState<WheelState>(IDLE)

  useEffect(() => {
    const handlePointer = (e: PointerEvent) => {
      const el = ref.current
      if (!el) return

      const rect = el.getBoundingClientRect()
      const radius = Math.min(rect.width, rect.height) / 2
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      const dx = e.clientX - cx
      const dy = e.clientY - cy
      const distance = Math.hypot(dx, dy)

      // Pointer is outside the element's circle — reset
      if (distance > radius) {
        setState((s) => (s === IDLE ? s : IDLE))
        return
      }

      const { angleDeg, wedgeIndex } = angleToWedge(dx, dy, radius, { wedges, deadZoneRatio })
      const roundedAngle = Math.round(angleDeg)
      const roundedDistance = Math.round(distance)

      setState((s) =>
        s.angleDeg === roundedAngle &&
        s.wedgeIndex === wedgeIndex &&
        s.distance === roundedDistance
          ? s
          : { angleDeg: roundedAngle, wedgeIndex, distance: roundedDistance },
      )
    }

    const handlePointerUp = (e: PointerEvent) => {
      // On touch devices, lifting the finger clears the selection
      if (e.pointerType === 'touch') {
        setState((s) => (s === IDLE ? s : IDLE))
      }
    }

    const handlePointerLeave = () => {
      setState((s) => (s === IDLE ? s : IDLE))
    }

    window.addEventListener('pointermove', handlePointer)
    window.addEventListener('pointerdown', handlePointer)
    window.addEventListener('pointerup', handlePointerUp)
    document.documentElement.addEventListener('pointerleave', handlePointerLeave)

    return () => {
      window.removeEventListener('pointermove', handlePointer)
      window.removeEventListener('pointerdown', handlePointer)
      window.removeEventListener('pointerup', handlePointerUp)
      document.documentElement.removeEventListener('pointerleave', handlePointerLeave)
    }
  }, [ref, wedges, deadZoneRatio])

  return state
}
