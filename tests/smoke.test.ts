import { describe, expect, it } from 'vitest'
import { CpuParticles } from '../src/sim/CpuParticles'

describe('CpuParticles', () => {
  const target = new Float32Array([1, 2, 3])
  const origin = new Float32Array([0, 0, 0])

  function settleFor(seconds: number, dt: number): Float32Array {
    const sim = new CpuParticles(1, target, origin)
    const steps = Math.round(seconds / dt)
    for (let s = 0; s < steps; s++) sim.step(dt, { speed: 1, drift: 0 })
    return sim.positions
  }

  it('converges toward its target', () => {
    const [x, y, z] = settleFor(4, 1 / 60)
    expect(Math.hypot(x - 1, y - 2, z - 3)).toBeLessThan(0.02)
  })

  it('lands in the same place at 30 and 60 steps per second', () => {
    const slow = settleFor(1, 1 / 30)
    const fast = settleFor(1, 1 / 60)
    for (let i = 0; i < 3; i++) expect(Math.abs(slow[i] - fast[i])).toBeLessThan(1e-4)
  })

  it('clamps oversized steps instead of exploding', () => {
    const sim = new CpuParticles(1, target, origin)
    sim.step(5, { speed: 3, drift: 0 })
    const [x, y, z] = sim.positions
    expect(Math.hypot(x, y, z)).toBeLessThan(Math.hypot(1, 2, 3) * 1.5)
  })
})

describe('pinned particles', () => {
  it('stay out of the formation spin while the others turn', () => {
    const targets = new Float32Array([1, 0, 0, 1, 0, 0])
    const sim = new CpuParticles(2, targets, targets)
    // A quarter turn about y, column-major.
    const rotation = [0, 0, -1, 0, 1, 0, 1, 0, 0]
    for (let s = 0; s < 400; s++) sim.step(1 / 60, { speed: 1, drift: 0, rotation, spins: new Float32Array([1, 0]) })
    expect(sim.positions[2]).toBeCloseTo(-1, 1)
    expect(sim.positions[3]).toBeCloseTo(1, 1)
    expect(sim.positions[5]).toBeCloseTo(0, 1)
  })
})
