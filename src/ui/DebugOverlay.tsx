import { useEffect, useRef, useState, type RefObject } from 'react'
import { correctHandedness, mirrorX } from '../features/handInfo'
import type { HandInfo, Handedness } from '../features/types'
import { DEFAULT_OPTIONS } from '../gestures/stateMachine'
import { GESTURES } from '../gestures/types'
import type { TrackerResult } from '../tracking/types'
import type { TrackerStatus } from '../tracking/useTracker'
import { describeTracking } from './status'
import type { GestureStep } from './useGestures'
import type { HandPair } from './useHands'

// MediaPipe hand skeleton as pairs of landmark indices.
const CONNECTIONS: ReadonlyArray<readonly [number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
]
const HAND_COLORS: Record<Handedness, string> = { right: '#7cc7ff', left: '#ffb27c' }
const STATS_REFRESH_MS = 250

interface Props {
  visible: boolean
  videoRef: RefObject<HTMLVideoElement | null>
  status: TrackerStatus
  result: TrackerResult | null
  hands: HandPair
  gestures: GestureStep
  renderFps: () => number
}

export function DebugOverlay({ visible, videoRef, status, result, hands, gestures, renderFps }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [, setTick] = useState(0)

  // Render FPS moves even when no tracker result arrives, so the readout refreshes on a timer while visible.
  useEffect(() => {
    if (!visible) return
    const id = window.setInterval(() => setTick((t) => t + 1), STATS_REFRESH_MS)
    return () => window.clearInterval(id)
  }, [visible])

  useEffect(() => {
    if (visible) draw(canvasRef.current, result, hands)
  }, [visible, result, hands])

  const face = !status.face ? 'off' : result?.face ? 'on · face found' : 'on · no face'

  return (
    <aside className="debug" hidden={!visible} aria-label="Tracking debug overlay">
      <header className="debug-head">
        <span className={`led led-${status.state}`} aria-hidden="true" />
        Tracker <span className="section-value">{describeTracking(status)}</span>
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
      {/* The video is CSS-mirrored so the user sees a mirror. The canvas is not: it plots mirrorX(landmark.x),
          the same function HandInfo.x goes through, so wrong mirroring in the data shows as dots off the hand. */}
      <div className="debug-preview" style={{ aspectRatio: result ? `${result.width} / ${result.height}` : '4 / 3' }}>
        <video ref={videoRef} muted playsInline autoPlay />
        <canvas ref={canvasRef} />
      </div>
      <p className="debug-keys">
        <span>
          <kbd>D</kbd> overlay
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

function draw(canvas: HTMLCanvasElement | null, result: TrackerResult | null, hands: HandPair): void {
  if (!canvas) return
  const width = result?.width ?? 640
  const height = result?.height ?? 480
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, width, height)
  if (!result) return

  const px = (x: number): number => mirrorX(x) * width
  const py = (y: number): number => y * height

  if (result.face) {
    ctx.fillStyle = 'rgba(230, 233, 242, 0.55)'
    for (const p of result.face.landmarks) ctx.fillRect(px(p.x) - 1, py(p.y) - 1, 2, 2)
  }

  ctx.lineWidth = Math.max(1, width / 320)
  ctx.font = `${Math.round(width / 36)}px system-ui, sans-serif`
  for (const hand of result.hands) {
    const side = correctHandedness(hand.label)
    const color = HAND_COLORS[side]
    ctx.strokeStyle = color
    ctx.beginPath()
    for (const [a, b] of CONNECTIONS) {
      const p = hand.landmarks[a]
      const q = hand.landmarks[b]
      if (!p || !q) continue
      ctx.moveTo(px(p.x), py(p.y))
      ctx.lineTo(px(q.x), py(q.y))
    }
    ctx.stroke()
    ctx.fillStyle = color
    for (const p of hand.landmarks) {
      ctx.beginPath()
      ctx.arc(px(p.x), py(p.y), width / 200, 0, Math.PI * 2)
      ctx.fill()
    }
    const wrist = hand.landmarks[0]
    const info = hands[side]
    if (wrist) {
      ctx.fillStyle = '#ffffff'
      ctx.fillText(`${side} ${(info?.confidence ?? hand.score).toFixed(2)}`, px(wrist.x) + width / 60, py(wrist.y) + height / 20)
    }
  }
}
