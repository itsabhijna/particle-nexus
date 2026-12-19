import { Color } from 'three'

/**
 * How a formation's accent follows from the base colour. Formations hand out a tone per particle
 * that mixes the base toward the accent, so one colour choice still drives the whole picture.
 * `complement` is half a turn around the hue wheel, the strongest contrast two hues can have;
 * `tint` is the same hue made pale, the way Saturn's rings are a cream of its butterscotch.
 */
export type AccentMode = 'complement' | 'tint'

export const COMPLEMENT_HUE_SHIFT = 0.5
const TINT_SATURATION = 0.65
const TINT_LIGHTNESS = 0.4

export function accentFor(hex: string, mode: AccentMode): Color {
  const hsl = { h: 0, s: 0, l: 0 }
  new Color(hex).getHSL(hsl)
  if (mode === 'tint') return new Color().setHSL(hsl.h, hsl.s * TINT_SATURATION, hsl.l + (1 - hsl.l) * TINT_LIGHTNESS)
  return new Color().setHSL((hsl.h + COMPLEMENT_HUE_SHIFT) % 1, hsl.s, Math.min(1, hsl.l * 1.05))
}
