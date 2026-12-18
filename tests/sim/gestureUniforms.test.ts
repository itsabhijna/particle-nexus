import { describe, expect, it } from 'vitest'
import type { GestureState } from '../../src/gestures/types'
import { PUSH_END, PUSH_SPEED, PUSH_START } from '../../src/sim/forces'
import { INITIAL_INPUTS, stageFromScreen, stepSimInputs, type SimInputs } from '../../src/sim/gestureUniforms'
import { makeHand } from '../gestures/hands'

const viewport = { width: 10, height: 8 }
const neutral: GestureState = { power: 'neutral', distance: 0, intensity: 0, timestamp: 0 }
const active = (power: GestureState['power'], extra: Partial<GestureState> = {}): GestureState => ({
  power,
  intensity: 1,
  distance: 0,
  timestamp: 0,
  ...extra,
})

function run(frames: GestureState[], dt = 1 / 60, start: SimInputs = INITIAL_INPUTS): SimInputs {
  return frames.reduce((inputs, state) => stepSimInputs(inputs, state, viewport, dt), start)
}

describe('stageFromScreen', () => {
  it('puts the screen centre at the origin and grows right and up', () => {
    expect(stageFromScreen(0.5, 0.5, viewport)).toEqual({ x: 0, y: 0, z: 0 })
    expect(stageFromScreen(1, 0, viewport)).toEqual({ x: 5, y: 4, z: 0 })
  })
})

describe('stepSimInputs', () => {
  it('eases the active gate toward the intensity and the others toward zero', () => {
    const one = stepSimInputs(INITIAL_INPUTS, active('attract'), viewport, 1 / 60)
    expect(one.gates.attract).toBeGreaterThan(0)
    expect(one.gates.attract).toBeLessThan(1)
    const settled = run(Array(120).fill(active('attract')))
    expect(settled.gates.attract).toBeCloseTo(1, 2)
    const released = run(Array(120).fill(neutral), 1 / 60, settled)
    expect(released.gates.attract).toBeCloseTo(0, 2)
    expect(released.gates.qiBall).toBe(0)
  })

  it('places hands on the stage and the midpoint between them', () => {
    const state = active('qiBall', { leftHand: makeHand('left', { x: 0.25, y: 0.5 }), rightHand: makeHand('right', { x: 0.75, y: 0.5 }) })
    const inputs = stepSimInputs(INITIAL_INPUTS, state, viewport, 1 / 60)
    expect(inputs.midpoint).toEqual({ x: 0, y: 0, z: 0 })
    expect(inputs.attractHand.x).not.toBe(inputs.spiralHand.x === 0 ? 1 : inputs.spiralHand.x + 100)
  })

  it('gives the spiral to the faster hand and attract to the more open one', () => {
    const state = active('spiral', {
      leftHand: makeHand('left', { x: 0.2, isOpen: 0.3, velocity: { x: 1, y: 0, z: 0 } }),
      rightHand: makeHand('right', { x: 0.8, isOpen: 0.9, velocity: { x: 0, y: 0, z: 0 } }),
    })
    const inputs = stepSimInputs(INITIAL_INPUTS, state, viewport, 1 / 60)
    expect(inputs.spiralHand.x).toBeLessThan(0)
    expect(inputs.attractHand.x).toBeGreaterThan(0)
  })

  it('launches a push wave on activation and advances it until it is spent', () => {
    const first = stepSimInputs(INITIAL_INPUTS, active('push'), viewport, 1 / 60)
    expect(first.pushFront).toBeCloseTo(PUSH_START + PUSH_SPEED / 60, 6)
    const second = stepSimInputs(first, active('push'), viewport, 1 / 60)
    expect(second.pushFront).toBeCloseTo(PUSH_START + (2 * PUSH_SPEED) / 60, 6)
    const framesToSpend = Math.ceil(((PUSH_END - PUSH_START) / PUSH_SPEED) * 60) + 1
    const spent = run(Array(framesToSpend).fill(active('push')))
    expect(spent.pushFront).toBeNull()
    // Keeping the gesture held does not relaunch; a new activation does.
    const held = run(Array(10).fill(active('push')), 1 / 60, spent)
    expect(held.pushFront).toBeNull()
    const relaunched = stepSimInputs(stepSimInputs(held, neutral, viewport, 1 / 60), active('push'), viewport, 1 / 60)
    expect(relaunched.pushFront).not.toBeNull()
  })

  it('derives the clouds drift from the mean hand velocity', () => {
    const state = active('clouds', {
      leftHand: makeHand('left', { velocity: { x: 0.5, y: 0, z: 0 } }),
      rightHand: makeHand('right', { velocity: { x: 0.7, y: 0, z: 0 } }),
    })
    const inputs = stepSimInputs(INITIAL_INPUTS, state, viewport, 1 / 60)
    expect(inputs.drift.x).toBeGreaterThan(0)
    expect(inputs.drift.y).toBe(0)
    expect(inputs.drift.z).toBe(0)
  })
})
