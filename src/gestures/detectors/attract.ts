import type { Handedness } from '../../features/types'
import type { Detector } from '../types'
import type { GestureWindow } from '../window'
import { mean, MIN_HAND_FRAMES, MIN_PAIR_FRAMES, palmDistance, ramp, stillness } from './common'

/** One open hand held still. A second hand close by belongs to the two-hand gestures instead. */
export const attract: Detector = (window) => ({
  score: Math.max(scoreHand(window, 'left'), scoreHand(window, 'right')),
})

function scoreHand(window: GestureWindow, side: Handedness): number {
  const samples = window.hand(side)
  if (samples.length < MIN_HAND_FRAMES) return 0
  const open = ramp(mean(samples.map((h) => h.isOpen)), 0.5, 0.8)
  const still = mean(samples.map(stillness))
  const pairs = window.pairs()
  const alone =
    pairs.length < MIN_PAIR_FRAMES ? 1 : ramp(mean(pairs.map(({ left, right }) => palmDistance(left, right))), 0.15, 0.3)
  return open * still * alone
}
