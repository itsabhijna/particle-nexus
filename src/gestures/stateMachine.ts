import { palmDistance } from './detectors/common'
import { GESTURES, type Gesture, type GestureState, type Power, type Scores } from './types'
import type { GestureWindow } from './window'

export interface StateMachineOptions {
  /** Score a gesture must reach to become the candidate. */
  activate: number
  /** Score the active gesture must fall below before it can be released. */
  release: number
  /** Consecutive frames a candidate must stay on top before it activates. */
  activateFrames: number
  /** Consecutive frames below `release` before the active gesture drops. */
  releaseFrames: number
}

export const DEFAULT_OPTIONS: StateMachineOptions = { activate: 0.5, release: 0.3, activateFrames: 6, releaseFrames: 10 }

export interface MachineState {
  power: Power
  candidate: Gesture | null
  candidateFrames: number
  releaseFrames: number
}

export const INITIAL_MACHINE_STATE: MachineState = { power: 'neutral', candidate: null, candidateFrames: 0, releaseFrames: 0 }

/** One frame of hysteresis. Pure, so fixtures and React's derived state can both drive it. */
export function stepStateMachine(
  prev: MachineState,
  scores: Scores,
  options: StateMachineOptions = DEFAULT_OPTIONS,
): MachineState {
  const [top, topScore] = topGesture(scores)
  const { power } = prev
  let { candidate, candidateFrames } = prev

  // A challenger has to stay on top for activateFrames in a row; the active power never challenges itself.
  if (top !== power && topScore >= options.activate) {
    candidateFrames = candidate === top ? candidateFrames + 1 : 1
    candidate = top
  } else {
    candidate = null
    candidateFrames = 0
  }

  // The active power only lets go after releaseFrames in a row below the release threshold.
  const releaseFrames = power !== 'neutral' && scores[power] < options.release ? prev.releaseFrames + 1 : 0

  if (candidate && candidateFrames >= options.activateFrames) {
    return { power: candidate, candidate: null, candidateFrames: 0, releaseFrames: 0 }
  }
  if (power !== 'neutral' && releaseFrames >= options.releaseFrames) {
    return { power: 'neutral', candidate, candidateFrames, releaseFrames: 0 }
  }
  return { power, candidate, candidateFrames, releaseFrames }
}

function topGesture(scores: Scores): [Gesture, number] {
  let best: Gesture = GESTURES[0]
  for (const gesture of GESTURES) if (scores[gesture] > scores[best]) best = gesture
  return [best, scores[best]]
}

/** Packs the latest frame and the machine's decision into the downstream contract. */
export function toGestureState(window: GestureWindow, machine: MachineState, scores: Scores): GestureState {
  const latest = window.latest
  const left = latest?.left
  const right = latest?.right
  return {
    power: machine.power,
    leftHand: left,
    rightHand: right,
    distance: left && right ? palmDistance(left, right) : 0,
    intensity: machine.power === 'neutral' ? 0 : scores[machine.power],
    timestamp: latest?.timestamp ?? 0,
  }
}
