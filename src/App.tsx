import { useEffect, useState } from 'react'
import Chamber from './components/chamber/Chamber'
import Landing from './components/Landing'
import { FRONT_POSE } from './components/Sorcerer'
import WheelScene from './components/WheelScene'

/** landing: dormant chamber. entering: the awakening beat. wheel: the fate wheel. */
type Phase = 'landing' | 'entering' | 'wheel'

const AWAKENING_MS = 1000

export default function App() {
  const [repo, setRepo] = useState<string | null>(null)
  const [phase, setPhase] = useState<Phase>('landing')
  const [pose, setPose] = useState(FRONT_POSE)
  const [flare, setFlare] = useState(0)

  useEffect(() => {
    if (phase !== 'entering') return
    const id = window.setTimeout(() => setPhase('wheel'), AWAKENING_MS)
    return () => window.clearTimeout(id)
  }, [phase])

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
        {phase !== 'wheel' && (
          <Landing
            leaving={phase === 'entering'}
            onSubmit={(url) => {
              setRepo(url)
              setPhase('entering')
            }}
          />
        )}
        {repo && phase !== 'landing' && (
          <WheelScene
            repo={repo}
            onPose={setPose}
            onFlare={() => setFlare((n) => n + 1)}
            onBack={() => {
              setRepo(null)
              setPhase('landing')
              setPose(FRONT_POSE)
            }}
          />
        )}
      </main>
    </>
  )
}
