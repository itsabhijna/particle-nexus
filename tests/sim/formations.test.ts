import { describe, expect, it } from 'vitest'
import { FORMATION_SPIN, formations } from '../../src/sim/formations'
import { FORMATION_IDS } from '../../src/sim/types'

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
