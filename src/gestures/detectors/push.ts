import type { Detector } from '../types'
import { mean, MIN_PAIR_FRAMES, ramp } from './common'

/** Both palms facing the camera and moving toward it, sustained rather than a single twitch. */
export const push: Detector = (window) => {
  const pairs = window.pairs()
  if (pairs.length < MIN_PAIR_FRAMES) return { score: 0 }
  // velocity.z > 0 is toward the camera in viewer space.
  const approach = pairs.map(({ left, right }) => ramp(Math.min(left.velocity.z, right.velocity.z), 0, 0.5))
  const facing = pairs.map(({ left, right }) => ramp(Math.min(left.normal.z, right.normal.z), 0, 0.5))
  const perFrame = approach.map((a, i) => a * facing[i])
  const sustain = ramp(approach.filter((a) => a > 0.3).length / pairs.length, 0.4, 0.8)
  return { score: mean(perFrame) * sustain }
}
