import { describe, expect, it } from 'vitest'
import { accentFor, iridescentColors, iridescentWeights } from '../../src/sim/palette'

describe('iridescent palette', () => {
  it('gives three colours from one: the base, a neighbour, and a pastel complement', () => {
    const [a, b, c] = iridescentColors('#7cc7ff')
    expect(a.getHexString()).toBe('7cc7ff')
    expect(b.getHexString()).not.toBe(a.getHexString())
    const hsl = (color: typeof c) => color.getHSL({ h: 0, s: 0, l: 0 })
    const full = hsl(accentFor('#7cc7ff', 'complement'))
    expect(hsl(c).h).toBeCloseTo(full.h, 2)
    expect(hsl(c).s).toBeLessThan(full.s)
  })

  it('weights stay in 0..1 and vary across space', () => {
    const seen = new Set<string>()
    for (let x = -3; x <= 3; x += 0.5) {
      for (let y = -2; y <= 2; y += 0.5) {
        const [g1, g2] = iridescentWeights(x, y, 0, 0)
        expect(g1 >= 0 && g1 <= 1 && g2 >= 0 && g2 <= 1).toBe(true)
        seen.add(`${g1.toFixed(1)},${g2.toFixed(1)}`)
      }
    }
    expect(seen.size).toBeGreaterThan(20)
  })

  it('drifts with time', () => {
    expect(iridescentWeights(1, 1, 0, 0)).not.toEqual(iridescentWeights(1, 1, 0, 5))
  })
})
