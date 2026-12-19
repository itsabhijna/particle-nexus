import { useEffect, useState } from 'react'
import type { HandInfo } from '../features/types'
import { DEFAULT_OPTIONS } from '../gestures/stateMachine'
import { GESTURES } from '../gestures/types'
import type { TrackerResult } from '../tracking/types'
import type { TrackerStatus } from '../tracking/useTracker'
import { describeTracking } from './status'
import type { GestureStep } from './useGestures'
import type { HandPair } from './useHands'

const STATS_REFRESH_MS = 250

interface Props {
  visible: boolean
  status: TrackerStatus
  result: TrackerResult | null
  hands: HandPair
  gestures: GestureStep
  renderFps: () => number
}

/** Numbers for whoever is tuning the pipeline. The picture itself is the camera preview's job. */
export function DebugOverlay({ visible, status, result, hands, gestures, renderFps }: Props) {
  const [, setTick] = useState(0)

  // Render FPS moves even when no tracker result arrives, so the readout refreshes on a timer while visible.
  useEffect(() => {
    if (!visible) return
    const id = window.setInterval(() => setTick((t) => t + 1), STATS_REFRESH_MS)
    return () => window.clearInterval(id)
  }, [visible])

  const face = !status.face ? 'off' : result?.face ? 'on · face found' : 'on · no face'

  return (
    <aside className="debug" hidden={!visible} aria-label="Tracking details">
      <header className="debug-head">
        <span className={`led led-${status.state}`} aria-hidden="true" />
        Tracker <span className="section-value">{describeTracking(status)}</span>
        <span className="phase-tag">phase 3</span>
      </header>
      <dl className="debug-stats">
        <dt>delegate</dt>
        <dd data-stat="delegate">
          {status.delegate ?? '–'}
          {status.fallbackReason ? <span className="debug-warn"> · fallback: {status.fallbackReason}</span> : null}
        </dd>
        <dt>frames</dt>
        <dd data-stat="frames">
          {status.frameSource ?? '–'}
          {result ? ` · ${result.width}×${result.height} · ${result.inferenceMs.toFixed(0)} ms` : ''}
        </dd>
        <dt>tracker</dt>
        <dd data-stat="tracker">{status.fps.toFixed(1)} fps</dd>
        <dt>render</dt>
        <dd data-stat="render">{renderFps().toFixed(1)} fps</dd>
        <dt>face</dt>
        <dd data-stat="face">{face}</dd>
        <dt className="hand-right">right</dt>
        <dd data-stat="right">{describeHand(hands.right)}</dd>
        <dt className="hand-left">left</dt>
        <dd data-stat="left">{describeHand(hands.left)}</dd>
        <dt>power</dt>
        <dd data-stat="power">
          {gestures.state.power} · {gestures.state.intensity.toFixed(2)} · distance {gestures.state.distance.toFixed(2)}
        </dd>
        <dt>scores</dt>
        <dd data-stat="scores">{GESTURES.map((g) => `${g} ${gestures.scores[g].toFixed(2)}`).join(' · ')}</dd>
        <dt>machine</dt>
        <dd data-stat="machine">
          candidate {gestures.machine.candidate ?? '–'} {gestures.machine.candidateFrames}/{DEFAULT_OPTIONS.activateFrames} · release{' '}
          {gestures.machine.releaseFrames}/{DEFAULT_OPTIONS.releaseFrames} · window {gestures.window.length}
        </dd>
      </dl>
      <span className="sr-only" data-stat="tracking">{describeTracking(status)}</span>
      <p className="debug-keys">
        <span>
          <kbd>D</kbd> details
        </span>
        <span>
          <kbd>F</kbd> face landmarker
        </span>
        <span>
          <kbd>R</kbd> copy hand fixture
        </span>
        <span>
          <kbd>G</kbd> copy gesture window
        </span>
      </p>
    </aside>
  )
}

function describeHand(hand: HandInfo | undefined): string {
  if (!hand) return '–'
  const palm = hand.normal.z >= 0 ? 'toward' : 'away'
  const rollDegrees = ((hand.roll * 180) / Math.PI).toFixed(0)
  const speed = Math.hypot(hand.velocity.x, hand.velocity.y, hand.velocity.z).toFixed(2)
  return `${hand.confidence.toFixed(2)} · open ${hand.isOpen.toFixed(2)} · roll ${rollDegrees}° · ${hand.z.toFixed(2)} m · palm ${palm} (${hand.normal.z.toFixed(2)}) · ${speed} m/s`
}
