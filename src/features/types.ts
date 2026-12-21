export interface Vector3 {
  x: number
  y: number
  z: number
}

export type Handedness = 'left' | 'right'

/**
 * One tracked hand. This is the contract between the feature layer and everything downstream; keep it stable.
 *
 * Two coordinate conventions are used on purpose:
 * - Positions (`x`, `y`) are screen coordinates: normalised 0..1, mirrored so x grows to the user's right,
 *   y down. They come from the normalised image landmarks and line up with a mirror-like preview.
 * - Vectors (`normal`, `velocity`) are in viewer space: x to the user's right, y up, z toward the camera.
 *   So a palm facing the camera has `normal.z > 0` and a hand approaching the camera has `velocity.z > 0`.
 *
 * `z` is the estimated distance from the camera in metres and is informational only. MediaPipe's per-landmark
 * z is relative to the wrist and says nothing about distance, so it is not used. Instead the palm length in
 * world landmarks (metres) is compared with the palm length on screen under a nominal field of view. The same
 * ratio converts screen motion into `velocity` in metres per second, which keeps velocity from changing when
 * the user steps back. `isOpen` and `normal` come from world landmarks (metres, hand-centred) for the same reason.
 */
export interface HandInfo {
  x: number
  y: number
  z: number
  /** 0 for a fist, 1 for a flat open hand. */
  isOpen: number
  /** Radians. 0 with the fingers pointing up, positive clockwise as seen on the mirrored screen. */
  roll: number
  /** Unit vector out of the palm, viewer space. */
  normal: Vector3
  /** Metres per second, viewer space. Plain difference from the previous frame, no smoothing. */
  velocity: Vector3
  /** The user's actual hand, corrected for the raw (unmirrored) camera image. */
  handedness: Handedness
  /** MediaPipe's handedness score, 0..1. */
  confidence: number
}
