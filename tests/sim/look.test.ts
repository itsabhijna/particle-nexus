import { describe, expect, it } from 'vitest'
import { spriteLook } from '../../src/sim/look'

// A 900 CSS-pixel-tall stage on a 2× display.
const HEIGHT = 1800

describe('spriteLook', () => {
  it('draws the reference count at the reference size and full opacity', () => {
    const look = spriteLook(10_000, HEIGHT)
    expect(look.fraction).toBeCloseTo(0.0043, 5)
    expect(look.opacity).toBe(0.9)
  })

  it('keeps total ink constant: four times the particles, half the diameter', () => {
    const base = spriteLook(10_000, HEIGHT)
    const dense = spriteLook(40_000, HEIGHT)
    expect(dense.fraction).toBeCloseTo(base.fraction / 2, 6)
    expect(dense.opacity).toBe(0.9)
  })

  it('never shrinks a sprite under 2.5 device pixels, and dims it to pay for the floor', () => {
    const look = spriteLook(500_000, HEIGHT)
    expect(look.fraction * HEIGHT).toBeCloseTo(2.5, 6)
    expect(look.opacity).toBeLessThan(0.9)
    expect(look.opacity).toBeGreaterThanOrEqual(0.5)
  })

  it('keeps a lone particle visible at a million', () => {
    expect(spriteLook(1_000_000, HEIGHT).opacity).toBe(0.5)
  })

  it('caps the size for very sparse fields', () => {
    expect(spriteLook(1_000, HEIGHT).fraction).toBe(0.01)
  })

  it('scales the floor with resolution', () => {
    const retina = spriteLook(100_000, 1800)
    const standard = spriteLook(100_000, 900)
    expect(standard.fraction).toBeCloseTo(retina.fraction * 2, 6)
    expect(standard.opacity).toBeLessThan(retina.opacity)
  })
})
