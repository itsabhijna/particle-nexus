import { Color } from 'three'
import { describe, expect, it } from 'vitest'
import { COMPLEMENT_HUE_SHIFT, accentFor } from '../../src/sim/palette'

const hsl = (color: Color) => color.getHSL({ h: 0, s: 0, l: 0 })

describe('accentFor', () => {
  it('complement: turns the hue half way round and keeps the saturation', () => {
    const base = hsl(new Color('#7cc7ff'))
    const accent = hsl(accentFor('#7cc7ff', 'complement'))
    const turned = (((accent.h - base.h) % 1) + 1) % 1
    expect(turned).toBeCloseTo(COMPLEMENT_HUE_SHIFT, 5)
    expect(accent.s).toBeCloseTo(base.s, 5)
  })

  it('tint: keeps the hue, pales and desaturates', () => {
    const base = hsl(new Color('#ffb27c'))
    const accent = hsl(accentFor('#ffb27c', 'tint'))
    expect(accent.h).toBeCloseTo(base.h, 3)
    expect(accent.l).toBeGreaterThan(base.l)
    expect(accent.s).toBeLessThan(base.s)
  })

  it('leaves white nearly white either way', () => {
    for (const mode of ['complement', 'tint'] as const) {
      const accent = accentFor('#f4f6ff', mode)
      expect(Math.min(accent.r, accent.g, accent.b)).toBeGreaterThan(0.85)
    }
  })
})
