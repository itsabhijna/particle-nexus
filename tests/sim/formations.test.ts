import { describe, expect, it } from 'vitest'
import { FORMATION_SPIN, formations } from '../../src/sim/formations'
import { FORMATION_IDS } from '../../src/sim/types'

describe('formations', () => {
  it.each(FORMATION_IDS)('%s yields count × 3 finite coordinates inside the stage', (id) => {
    const { positions } = formations[id](1000)
    expect(positions).toHaveLength(3000)
    for (const value of positions) {
      expect(Number.isFinite(value)).toBe(true)
      expect(Math.abs(value)).toBeLessThan(6)
    }
  })

  it.each(FORMATION_IDS)('%s gives every particle a tone between the base colour and its accent', (id) => {
    const { tones } = formations[id](1000)
    expect(tones).toHaveLength(1000)
    for (const tone of tones) expect(tone >= 0 && tone <= 1).toBe(true)
  })

  it('colours Saturn\'s rings and moons differently from the planet', () => {
    const { tones } = formations.saturn(1000)
    const planet = tones.filter((_, i) => i % 100 > 0 && i % 100 < 44)
    const rings = tones.filter((_, i) => i % 100 >= 44 && i % 100 < 98)
    expect(Math.max(...planet)).toBe(0)
    expect(Math.min(...rings)).toBeGreaterThan(0)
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
