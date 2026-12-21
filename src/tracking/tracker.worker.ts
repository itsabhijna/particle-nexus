/// <reference lib="webworker" />
import { FaceLandmarker, FilesetResolver, HandLandmarker, type HandLandmarkerResult } from '@mediapipe/tasks-vision'
import type { FromWorker, InitMessage, ToWorker } from './protocol'
import type { Delegate, RawHand, TrackerResult } from './types'

declare const self: DedicatedWorkerGlobalScope

// MediaPipe Tasks ships usage telemetry: it batches events per task and posts them to Google with an API key.
// This app never contacts third parties at runtime, so that request is refused here. MediaPipe treats the
// rejection like a network error and switches its logger off.
const TELEMETRY_HOST = 'odml.pa.googleapis.com'
const nativeFetch = self.fetch.bind(self)
self.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  if (new URL(url, self.location.href).host === TELEMETRY_HOST) {
    return Promise.reject(new TypeError(`refused request to ${TELEMETRY_HOST}`))
  }
  return nativeFetch(input, init)
}

// The package declares this type but does not export it.
type WasmFileset = Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>

let fileset: WasmFileset | null = null
let landmarkersCreated = 0
let hands: HandLandmarker | null = null
let face: FaceLandmarker | null = null
let faceWanted = false
let facePending: Promise<void> | null = null
let faceModel = ''
let delegate: Delegate = 'CPU'
// MediaPipe rejects timestamps that do not strictly increase. Reduced-precision clocks can repeat a
// value, so the last accepted timestamp lives here, next to the landmarker whose lifetime it shares.
let lastTimestamp = -Infinity

const post = (message: FromWorker): void => self.postMessage(message)

const describe = (error: unknown): string => (error instanceof Error ? error.message : String(error))

function webgl2Available(): boolean {
  try {
    return typeof OffscreenCanvas !== 'undefined' && new OffscreenCanvas(1, 1).getContext('webgl2') !== null
  } catch {
    return false
  }
}

/**
 * MediaPipe loads its wasm loader script once per task it creates, consumes the `ModuleFactory` global it
 * sets, and then clears that global. In a module worker the loader is pulled in with `import()`, which never
 * re-executes a cached module, so every task after the first fails with "ModuleFactory not set". A unique
 * query string per creation makes each load a distinct module. The wasm binary itself stays cached.
 */
function freshFileset(): WasmFileset {
  if (!fileset) throw new Error('wasm runtime not loaded')
  landmarkersCreated += 1
  return { ...fileset, wasmLoaderPath: `${fileset.wasmLoaderPath}?instance=${landmarkersCreated}` }
}

function createHands(modelAssetPath: string, wanted: Delegate): Promise<HandLandmarker> {
  return HandLandmarker.createFromOptions(freshFileset(), {
    baseOptions: { modelAssetPath, delegate: wanted },
    runningMode: 'VIDEO',
    numHands: 2,
  })
}

async function init(message: InitMessage): Promise<void> {
  // `true` selects the ES-module wasm loader: this is a module worker, where importScripts() is unavailable.
  fileset = await FilesetResolver.forVisionTasks(message.wasmBase, true)
  faceModel = message.faceModel

  let fallbackReason: string | undefined
  if (!webgl2Available()) {
    fallbackReason = 'WebGL2 is not available in this worker'
  } else {
    try {
      hands = await createHands(message.handModel, 'GPU')
      delegate = 'GPU'
    } catch (error) {
      fallbackReason = `GPU delegate failed to initialise: ${describe(error)}`
    }
  }
  if (!hands) {
    hands = await createHands(message.handModel, 'CPU')
    delegate = 'CPU'
  }
  post({ type: 'ready', delegate, fallbackReason })
}

function toRawHands(result: HandLandmarkerResult): RawHand[] {
  return result.landmarks.map((landmarks, i) => {
    const top = result.handedness[i]?.[0]
    return {
      label: top?.categoryName === 'Right' ? 'Right' : 'Left',
      score: top?.score ?? 0,
      landmarks: landmarks.map(({ x, y, z }) => ({ x, y, z })),
      worldLandmarks: (result.worldLandmarks[i] ?? []).map(({ x, y, z }) => ({ x, y, z })),
    }
  })
}

function detect(frame: VideoFrame | ImageBitmap, timestamp: number, width: number, height: number): void {
  try {
    if (!hands) {
      // The main thread waits for a reply per frame; tell it this one was dropped so it can send the next.
      post({ type: 'error', message: 'frame received before the landmarker was ready', fatal: false })
      return
    }
    const ts = timestamp <= lastTimestamp ? lastTimestamp + 1 : timestamp
    lastTimestamp = ts
    const started = performance.now()
    const handResult = hands.detectForVideo(frame, ts)
    const faceResult = face?.detectForVideo(frame, ts)
    const result: TrackerResult = {
      timestamp,
      width,
      height,
      hands: toRawHands(handResult),
      inferenceMs: performance.now() - started,
    }
    const faceLandmarks = faceResult?.faceLandmarks[0]
    if (faceLandmarks) result.face = { landmarks: faceLandmarks.map(({ x, y, z }) => ({ x, y, z })) }
    post({ type: 'result', result })
  } catch (error) {
    post({ type: 'error', message: describe(error), fatal: false })
  } finally {
    frame.close()
  }
}

function setFace(enabled: boolean): void {
  faceWanted = enabled
  facePending ??= reconcileFace()
    .catch((error: unknown) => {
      // Give up rather than retry: the main thread learns the face is off and why, once.
      faceWanted = false
      post({ type: 'error', message: `face landmarker unavailable: ${describe(error)}`, fatal: false })
      post({ type: 'face', enabled: face !== null })
    })
    .finally(() => {
      facePending = null
      // A request that landed between the loop ending and this cleanup would otherwise be lost.
      if ((face !== null) !== faceWanted) setFace(faceWanted)
    })
}

async function reconcileFace(): Promise<void> {
  // The wish can flip while a landmarker is still being created, so loop until state matches it.
  for (;;) {
    const current = face
    if ((current !== null) === faceWanted) break
    if (current) {
      current.close()
      face = null
    } else {
      face = await createFace()
    }
  }
  post({ type: 'face', enabled: face !== null })
}

async function createFace(): Promise<FaceLandmarker> {
  const create = (wanted: Delegate) =>
    FaceLandmarker.createFromOptions(freshFileset(), {
      baseOptions: { modelAssetPath: faceModel, delegate: wanted },
      runningMode: 'VIDEO',
      numFaces: 1,
    })
  try {
    return await create(delegate)
  } catch (error) {
    // Same fallback the hand landmarker gets; a face that only works on CPU is better than no face.
    if (delegate === 'CPU') throw error
    post({ type: 'error', message: `face landmarker on GPU failed, retrying on CPU: ${describe(error)}`, fatal: false })
    return create('CPU')
  }
}

self.onmessage = (event: MessageEvent<ToWorker>): void => {
  const message = event.data
  switch (message.type) {
    case 'init':
      init(message).catch((error: unknown) => post({ type: 'error', message: describe(error), fatal: true }))
      break
    case 'frame':
      detect(message.frame, message.timestamp, message.width, message.height)
      break
    case 'face':
      setFace(message.enabled)
      break
    case 'close':
      hands?.close()
      face?.close()
      hands = null
      face = null
      self.close()
      break
  }
}
