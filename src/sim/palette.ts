import { Color } from 'three'

/**
 * The accent is the base colour's complement, half a turn around the hue wheel: the strongest
 * contrast two hues can have, and still one palette because it follows from one choice. Formations
 * hand out a tone per particle that mixes the base toward it.
 */
export const ACCENT_HUE_SHIFT = 0.5

export function accentFor(hex: string): Color {
  const hsl = { h: 0, s: 0, l: 0 }
  new Color(hex).getHSL(hsl)
  return new Color().setHSL((hsl.h + ACCENT_HUE_SHIFT + 1) % 1, hsl.s, Math.min(1, hsl.l * 1.05))
}
