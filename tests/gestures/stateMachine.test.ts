import { describe, expect, it } from 'vitest'
import {
  DEFAULT_OPTIONS,
  INITIAL_MACHINE_STATE,
  stepStateMachine,
  toGestureState,
  type MachineState,
} from '../../src/gestures/stateMachine'
import type { Gesture, Scores } from '../../src/gestures/types'
import { GestureWindow } from '../../src/gestures/window'
import { makeHand } from './hands'

const quiet: Scores = { qiBall: 0, push: 0, clouds: 0, spiral: 0, attract: 0 }
const only = (gesture: Gesture, score: number): Scores => ({ ...quiet, [gesture]: score })
const repeat = (scores: Scores, times: number): Scores[] => Array.from({ length: times }, () => scores)

function run(sequence: Scores[], start: MachineState = INITIAL_MACHINE_STATE): MachineState {
  return sequence.reduce((machine, scores) => stepStateMachine(machine, scores), start)
}

function trace(sequence: Scores[], start: MachineState): MachineState[] {
  const out: MachineState[] = []
  let machine = start
  for (const scores of sequence) {
    machine = stepStateMachine(machine, scores)
    out.push(machine)
  }
  return out
}

const { activateFrames, releaseFrames } = DEFAULT_OPTIONS
const pushing = only('push', 0.9)

describe('stepStateMachine', () => {
  it('ignores a 3-frame blip', () => {
    expect(run([...repeat(pushing, 3), ...repeat(quiet, 5)]).power).toBe('neutral')
  })

  it('activates on the sixth consecutive frame, not before', () => {
    expect(run(repeat(pushing, activateFrames - 1)).power).toBe('neutral')
    expect(run(repeat(pushing, activateFrames)).power).toBe('push')
  })

  it('releases on the tenth frame below the release threshold, not before', () => {
    const active = run(repeat(pushing, activateFrames))
    expect(run(repeat(quiet, releaseFrames - 1), active).power).toBe('push')
    expect(run(repeat(quiet, releaseFrames), active).power).toBe('neutral')
  })

  it('holds while the score jitters around the activation threshold', () => {
    const active = run(repeat(pushing, activateFrames))
    const jitter = Array.from({ length: 40 }, (_, i) => only('push', i % 2 ? 0.55 : 0.45))
    for (const state of trace(jitter, active)) expect(state.power).toBe('push')
  })

  it('an interrupted candidate streak starts over', () => {
    const broken = [...repeat(pushing, activateFrames - 1), quiet, ...repeat(pushing, activateFrames - 1)]
    expect(run(broken).power).toBe('neutral')
  })

  it('hands over directly to a challenger that leads for six frames', () => {
    const active = run(repeat(pushing, activateFrames))
    const contested: Scores = { ...quiet, push: 0.6, clouds: 0.9 }
    expect(run(repeat(contested, activateFrames - 1), active).power).toBe('push')
    expect(run(repeat(contested, activateFrames), active).power).toBe('clouds')
  })

  it('reports the candidate and release counters', () => {
    const counting = run(repeat(pushing, 3))
    expect(counting.candidate).toBe('push')
    expect(counting.candidateFrames).toBe(3)
    const fading = run(repeat(quiet, 4), run(repeat(pushing, activateFrames)))
    expect(fading.releaseFrames).toBe(4)
  })
})

describe('toGestureState', () => {
  const left = makeHand('left', { x: 0.4 })
  const right = makeHand('right', { x: 0.7 })

  it('carries the latest hands, their distance and the active score', () => {
    const window = GestureWindow.of([{ timestamp: 1234, left, right }])
    const state = toGestureState(window, { ...INITIAL_MACHINE_STATE, power: 'qiBall' }, only('qiBall', 0.8))
    expect(state).toMatchObject({ power: 'qiBall', leftHand: left, rightHand: right, intensity: 0.8, timestamp: 1234 })
    expect(state.distance).toBeCloseTo(0.3, 9)
  })

  it('is neutral with zero intensity and distance when a hand is missing', () => {
    const window = GestureWindow.of([{ timestamp: 5, right }])
    const state = toGestureState(window, INITIAL_MACHINE_STATE, only('attract', 0.9))
    expect(state.power).toBe('neutral')
    expect(state.intensity).toBe(0)
    expect(state.distance).toBe(0)
    expect(state.leftHand).toBeUndefined()
  })
})
