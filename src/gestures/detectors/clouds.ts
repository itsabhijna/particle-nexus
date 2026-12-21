import type { HandInfo } from '../../features/types'
import type { Detector } from '../types'
import { mean, MIN_PAIR_FRAMES, ramp } from './common'

/** Both hands sweeping sideways in the same direction, like parting clouds. */
export const clouds: Detector = (window) => {
  const pairs = window.pairs()
  if (pairs.length < MIN_PAIR_FRAMES) return { score: 0 }
  const perFrame = pairs.map(({ left, right }) => {
    const sameWay = left.velocity.x * right.velocity.x > 0
    if (!sameWay) return 0
    const magnitude = ramp(Math.min(Math.abs(left.velocity.x), Math.abs(right.velocity.x)), 0.1, 0.5)
    return magnitude * Math.min(sideways(left), sideways(right))
  })
  const sustain = ramp(perFrame.filter((s) => s > 0.3).length / pairs.length, 0.4, 0.8)
  return { score: mean(perFrame) * sustain }
}

/** Share of a hand's motion that is horizontal. */
function sideways(hand: HandInfo): number {
  const { x, y, z } = hand.velocity
  const total = Math.abs(x) + Math.abs(y) + Math.abs(z)
  return total > 0 ? Math.abs(x) / total : 0
}
