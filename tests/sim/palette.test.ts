import { Color } from 'three'
import { describe, expect, it } from 'vitest'
import { ACCENT_HUE_SHIFT, accentFor } from '../../src/sim/palette'

const hsl = (color: Color) => color.getHSL({ h: 0, s: 0, l: 0 })

describe('accentFor', () => {
  it('turns the hue by the shift and keeps the saturation', () => {
    const base = hsl(new Color('#7cc7ff'))
    const accent = hsl(accentFor('#7cc7ff'))
    const turned = (((accent.h - base.h) % 1) + 1) % 1
    expect(turned).toBeCloseTo((ACCENT_HUE_SHIFT + 1) % 1, 5)
    expect(accent.s).toBeCloseTo(base.s, 5)
  })

  it('leaves white nearly white', () => {
    const accent = accentFor('#f4f6ff')
    expect(Math.min(accent.r, accent.g, accent.b)).toBeGreaterThan(0.85)
  })
})
