import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { openCamera, startFrameSource, type FrameSource, type FrameSourceKind } from './camera'
import type { FromWorker, ToWorker } from './protocol'
import type { Delegate, TrackerResult } from './types'

export type TrackerState = 'off' | 'starting' | 'running' | 'error'

export interface TrackerStatus {
  state: TrackerState
  /** The delegate MediaPipe actually runs on, once ready. */
  delegate: Delegate | null
  /** Why the GPU delegate is not in use, when it is not. */
  fallbackReason?: string
  frameSource: FrameSourceKind | null
  /** Whether a FaceLandmarker currently exists in the worker. */
  face: boolean
  /** Results per second arriving from the worker. */
  fps: number
  error?: string
}

export interface Tracker {
  status: TrackerStatus
  result: TrackerResult | null
  /** Attach to a <video> that stays mounted: it shows the preview and feeds the ImageBitmap fallback. */
  videoRef: RefObject<HTMLVideoElement | null>
  start: () => void
  stop: () => void
  setFaceEnabled: (enabled: boolean) => void
}

const OFF: TrackerStatus = { state: 'off', delegate: null, frameSource: null, face: false, fps: 0 }
const FPS_SMOOTHING = 0.1
const FPS_PUBLISH_MS = 250

const describe = (error: unknown): string =>
  error instanceof Error ? (error.name && error.name !== 'Error' ? `${error.name}: ${error.message}` : error.message) : String(error)

/**
 * Opens the camera, streams frames to the tracker worker and exposes the latest raw result.
 * At most one frame is in flight: while the worker is busy, new frames are dropped at the source,
 * so tracking can fall behind but never queues up or stalls the render loop.
 */
export function useTracker(): Tracker {
  const [status, setStatus] = useState<TrackerStatus>(OFF)
  const [result, setResult] = useState<TrackerResult | null>(null)
  const video = useRef<HTMLVideoElement>(null)
  const worker = useRef<Worker | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const source = useRef<FrameSource | null>(null)
  const ready = useRef(false)
  const busy = useRef(false)
  const fps = useRef({ value: 0, lastTimestamp: 0, lastPublished: 0 })

  const stop = useCallback(() => {
    source.current?.stop()
    source.current = null
    stream.current?.getTracks().forEach((track) => track.stop())
    stream.current = null
    worker.current?.postMessage({ type: 'close' } satisfies ToWorker)
    worker.current = null
    ready.current = false
    busy.current = false
    fps.current = { value: 0, lastTimestamp: 0, lastPublished: 0 }
    if (video.current) video.current.srcObject = null
    setResult(null)
    setStatus(OFF)
  }, [])

  const fail = useCallback(
    (error: string) => {
      stop()
      setStatus({ ...OFF, state: 'error', error })
    },
    [stop],
  )

  const handleMessage = useCallback(
    (message: FromWorker) => {
      switch (message.type) {
        case 'ready':
          ready.current = true
          setStatus((s) => ({ ...s, state: 'running', delegate: message.delegate, fallbackReason: message.fallbackReason }))
          break
        case 'result': {
          busy.current = false
          const meter = fps.current
          const t = message.result.timestamp
          if (meter.lastTimestamp > 0 && t > meter.lastTimestamp) {
            const instant = 1000 / (t - meter.lastTimestamp)
            // Seed the average with the first interval so the readout does not crawl up from zero.
            meter.value = meter.value === 0 ? instant : meter.value + (instant - meter.value) * FPS_SMOOTHING
          }
          meter.lastTimestamp = t
          setResult(message.result)
          if (t - meter.lastPublished > FPS_PUBLISH_MS) {
            meter.lastPublished = t
            setStatus((s) => ({ ...s, fps: meter.value }))
          }
          break
        }
        case 'face':
          setStatus((s) => ({ ...s, face: message.enabled }))
          break
        case 'error':
          busy.current = false
          if (message.fatal) fail(message.message)
          else console.warn('[tracker]', message.message)
          break
      }
    },
    [fail],
  )

  const start = useCallback(() => {
    if (worker.current) return
    setStatus({ ...OFF, state: 'starting' })

    const w = new Worker(new URL('./tracker.worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    w.onmessage = (event: MessageEvent<FromWorker>) => handleMessage(event.data)
    w.onerror = (event) => fail(event.message || 'tracker worker crashed')
    const asset = (file: string) => new URL(`${import.meta.env.BASE_URL}mediapipe/${file}`, document.baseURI).href
    w.postMessage({
      type: 'init',
      wasmBase: asset('wasm'),
      handModel: asset('models/hand_landmarker.task'),
      faceModel: asset('models/face_landmarker.task'),
    } satisfies ToWorker)

    openCamera()
      .then(async (s) => {
        if (worker.current !== w) {
          // Stopped while the permission prompt was open.
          s.getTracks().forEach((track) => track.stop())
          return
        }
        stream.current = s
        const element = video.current
        if (!element) throw new Error('camera preview element is missing')
        element.srcObject = s
        await element.play()
        source.current = startFrameSource(
          s,
          element,
          () => ready.current && !busy.current,
          (frame, timestamp, width, height) => {
            busy.current = true
            w.postMessage({ type: 'frame', frame, timestamp, width, height } satisfies ToWorker, [frame])
          },
        )
        setStatus((st) => ({ ...st, frameSource: source.current?.kind ?? null }))
      })
      .catch((error: unknown) => fail(describe(error)))
  }, [fail, handleMessage])

  const setFaceEnabled = useCallback((enabled: boolean) => {
    worker.current?.postMessage({ type: 'face', enabled } satisfies ToWorker)
  }, [])

  useEffect(() => stop, [stop])

  return { status, result, videoRef: video, start, stop, setFaceEnabled }
}
