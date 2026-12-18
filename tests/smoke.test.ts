import { describe, expect, it } from 'vitest'
import { CpuParticles } from '../src/sim/CpuParticles'
import { FORMATION_SPIN, formations } from '../src/sim/formations'
import { FORMATION_IDS } from '../src/sim/types'

describe('formations', () => {
  it.each(FORMATION_IDS)('%s yields count × 3 finite coordinates inside the stage', (id) => {
    const targets = formations[id](1000)
    expect(targets).toHaveLength(3000)
    for (const value of targets) {
      expect(Number.isFinite(value)).toBe(true)
      expect(Math.abs(value)).toBeLessThan(6)
    }
  })

  it.each(FORMATION_IDS)('%s spins about a unit axis at a finite rate', (id) => {
    const { axis, rate } = FORMATION_SPIN[id]
    expect(Math.hypot(axis[0], axis[1], axis[2])).toBeCloseTo(1, 6)
    expect(Number.isFinite(rate) && rate >= 0).toBe(true)
  })

  it('is deterministic across calls', () => {
    expect(formations.galaxy(300)).toEqual(formations.galaxy(300))
  })
})

describe('CpuParticles', () => {
  const target = new Float32Array([1, 2, 3])
  const origin = new Float32Array([0, 0, 0])

  function settleFor(seconds: number, dt: number): Float32Array {
    const sim = new CpuParticles(1, target, origin)
    const steps = Math.round(seconds / dt)
    for (let s = 0; s < steps; s++) sim.step(dt, { speed: 1, wander: 0 })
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
    sim.step(5, { speed: 3, wander: 0 })
    const [x, y, z] = sim.positions
    expect(Math.hypot(x, y, z)).toBeLessThan(Math.hypot(1, 2, 3) * 1.5)
  })
})
