import { useEffect } from 'react'
import { usePrefersReducedMotion } from '../../usePrefersReducedMotion'
import Sorcerer from '../Sorcerer'
import Haze from './Haze'
import CandleLayer from './CandleLayer'
import Fog from './Fog'
import GlowCanvas from './GlowCanvas'
import Grain from './Grain'
import { applyStageVars } from './geometry'
import LightCanvas from './LightCanvas'
import RoomCanvas from './RoomCanvas'
import { flareCircle, setAwake, setCircleTarget } from './lightState'
import './Chamber.css'

interface Props {
  /** Dormant (false): eyes dark, head bowed, candles low. Awake (true): flare, eyes ignite. */
  awake: boolean
  /** Head pose from poseFromAngle. */
  pose: number
  /** How hard the spell circle burns: 0 dormant, ~0.45 idle, 1 while a wedge is hovered. */
  circleEnergy?: number
  /** Bump this number to flare the circle (a wedge was clicked). */
  flare?: number
}

/**
 * The one shared scene: stone chamber, candle ring, sorcerer, mist and the
 * post-processing overlays. Landing and wheel UI are drawn on top of it.
 */
export default function Chamber({ awake, pose, circleEnergy = 0, flare = 0 }: Props) {
  const reduced = usePrefersReducedMotion()

  useEffect(() => {
    setAwake(awake, performance.now() / 1000, reduced)
  }, [awake, reduced])

  useEffect(() => {
    setCircleTarget(awake ? circleEnergy : 0)
  }, [awake, circleEnergy])

  useEffect(() => {
    if (flare > 0) flareCircle(performance.now() / 1000)
  }, [flare])

  useEffect(() => {
    applyStageVars()
    window.addEventListener('resize', applyStageVars)
    return () => window.removeEventListener('resize', applyStageVars)
  }, [])

  // Mouse parallax: layers read --px / --py (-1..1) and shift by different amounts.
  useEffect(() => {
    if (reduced) return
    const root = document.documentElement
    let raf = 0
    let nx = 0
    let ny = 0
    const apply = () => {
      raf = 0
      root.style.setProperty('--px', nx.toFixed(3))
      root.style.setProperty('--py', ny.toFixed(3))
    }
    const onMove = (e: PointerEvent) => {
      nx = (e.clientX / window.innerWidth - 0.5) * 2
      ny = (e.clientY / window.innerHeight - 0.5) * 2
      if (!raf) raf = requestAnimationFrame(apply)
    }
    window.addEventListener('pointermove', onMove)
    return () => {
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(raf)
      root.style.removeProperty('--px')
      root.style.removeProperty('--py')
    }
  }, [reduced])

  return (
    <div className={`chamber${awake ? ' chamber--awake' : ''}`}>
      <RoomCanvas />
      <LightCanvas />
      <CandleLayer layer="back" />
      <Fog layer="back" />
      <Haze />
      <div className="chamber__figure par-figure">
        <div className="chamber__floorglow" aria-hidden="true" />
        <Sorcerer pose={pose} awake={awake} />
      </div>
      <CandleLayer layer="front" />
      <Fog layer="front" />
      <GlowCanvas />
      <div className="chamber__warmth" aria-hidden="true" />
      <div className="chamber__vignette" aria-hidden="true" />
      <Grain />
    </div>
  )
}
