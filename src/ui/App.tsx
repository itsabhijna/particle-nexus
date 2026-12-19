import { useCallback, useEffect, useState } from 'react'
import { clampCount, GPU_COUNTS, type ParticleStage } from '../sim/stage'
import { suggestedCount } from '../sim/look'
import { DEFAULT_SETTINGS } from '../sim/types'
import { useTracker } from '../tracking/useTracker'
import { ControlPanel } from './ControlPanel'
import { DebugOverlay } from './DebugOverlay'
import { installDevHooks } from './devHooks'
import { ParticleCanvas } from './ParticleCanvas'
import { recordFixture } from './recordFixture'
import { recordGesture } from './recordGesture'
import { useGestures } from './useGestures'
import { useHands } from './useHands'
import { useKey } from './useKey'

export function App() {
  // A small screen starts with fewer particles, so each one still reads as a point.
  const [settings, setSettings] = useState(() => ({
    ...DEFAULT_SETTINGS,
    particleCount: suggestedCount(window.innerWidth * window.innerHeight * Math.min(window.devicePixelRatio, 2) ** 2),
  }))
  const [debug, setDebug] = useState(false)
  const [stage, setStage] = useState<ParticleStage | null>(null)
  const tracker = useTracker()
  const hands = useHands(tracker.result)
  const gestures = useGestures(tracker.result, hands)

  // The stage decides the particle budget: the fallback cannot take the GPU default.
  const onStage = useCallback((next: ParticleStage | null) => {
    setStage(next)
    if (next) {
      setSettings((prev) =>
        prev.particleCount === clampCount(prev.particleCount, next.counts)
          ? prev
          : { ...prev, particleCount: next.counts.default },
      )
      installDevHooks(next)
    }
  }, [])

  // The face landmarker runs only while the face formation is on screen.
  const { setFaceEnabled } = tracker
  const trackingRunning = tracker.status.state === 'running'
  useEffect(() => {
    if (trackingRunning) setFaceEnabled(settings.formation === 'face')
  }, [settings.formation, trackingRunning, setFaceEnabled])

  useKey({
    d: () => setDebug((on) => !on),
    f: () => tracker.setFaceEnabled(!tracker.status.face),
    r: () => recordFixture(tracker.result),
    g: () => recordGesture(gestures.window),
  })

  return (
    <main className="app">
      <ParticleCanvas
        settings={settings}
        gesture={gestures.state}
        faceLandmarks={tracker.result?.face?.landmarks ?? null}
        onStage={onStage}
      />
      <ControlPanel
        settings={settings}
        onChange={setSettings}
        counts={stage?.counts ?? GPU_COUNTS}
        mode={stage?.mode ?? null}
        tracking={tracker.status}
        gesture={gestures.state}
        onStartTracking={tracker.start}
        onStopTracking={tracker.stop}
      />
      <DebugOverlay
        visible={debug}
        videoRef={tracker.videoRef}
        status={tracker.status}
        result={tracker.result}
        hands={hands}
        gestures={gestures}
        renderFps={() => stage?.renderFps ?? 0}
      />
    </main>
  )
}
