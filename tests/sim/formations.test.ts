import { describe, expect, it } from 'vitest'
import { FORMATION_ACCENT, FORMATION_SPIN, formations } from '../../src/sim/formations'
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

  it.each(FORMATION_IDS)('%s says per particle whether it turns with the formation', (id) => {
    const { spins } = formations[id](1000)
    expect(spins).toHaveLength(1000)
    for (const spin of spins) expect(spin === 0 || spin === 1).toBe(true)
  })

  it('paints Saturn\'s rings as a tint of the planet, bands the globe in two tones, and only lets the moons turn', () => {
    expect(FORMATION_ACCENT.saturn).toBe('tint')
    const { tones, spins } = formations.saturn(2000)
    const planet = [...tones.keys()].filter((i) => i % 100 < 56)
    const rings = [...tones.keys()].filter((i) => i % 100 >= 56 && i % 100 < 98)
    const moons = [...tones.keys()].filter((i) => i % 100 >= 98)
    expect(new Set(planet.map((i) => tones[i])).size).toBe(2)
    expect(Math.min(...rings.map((i) => tones[i]))).toBeGreaterThan(0.5)
    expect(Math.max(...[...planet, ...rings].map((i) => spins[i]))).toBe(0)
    expect(Math.min(...moons.map((i) => spins[i]))).toBe(1)
  })

  it('lights Saturn from one side: the sunward half of the globe holds most of its particles', () => {
    const { positions } = formations.saturn(5000)
    let sunward = 0
    let planet = 0
    for (let i = 0; i < 5000; i++) {
      if (i % 100 >= 56) continue
      planet++
      // The light comes from (0.45, 0.6, 1): count the particles on that side of the globe.
      if (positions[i * 3] * 0.45 + positions[i * 3 + 1] * 0.6 + positions[i * 3 + 2] > 0) sunward++
    }
    expect(sunward / planet).toBeGreaterThan(0.8)
  })

  it.each(FORMATION_IDS)('%s declares how its accent follows from the base colour', (id) => {
    expect(['complement', 'tint']).toContain(FORMATION_ACCENT[id])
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
