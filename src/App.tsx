import { useEffect, useRef, useState } from 'react'
import { analyzeRepo, isAbort, ApiFailure } from './api/client'
import type { RepoAnalysis } from './shared/types'
import Chamber from './components/chamber/Chamber'
import Landing from './components/Landing'
import { FRONT_POSE } from './components/Sorcerer'
import WheelScene from './components/WheelScene'

/** landing: dormant chamber. entering: the awakening beat. wheel: the fate wheel. */
type Phase = 'landing' | 'entering' | 'wheel'

/** loading: the request is out. ready: real data. fallback: the backend failed, use mock data. */
export type AnalysisState =
  | { kind: 'loading' }
  | { kind: 'ready'; analysis: RepoAnalysis }
  | { kind: 'fallback' }

const AWAKENING_MS = 1000

const repoName = (url: string) =>
  url.replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').replace(/(\.git)?\/?$/, '')

export default function App() {
  const [repo, setRepo] = useState<string | null>(null)
  const [phase, setPhase] = useState<Phase>('landing')
  const [pose, setPose] = useState(FRONT_POSE)
  const [flare, setFlare] = useState(0)
  const [analysis, setAnalysis] = useState<AnalysisState>({ kind: 'loading' })
  const [landingError, setLandingError] = useState<string | null>(null)
  const controller = useRef<AbortController | null>(null)

  useEffect(() => {
    if (phase !== 'entering') return
    const id = window.setTimeout(() => setPhase('wheel'), AWAKENING_MS)
    return () => window.clearTimeout(id)
  }, [phase])

  useEffect(() => () => controller.current?.abort(), [])

  const reset = () => {
    controller.current?.abort()
    setRepo(null)
    setPhase('landing')
    setPose(FRONT_POSE)
  }

  const begin = (url: string) => {
    controller.current?.abort()
    const ac = new AbortController()
    controller.current = ac
    setLandingError(null)
    setAnalysis({ kind: 'loading' })
    setRepo(url)
    setPhase('entering')
    analyzeRepo(repoName(url), ac.signal)
      .then((a) => setAnalysis({ kind: 'ready', analysis: a }))
      .catch((e) => {
        if (isAbort(e)) return
        if (e instanceof ApiFailure && (e.code === 'not_found' || e.code === 'bad_repo')) {
          setLandingError(e.message)
          reset()
          return
        }
        setAnalysis({ kind: 'fallback' })
      })
  }

  const awake = phase !== 'landing'

  return (
    <>
      <Chamber
        awake={awake}
        pose={awake ? pose : FRONT_POSE}
        circleEnergy={!awake ? 0 : pose !== FRONT_POSE ? 1 : 0.45}
        flare={flare}
      />
      <main className="app">
        {phase !== 'wheel' && <Landing leaving={phase === 'entering'} error={landingError} onSubmit={begin} />}
        {repo && phase !== 'landing' && (
          <WheelScene
            repo={repo}
            analysis={analysis}
            onPose={setPose}
            onFlare={() => setFlare((n) => n + 1)}
            onBack={reset}
          />
        )}
      </main>
    </>
  )
}
