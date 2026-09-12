import { useState } from 'react'
import { DEFAULT_SETTINGS } from '../sim/types'
import { ControlPanel } from './ControlPanel'
import { ParticleCanvas } from './ParticleCanvas'

export function App() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)

  return (
    <main className="app">
      <ParticleCanvas settings={settings} />
      <ControlPanel settings={settings} onChange={setSettings} />
    </main>
  )
}
