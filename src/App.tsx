import { useState } from 'react'
import Embers from './components/Embers'
import Landing from './components/Landing'
import WheelScene from './components/WheelScene'

export default function App() {
  const [repo, setRepo] = useState<string | null>(null)
  return (
    <>
      <Embers />
      <main className="app">
        {repo ? <WheelScene repo={repo} onBack={() => setRepo(null)} /> : <Landing onSubmit={setRepo} />}
      </main>
    </>
  )
}
