import { useState } from 'react'
import { detectAll } from '../gestures/detectors'
import { INITIAL_MACHINE_STATE, stepStateMachine, toGestureState, type MachineState } from '../gestures/stateMachine'
import type { GestureState, Scores } from '../gestures/types'
import { GestureWindow } from '../gestures/window'
import type { TrackerResult } from '../tracking/types'
import type { HandPair } from './useHands'

export interface GestureStep {
  result: TrackerResult | null
  window: GestureWindow
  machine: MachineState
  scores: Scores
  state: GestureState
}

const QUIET: Scores = { qiBall: 0, push: 0, clouds: 0, spiral: 0, attract: 0 }

function initial(): GestureStep {
  const window = GestureWindow.empty()
  return { result: null, window, machine: INITIAL_MACHINE_STATE, scores: QUIET, state: toGestureState(window, INITIAL_MACHINE_STATE, QUIET) }
}

/**
 * Steps the gesture layer once per tracker result, derived during render the same way useHands is.
 * Everything it touches is immutable or pure, so StrictMode's double render cannot count a frame twice.
 * Stopping the tracker resets it.
 */
export function useGestures(result: TrackerResult | null, hands: HandPair): GestureStep {
  const [previous, setPrevious] = useState<GestureStep>(initial)
  if (result === previous.result) return previous
  const next = result ? advance(previous, result, hands) : initial()
  setPrevious(next)
  return next
}

function advance(previous: GestureStep, result: TrackerResult, hands: HandPair): GestureStep {
  const window = previous.window.push({ timestamp: result.timestamp, left: hands.left, right: hands.right })
  const scores = detectAll(window)
  const machine = stepStateMachine(previous.machine, scores)
  return { result, window, machine, scores, state: toGestureState(window, machine, scores) }
}
