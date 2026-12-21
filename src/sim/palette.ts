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

/**
 * The iridescent palette: colour flows across the shape as one smooth field rather than per part,
 * from the base through a cooler neighbour to the complement, drifting slowly. Three hues from one
 * choice; for the default blue that is sky, lavender and gold.
 */
const NEIGHBOUR_HUE_SHIFT = 0.14

export function iridescentColors(hex: string): readonly [Color, Color, Color] {
  const hsl = { h: 0, s: 0, l: 0 }
  const base = new Color(hex)
  base.getHSL(hsl)
  const neighbour = new Color().setHSL((hsl.h + NEIGHBOUR_HUE_SHIFT) % 1, hsl.s * 0.9, Math.min(1, hsl.l * 1.08))
  // A pastel complement, closer to cream than to orange: an accent that glows rather than shouts.
  const complement = new Color().setHSL((hsl.h + 0.5) % 1, hsl.s * 0.75, Math.min(0.9, hsl.l + (1 - hsl.l) * 0.25))
  return [base, neighbour, complement]
}

/** Field frequencies and drift, shared by the shader and the CPU so both stages paint the same. */
export const IRIDESCENT = {
  a: [0.8, 0.5, 0.0, 0.25],
  b: [-0.45, 1.1, 0.6, -0.18, 1.7],
  /** The complement only shows where the second wave crests: an accent, not half the picture. */
  accentFrom: 0.62,
  accentTo: 1.0,
} as const

const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

/** The two blend weights at a point and time: toward the neighbour, then toward the complement. */
export function iridescentWeights(x: number, y: number, z: number, time: number): readonly [number, number] {
  const [ax, ay, az, at] = IRIDESCENT.a
  const [bx, by, bz, bt, bp] = IRIDESCENT.b
  const g1 = 0.5 + 0.5 * Math.sin(x * ax + y * ay + z * az + time * at)
  const g2 = 0.5 + 0.5 * Math.sin(x * bx + y * by + z * bz + time * bt + bp)
  return [g1, smoothstep(IRIDESCENT.accentFrom, IRIDESCENT.accentTo, g2)]
}
