import { useRef, useState } from 'react'
import type { ParticleScene } from '../sim/ParticleScene'
import { DEFAULT_SETTINGS } from '../sim/types'
import { useTracker } from '../tracking/useTracker'
import { ControlPanel } from './ControlPanel'
import { DebugOverlay } from './DebugOverlay'
import { ParticleCanvas } from './ParticleCanvas'
import { recordFixture } from './recordFixture'
import { useHands } from './useHands'
import { useKey } from './useKey'

export function App() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [debug, setDebug] = useState(false)
  const sceneRef = useRef<ParticleScene | null>(null)
  const tracker = useTracker()
  const hands = useHands(tracker.result)

  useKey({
    d: () => setDebug((on) => !on),
    f: () => tracker.setFaceEnabled(!tracker.status.face),
    r: () => recordFixture(tracker.result),
  })

  return (
    <main className="app">
      <ParticleCanvas settings={settings} sceneRef={sceneRef} />
      <ControlPanel
        settings={settings}
        onChange={setSettings}
        tracking={tracker.status}
        onStartTracking={tracker.start}
        onStopTracking={tracker.stop}
      />
      <DebugOverlay
        visible={debug}
        videoRef={tracker.videoRef}
        status={tracker.status}
        result={tracker.result}
        hands={hands}
        renderFps={() => sceneRef.current?.renderFps ?? 0}
      />
    </main>
  )
}
