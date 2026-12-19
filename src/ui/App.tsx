import { useCallback, useEffect, useRef, useState } from 'react'
import type { GestureState } from '../gestures/types'
import type { Raster } from '../sim/formations'
import { clampCount, GPU_COUNTS, type ParticleStage } from '../sim/stage'
import { suggestedCount } from '../sim/look'
import { DEFAULT_SETTINGS } from '../sim/types'
import { useTracker } from '../tracking/useTracker'
import { CameraPreview } from './CameraPreview'
import { DebugOverlay } from './DebugOverlay'
import { installDevHooks } from './devHooks'
import { Drawer } from './Drawer'
import { FormationStrip } from './FormationStrip'
import { GestureLegend } from './GestureLegend'
import { ParticleCanvas } from './ParticleCanvas'
import { rasterizeImage, rasterizeText } from './raster'
import { recordFixture } from './recordFixture'
import { recordGesture } from './recordGesture'
import { StartScreen } from './StartScreen'
import { Toast } from './Toast'
import { TopBar } from './TopBar'
import { useGestures } from './useGestures'
import { useHands } from './useHands'
import { useIdle } from './useIdle'
import { useKey } from './useKey'

/** Chrome fades after this long without the pointer or keyboard moving. */
const IDLE_MS = 4000
const TOAST_MS = 2600
const DEFAULT_TEXT = 'Nexus'
const TEXT_DEBOUNCE_MS = 220

export function App() {
  // A small screen starts with fewer particles, so each one still reads as a point.
  const [settings, setSettings] = useState(() => ({
    ...DEFAULT_SETTINGS,
    particleCount: suggestedCount(window.innerWidth * window.innerHeight * Math.min(window.devicePixelRatio, 2) ** 2),
  }))
  const [entered, setEntered] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [chromeHidden, setChromeHidden] = useState(false)
  const [previewOn, setPreviewOn] = useState(true)
  const [debug, setDebug] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [stage, setStage] = useState<ParticleStage | null>(null)
  const [customText, setCustomText] = useState(DEFAULT_TEXT)
  const [raster, setRaster] = useState<Raster | null>(null)
  // Development playback (window.particleNexus) stands in for the tracker while it is set.
  const [override, setOverride] = useState<GestureState | null>(null)
  const idle = useIdle(IDLE_MS)
  const tracker = useTracker()
  const hands = useHands(tracker.result)
  const gestures = useGestures(tracker.result, hands)
  const gesture = override ?? gestures.state

  // The stage decides the particle budget: the fallback cannot take the GPU default.
  const onStage = useCallback((next: ParticleStage | null) => {
    setStage(next)
    if (next) {
      setSettings((prev) =>
        prev.particleCount === clampCount(prev.particleCount, next.counts)
          ? prev
          : { ...prev, particleCount: next.counts.default },
      )
      installDevHooks(next, setOverride)
    }
  }, [])

  // The face landmarker runs only while the face formation is on screen.
  const { setFaceEnabled } = tracker
  const trackingRunning = tracker.status.state === 'running'
  useEffect(() => {
    if (trackingRunning) setFaceEnabled(settings.formation === 'face')
  }, [settings.formation, trackingRunning, setFaceEnabled])

  // The custom formation takes whatever picture was made last: typed text, debounced, or a dropped image.
  const textTimer = useRef(0)
  const rasterRun = useRef(0)
  const showRaster = useCallback((make: () => Promise<Raster>) => {
    const run = ++rasterRun.current
    make().then(
      (next) => {
        if (run !== rasterRun.current) return
        setRaster(next)
        setSettings((prev) => (prev.formation === 'custom' ? prev : { ...prev, formation: 'custom' }))
      },
      (error: unknown) => console.warn('[shape] could not make the picture', error),
    )
  }, [])
  const onCustomText = useCallback(
    (text: string) => {
      setCustomText(text)
      window.clearTimeout(textTimer.current)
      textTimer.current = window.setTimeout(() => showRaster(() => rasterizeText(text)), TEXT_DEBOUNCE_MS)
    },
    [showRaster],
  )
  const onCustomImage = useCallback((file: File) => showRaster(() => rasterizeImage(file)), [showRaster])
  useEffect(() => () => window.clearTimeout(textTimer.current), [])
  // Picking the tile before any picture exists shows the default word rather than the empty frame.
  const customPicked = settings.formation === 'custom'
  useEffect(() => {
    if (customPicked && raster === null) showRaster(() => rasterizeText(DEFAULT_TEXT))
  }, [customPicked, raster, showRaster])

  const toastTimer = useRef(0)
  const say = useCallback((message: string) => {
    setToast(message)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), TOAST_MS)
  }, [])
  useEffect(() => () => window.clearTimeout(toastTimer.current), [])

  const toggleChrome = useCallback(() => {
    setChromeHidden((hidden) => {
      if (!hidden) {
        setDrawerOpen(false)
        say('Interface hidden · press H to bring it back')
      }
      return !hidden
    })
  }, [say])

  const enter = useCallback(
    (withCamera: boolean) => {
      setEntered(true)
      if (withCamera) tracker.start()
    },
    [tracker],
  )

  useKey({
    h: toggleChrome,
    c: () => setPreviewOn((on) => !on),
    d: () => setDebug((on) => !on),
    escape: () => setDrawerOpen(false),
    f: () => tracker.setFaceEnabled(!tracker.status.face),
    r: () => recordFixture(tracker.result),
    g: () => recordGesture(gestures.window),
  })

  const trackingActive = tracker.status.state === 'starting' || trackingRunning
  const chromeState = !entered ? ' is-start' : chromeHidden ? ' is-hidden' : idle && !drawerOpen ? ' is-idle' : ''

  return (
    <main
      className={`app${chromeState}`}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) e.preventDefault()
      }}
      onDrop={(e) => {
        const file = e.dataTransfer.files[0]
        if (!file?.type.startsWith('image/')) return
        e.preventDefault()
        onCustomImage(file)
      }}
    >
      <ParticleCanvas
        settings={settings}
        gesture={gesture}
        faceLandmarks={tracker.result?.face?.landmarks ?? null}
        raster={raster}
        onStage={onStage}
      />
      <TopBar
        formation={settings.formation}
        mode={stage?.mode ?? null}
        tracking={tracker.status}
        drawerOpen={drawerOpen}
        onToggleDrawer={() => setDrawerOpen((open) => !open)}
        onStartTracking={tracker.start}
        onStopTracking={tracker.stop}
      />
      <GestureLegend gesture={gesture} trackingRunning={trackingRunning} />
      <FormationStrip formation={settings.formation} onChange={(formation) => setSettings((prev) => ({ ...prev, formation }))} />
      <CameraPreview
        visible={previewOn && trackingActive}
        videoRef={tracker.videoRef}
        status={tracker.status}
        result={tracker.result}
        gesture={gesture}
      />
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        settings={settings}
        onChange={setSettings}
        counts={stage?.counts ?? GPU_COUNTS}
        mode={stage?.mode ?? null}
        tracking={tracker.status}
        previewOn={previewOn}
        onTogglePreview={() => setPreviewOn((on) => !on)}
        onStartTracking={tracker.start}
        onStopTracking={tracker.stop}
        onHideChrome={toggleChrome}
        customText={customText}
        onCustomText={onCustomText}
        onCustomImage={onCustomImage}
      />
      {entered ? null : <StartScreen mode={stage?.mode ?? null} onStartCamera={() => enter(true)} onWatch={() => enter(false)} />}
      <DebugOverlay
        visible={debug}
        status={tracker.status}
        result={tracker.result}
        hands={hands}
        gestures={gestures}
        renderFps={() => stage?.renderFps ?? 0}
      />
      <Toast message={toast} />
    </main>
  )
}
