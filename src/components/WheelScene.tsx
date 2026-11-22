import { useEffect, useRef, useState, type RefObject } from 'react'
import { useWheelAngle } from '../wheelApi'
import { MOCK_STATS, VISIONS } from '../mock/visions'
import { FRONT_POSE, poseFromAngle } from './Sorcerer'
import SpellCircle from './SpellCircle'
import './WheelScene.css'

const WEDGE_SPAN = 360 / VISIONS.length

interface Props {
  repo: string
  onBack: () => void
  /** Reports where the sorcerer should be looking; he lives in the shared chamber behind this UI. */
  onPose: (pose: number) => void
  /** Called when a wedge is clicked, so the chamber can flare. */
  onFlare?: () => void
}

export default function WheelScene({ repo, onBack, onPose, onFlare }: Props) {
  const stageRef = useRef<HTMLDivElement>(null)
  const { angleDeg, wedgeIndex } = useWheelAngle(stageRef as RefObject<HTMLElement>)
  const [keyIndex, setKeyIndex] = useState<number | null>(null)
  const [selected, setSelected] = useState<number | null>(null)

  // Pointer wins over keyboard; the keyboard wedge also steers the sorcerer's gaze.
  const active = wedgeIndex ?? keyIndex
  const gaze = wedgeIndex !== null ? angleDeg : keyIndex !== null ? keyIndex * WEDGE_SPAN : null
  const pose = poseFromAngle(gaze)

  useEffect(() => {
    onPose(pose)
  }, [pose, onPose])
  useEffect(() => () => onPose(FRONT_POSE), [onPose])

  useEffect(() => {
    if (selected === null) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSelected(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selected])

  const name = repo.replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').replace(/(\.git)?\/?$/, '')
  const hovered = active !== null ? VISIONS[active] : null
  const chosen = selected !== null ? VISIONS[selected] : null

  return (
    <section className="scene">
      <header className="hud">
        <div className="hud__plate">
          <p className="hud__label">The departed</p>
          <p className="hud__repo">{name}</p>
          <dl className="hud__stats">
            <div><dt>Dead for</dt><dd>{MOCK_STATS.daysDead} days</dd></div>
            <div><dt>Stars</dt><dd>{MOCK_STATS.stars.toLocaleString()}</dd></div>
            <div><dt>Last commit</dt><dd>"{MOCK_STATS.lastCommit}"</dd></div>
          </dl>
        </div>
        <button className="hud__back" onClick={onBack} aria-label="Name another repo">
          <span className="hud__long" aria-hidden="true">Name another repo</span>
          <span className="hud__short" aria-hidden="true">Back</span>
        </button>
      </header>

      <div className="stage par-circle" ref={stageRef}>
        <SpellCircle active={active} onSelect={(i) => {
          setSelected(i)
          onFlare?.()
        }} onKeyActive={setKeyIndex} />
      </div>

      <aside className="teaser" aria-live="polite">
        {hovered ? (
          <>
            <h2>{hovered.name}</h2>
            <p>{hovered.teaser}</p>
            <p className="teaser__hint">Click to see the full vision.</p>
          </>
        ) : (
          <>
            <h2>Choose a fate</h2>
            <p>Move across the circle, or use the arrow keys. Each wedge shows what the dream holds.</p>
          </>
        )}
      </aside>

      {chosen && (
        <div className="vision" role="dialog" aria-modal="true" aria-label={`${chosen.name} vision`}>
          <div className="vision__panel">
            <p className="vision__eyebrow">A vision of {name}</p>
            <h2>{chosen.name}</h2>
            <p className="vision__lede">{chosen.teaser}</p>
            <ol>
              {chosen.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            <p className="vision__note">Placeholder. The full vision for {name} arrives here.</p>
            <button autoFocus onClick={() => setSelected(null)}>Close vision</button>
          </div>
        </div>
      )}
    </section>
  )
}
