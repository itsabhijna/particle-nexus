import { describe, expect, it } from 'vitest'
import { accelerationAt, PUSH_START } from '../../src/sim/forces'
import { INITIAL_INPUTS, type SimInputs } from '../../src/sim/gestureUniforms'

const out = { x: 0, y: 0, z: 0 }
const withGate = (gate: keyof SimInputs['gates'], extra: Partial<SimInputs> = {}): SimInputs => ({
  ...INITIAL_INPUTS,
  gates: { ...INITIAL_INPUTS.gates, [gate]: 1 },
  ...extra,
})

describe('accelerationAt', () => {
  it('is zero with every gate closed', () => {
    accelerationAt({ x: 1, y: 2, z: 3 }, INITIAL_INPUTS, out)
    expect(out).toEqual({ x: 0, y: 0, z: 0 })
  })

  it('attract pulls toward the hand', () => {
    accelerationAt({ x: 2, y: 0, z: 0 }, withGate('attract', { attractHand: { x: 0, y: 0, z: 0 } }), out)
    expect(out.x).toBeLessThan(0)
    expect(Math.abs(out.y)).toBeLessThan(1e-9)
  })

  it('qiBall pulls toward the midpoint and swirls around it', () => {
    accelerationAt({ x: 1, y: 0, z: 0 }, withGate('qiBall', { midpoint: { x: 0, y: 0, z: 0 } }), out)
    expect(out.x).toBeLessThan(0)
    expect(out.y).not.toBe(0)
  })

  it('spiral accelerates tangentially with a mild inward pull', () => {
    accelerationAt({ x: 1, y: 0, z: 0 }, withGate('spiral', { spiralHand: { x: 0, y: 0, z: 0 } }), out)
    expect(Math.abs(out.y)).toBeGreaterThan(Math.abs(out.x))
    expect(out.x).toBeLessThan(0)
    expect(out.z).toBe(0)
  })

  it('clouds applies the drift', () => {
    accelerationAt({ x: 0, y: 0, z: 0 }, withGate('clouds', { drift: { x: 3, y: 0, z: 0 } }), out)
    expect(out.x).toBeCloseTo(3, 9)
  })

  it('push kicks toward the camera near the wave front and not far from it', () => {
    accelerationAt({ x: 0, y: 0, z: PUSH_START }, withGate('push', { pushFront: PUSH_START }), out)
    expect(out.z).toBeGreaterThan(10)
    accelerationAt({ x: 0, y: 0, z: PUSH_START + 20 }, withGate('push', { pushFront: PUSH_START }), out)
    expect(out.z).toBeLessThan(1e-6)
    accelerationAt({ x: 0, y: 0, z: PUSH_START }, withGate('push', { pushFront: null }), out)
    expect(out.z).toBe(0)
  })
})
