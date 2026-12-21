import { useState } from 'react'
import { correctHandedness, landmarksToHandInfo } from '../features/handInfo'
import type { HandInfo } from '../features/types'
import type { TrackerResult } from '../tracking/types'

export interface HandPair {
  left?: HandInfo
  right?: HandInfo
}

interface Step {
  result: TrackerResult | null
  hands: HandPair
}

/**
 * Steps the feature layer once per tracker result. The previous step is kept in state and the new one is
 * derived during render when the result changes (React's pattern for state that depends on the previous
 * render), so there are no refs read during render and no extra commit.
 */
export function useHands(result: TrackerResult | null): HandPair {
  const [previous, setPrevious] = useState<Step>({ result: null, hands: {} })
  if (result === previous.result) return previous.hands
  const hands = result ? derive(result, previous) : {}
  setPrevious({ result, hands })
  return hands
}

function derive(result: TrackerResult, previous: Step): HandPair {
  const dt = previous.result ? (result.timestamp - previous.result.timestamp) / 1000 : 0
  const aspect = result.width / result.height
  const pair: HandPair = {}
  for (const hand of result.hands) {
    const side = correctHandedness(hand.label)
    // MediaPipe can label two detections as the same hand; keep the one it is more confident about.
    const existing = pair[side]
    if (existing && existing.confidence >= hand.score) continue
    pair[side] = landmarksToHandInfo(hand, aspect, previous.hands[side], dt)
  }
  return pair
}
