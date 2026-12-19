import { Color } from 'three'

/**
 * The accent is the base colour turned this far around the hue wheel: close enough to belong to the
 * same palette, far enough to read as a second colour. Formations hand out a tone per particle that
 * mixes the base toward it, so one colour choice still drives the whole picture.
 */
export const ACCENT_HUE_SHIFT = -55 / 360

export function accentFor(hex: string): Color {
  const hsl = { h: 0, s: 0, l: 0 }
  new Color(hex).getHSL(hsl)
  return new Color().setHSL((hsl.h + ACCENT_HUE_SHIFT + 1) % 1, hsl.s, Math.min(1, hsl.l * 1.05))
}
