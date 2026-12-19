import { useEffect, useRef, useState, type RefObject } from 'react'
import { correctHandedness, mirrorX } from '../features/handInfo'
import type { Handedness } from '../features/types'
import type { GestureState, Power } from '../gestures/types'
import type { TrackerResult } from '../tracking/types'
import type { TrackerStatus } from '../tracking/useTracker'
import { POWER_LABELS } from './powers'
import { describeTracking } from './status'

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

interface Props {
  visible: boolean
  /** The video stays mounted whatever `visible` says: the tracker's frame fallback reads from it. */
  videoRef: RefObject<HTMLVideoElement | null>
  status: TrackerStatus
  result: TrackerResult | null
  gesture: GestureState
}

/** A small mirror with the hand skeleton on it and the current gesture over it: proof of being seen. */
export function CameraPreview({ visible, videoRef, status, result, gesture }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [pulse, setPulse] = useState(0)
  const lastPower = useRef<Power>('neutral')

  // A new gesture restarts the chip's pulse; the key change below remounts it so the animation replays.
  useEffect(() => {
    if (gesture.power !== 'neutral' && gesture.power !== lastPower.current) setPulse((n) => n + 1)
    lastPower.current = gesture.power
  }, [gesture.power])

  useEffect(() => {
    if (visible) drawSkeleton(canvasRef.current, result)
  }, [visible, result])

  const live = gesture.power !== 'neutral'
  const caption = live
    ? POWER_LABELS[gesture.power]
    : status.state !== 'running'
      ? describeTracking(status)
      : result?.hands.length
        ? 'hands found'
        : 'show your hands'

  return (
    <figure className="preview chrome" hidden={!visible} aria-label="Camera preview">
      <div className="preview-frame" style={{ aspectRatio: result ? `${result.width} / ${result.height}` : '4 / 3' }}>
        {/* The video is CSS-mirrored so the user sees a mirror. The canvas is not: it plots mirrorX(landmark.x). */}
        <video ref={videoRef} muted playsInline autoPlay />
        <canvas ref={canvasRef} />
        <figcaption key={pulse} className={`preview-chip${live ? ' is-live' : ''}`}>
          <span>{caption}</span>
          <span className="meter" aria-hidden="true">
            <span style={{ width: `${Math.round(gesture.intensity * 100)}%` }} />
          </span>
        </figcaption>
      </div>
    </figure>
  )
}

function drawSkeleton(canvas: HTMLCanvasElement | null, result: TrackerResult | null): void {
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
    ctx.fillStyle = 'rgba(230, 233, 242, 0.45)'
    for (const p of result.face.landmarks) ctx.fillRect(px(p.x) - 1, py(p.y) - 1, 2, 2)
  }

  ctx.lineWidth = Math.max(1.5, width / 240)
  ctx.lineCap = 'round'
  for (const hand of result.hands) {
    const color = HAND_COLORS[correctHandedness(hand.label)]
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
      ctx.arc(px(p.x), py(p.y), width / 160, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}
