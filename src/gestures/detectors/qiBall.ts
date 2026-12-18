import type { Detector } from '../types'
import { clamp01, dot, mean, MIN_PAIR_FRAMES, palmDistance, ramp, stillness } from './common'

/** Two hands held close and still with the palms facing each other, as if holding a ball. */
export const qiBall: Detector = (window) => {
  const pairs = window.pairs()
  if (pairs.length < MIN_PAIR_FRAMES) return { score: 0 }
  const perFrame = pairs.map(({ left, right }) => {
    const closeness = 1 - ramp(palmDistance(left, right), 0.1, 0.35)
    const opposed = clamp01(-dot(left.normal, right.normal))
    const still = Math.min(stillness(left), stillness(right))
    return closeness * opposed * still
  })
  return { score: mean(perFrame) * (pairs.length / window.capacity) }
}
