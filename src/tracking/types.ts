/**
 * Output of the tracker stage: MediaPipe landmarks exactly as detected in the raw, unmirrored
 * camera frame. Nothing here is corrected for the mirror; that is the feature layer's job.
 */

export interface Landmark {
  x: number
  y: number
  z: number
}

/**
 * MediaPipe's handedness label. MediaPipe assumes a mirrored (selfie) image and our frames are raw,
 * so this names the wrong hand: 'Left' is the user's right hand. The feature layer swaps it.
 */
export type RawHandLabel = 'Left' | 'Right'

export interface RawHand {
  label: RawHandLabel
  /** Handedness confidence, 0..1. */
  score: number
  /** 21 points in normalised image units: x and y in 0..1 with y down, z relative to the wrist. */
  landmarks: Landmark[]
  /** 21 points in metres, origin at the hand's geometric centre: shape and orientation only, no position. */
  worldLandmarks: Landmark[]
}

export interface RawFace {
  /** 478 points in normalised image units. */
  landmarks: Landmark[]
}

export interface TrackerResult {
  /** Main-thread performance.now() when the frame was captured, milliseconds. */
  timestamp: number
  /** Camera frame size in pixels; needed to correct normalised distances for the aspect ratio. */
  width: number
  height: number
  hands: RawHand[]
  face?: RawFace
  inferenceMs: number
}

export type Delegate = 'GPU' | 'CPU'

/**
 * One TrackerResult on disk. The debug overlay's R key writes this shape and the tests read it,
 * so a recording can replace a synthetic fixture without any code change.
 */
export interface HandFixture {
  synthetic: boolean
  note?: string
  recordedAt?: string
  timestamp: number
  width: number
  height: number
  hands: RawHand[]
}
