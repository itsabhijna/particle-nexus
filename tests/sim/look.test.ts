import { describe, expect, it } from 'vitest'
import { spriteLook, suggestedCount } from '../../src/sim/look'

// A 900 CSS-pixel-tall stage on a 2× display, and a 768-pixel laptop panel at 1×.
const RETINA = 1800
const LAPTOP = 768

/** Total ink in units of viewport height squared: what the eye sums over the field. */
const ink = (count: number, height: number) => {
  const look = spriteLook(count, height)
  return count * look.fraction ** 2 * look.opacity
}

describe('spriteLook', () => {
  it('draws the reference count at the reference size and full opacity', () => {
    const look = spriteLook(10_000, RETINA)
    expect(look.fraction).toBeCloseTo(0.0043, 5)
    expect(look.opacity).toBe(0.9)
  })

  it('shrinks sprites with count so the ink grows only gently', () => {
    expect(spriteLook(40_000, RETINA).fraction).toBeCloseTo(0.0043 * 4 ** -0.35, 6)
    expect(ink(40_000, RETINA) / ink(10_000, RETINA)).toBeCloseTo(4 ** 0.3, 3)
  })

  it('never shrinks a sprite under 2 device pixels, and dims it to pay for the floor', () => {
    const look = spriteLook(1_000_000, RETINA)
    expect(look.fraction * RETINA).toBeCloseTo(2, 6)
    expect(look.opacity).toBeLessThan(0.9)
  })

  it('puts the same ink on a laptop panel as on a Retina display', () => {
    for (const count of [10_000, 100_000, 500_000, 1_000_000]) {
      expect(ink(count, LAPTOP) / ink(count, RETINA)).toBeCloseTo(1, 6)
    }
  })

  it('caps the size for very sparse fields', () => {
    expect(spriteLook(500, RETINA).fraction).toBe(0.01)
  })

  it('scales the floor with resolution', () => {
    const retina = spriteLook(500_000, 1800)
    const standard = spriteLook(500_000, 900)
    expect(standard.fraction).toBeCloseTo(retina.fraction * 2, 6)
    expect(standard.opacity).toBeLessThan(retina.opacity)
  })
})

describe('suggestedCount', () => {
  it('gives a 1366 × 768 laptop about one particle per four pixels', () => {
    expect(suggestedCount(1366 * 768)).toBe(260_000)
  })

  it('stays within 100k and 500k', () => {
    expect(suggestedCount(320 * 240)).toBe(100_000)
    expect(suggestedCount(2880 * 1800)).toBe(500_000)
  })
})
