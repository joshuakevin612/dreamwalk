import { useEffect, useRef, useState, type RefObject } from 'react'
import { useWheelAngle } from '../wheelApi'
import { fetchTeasers, fetchVision, isAbort } from '../api/client'
import { deathScore } from '../analysis/deathScore'
import { downloadMarkdown } from '../export/markdown'
import { MOCK_TEASERS, VISIONS, mockAnalysis, mockVision } from '../mock/visions'
import { FATES, type Fate, type Vision } from '../shared/types'
import type { AnalysisState } from '../App'
import { FRONT_POSE, poseFromAngle } from './Sorcerer'
import SpellCircle from './SpellCircle'
import './WheelScene.css'

/** Renders `backtick` spans from the LLM as <code>; everything else stays plain text. */
function withCode(text: string) {
  return text.split(/`([^`]+)`/).map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part))
}

const WEDGE_SPAN = 360 / VISIONS.length

const SLOW_TEASER = 'The dead are slow to speak.'
const SILENT = 'The spirits are silent. Showing an old vision.'

interface Props {
  repo: string
  analysis: AnalysisState
  onBack: () => void
  /** Reports where the sorcerer should be looking; he lives in the shared chamber behind this UI. */
  onPose: (pose: number) => void
  /** Called when a wedge is clicked, so the chamber can flare. */
  onFlare?: () => void
}

export default function WheelScene({ repo, analysis: state, onBack, onPose, onFlare }: Props) {
  const stageRef = useRef<HTMLDivElement>(null)
  const { angleDeg, wedgeIndex } = useWheelAngle(stageRef as RefObject<HTMLElement>)
  const [keyIndex, setKeyIndex] = useState<number | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const [teasers, setTeasers] = useState<string[] | null>(null)
  const [visions, setVisions] = useState<Partial<Record<Fate, Vision>>>({})
  const [notice, setNotice] = useState<string | null>(null)
  const visionsRef = useRef(visions)
  visionsRef.current = visions

  const real = state.kind === 'ready' ? state.analysis : null
  const fallback = state.kind === 'fallback'

  // Teasers: fetched once, as soon as the analysis arrives.
  useEffect(() => {
    if (fallback) {
      setTeasers(MOCK_TEASERS)
      setNotice(SILENT)
      return
    }
    if (!real) return
    const ac = new AbortController()
    fetchTeasers(real, ac.signal)
      .then(setTeasers)
      .catch((e) => {
        if (isAbort(e)) return
        setTeasers(MOCK_TEASERS)
        setNotice(SILENT)
      })
    return () => ac.abort()
  }, [real, fallback])

  // Visions: fetched when a fate is opened, cached per fate.
  useEffect(() => {
    if (selected === null) return
    const fate = FATES[selected]
    if (visionsRef.current[fate]) return
    const store = (v: Vision) => setVisions((m) => ({ ...m, [fate]: v }))
    if (fallback) {
      store(mockVision(selected))
      return
    }
    if (!real) return
    const ac = new AbortController()
    fetchVision(real, fate, ac.signal)
      .then(store)
      .catch((e) => {
        if (isAbort(e)) return
        store(mockVision(selected))
        setNotice(SILENT)
      })
    return () => ac.abort()
  }, [selected, real, fallback])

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
  const vision = selected !== null ? visions[FATES[selected]] ?? null : null
  const shown = real ?? (fallback ? mockAnalysis(name) : null)
  const death = real ? deathScore(real, new Date()) : null
  const commit = shown?.lastCommit?.message.split(String.fromCharCode(10))[0].trim()

  return (
    <section className="scene">
      <header className="hud">
        <div className="hud__plate">
          <p className="hud__label">The departed</p>
          <p className="hud__repo">{name}</p>
          <dl className="hud__stats">
            <div><dt>Dead for</dt><dd>{shown ? `${shown.daysDead} days` : '—'}</dd></div>
            <div title={death ? death.factors.map((f) => `${f.name} +${f.points}`).join(', ') || 'No marks against it' : undefined}>
              <dt><span className="hud__long">Death score</span><span className="hud__short">Death</span></dt>
              <dd>{death ? `${death.score} · ${death.verdict}` : '—'}</dd>
            </div>
            <div><dt>Stars</dt><dd>{shown ? shown.stars.toLocaleString() : '—'}</dd></div>
            <div><dt>Last commit</dt><dd>{shown ? (commit ? `"${commit}"` : 'none') : '—'}</dd></div>
          </dl>
          <p className="hud__notice" role="status" aria-live="polite">{notice}</p>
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
            <p>{teasers ? teasers[active as number] : SLOW_TEASER}</p>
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
        <div className="vision" role="dialog" aria-modal="true" aria-label={`${chosen.name} vision`} aria-busy={!vision}>
          <div className="vision__panel">
            <p className="vision__eyebrow">A vision of {name}</p>
            <h2>{chosen.name}</h2>
            {vision ? (
              <>
                <p className="vision__lede">{vision.opening}</p>
                <ol>
                  {vision.steps.map((s) => (
                    <li key={s.title}>
                      <span className="vision__step">{s.title}</span>
                      {s.detail && <span className="vision__detail">{withCode(s.detail)}</span>}
                    </li>
                  ))}
                </ol>
                {vision.risks.length > 0 && (
                  <>
                    <h3>Risks</h3>
                    <ul className="vision__risks">
                      {vision.risks.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  </>
                )}
                {vision.effort && (
                  <p className="vision__effort"><span>Effort</span> {vision.effort}</p>
                )}
              </>
            ) : (
              <p className="vision__lede vision__wait">The dead are slow to speak.</p>
            )}
            <div className="vision__actions">
              <button autoFocus onClick={() => setSelected(null)}>Close vision</button>
              {vision && shown && (
                <button onClick={() => downloadMarkdown(shown, vision)}>Export as markdown</button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
