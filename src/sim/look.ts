/**
 * How big and how bright one particle is drawn, as a function of how many there are and of the
 * screen it lands on.
 *
 * The reference is the Phase 1 look: 10k particles, each about 0.43 % of the viewport height,
 * which reads as crisp points that glow where they crowd. From there the sprite diameter shrinks
 * as count^-0.35, so the field's total ink grows only as count^0.3 and a dense field earns a
 * little glow without washing out. A floor in device pixels keeps a sprite from shrinking into
 * sub-pixel shimmer and blocky dots; when that floor enlarges a sprite, its opacity drops by the same area ratio,
 * so the exposure is the same on a 768-pixel laptop and a Retina display.
 */
const REFERENCE_COUNT = 10_000
const REFERENCE_FRACTION = 0.0043
const SIZE_EXPONENT = 0.35
const MIN_PIXELS = 3
const MAX_FRACTION = 0.01
const MAX_OPACITY = 0.5

/** A particle breathes by this fraction of its own diameter: visible life, no smearing of structure. */
export const DRIFT_BREATH = 0.3

/**
 * Where a sprite's solid core ends, as a fraction of its radius (0.5 is the edge of the quad): inside
 * it the alpha is 1, outside it falls to 0 at the edge. A solid core reads as a dot; a cone to the
 * centre reads as a smudge, which is what every picture looked like before this.
 */
export const SPRITE_CORE = 0.3

/** In the crisp look a dot is cut where its alpha falls below this, leaving a hard-edged disc. */
export const CRISP_ALPHA_TEST = 0.5

export interface SpriteLook {
  /** Sprite diameter at the stage plane as a fraction of the viewport height. */
  fraction: number
  /** Peak opacity at the sprite's centre. */
  opacity: number
}

/** A starting count for a screen: about one particle per ten device pixels, between 60k and 500k, so each still reads as a dot. */
const PIXELS_PER_PARTICLE = 10
const SUGGESTED_MIN = 60_000
const SUGGESTED_MAX = 500_000
const SUGGESTED_STEP = 10_000

export function suggestedCount(devicePixels: number): number {
  const raw = Math.round(devicePixels / PIXELS_PER_PARTICLE / SUGGESTED_STEP) * SUGGESTED_STEP
  return Math.min(SUGGESTED_MAX, Math.max(SUGGESTED_MIN, raw))
}

/** Opaque dots never pile up, so the crisp look can draw them finer: fine stipple, not blobs. */
export const CRISP_MIN_PIXELS = 2

export function spriteLook(count: number, drawingBufferHeight: number, minPixels: number = MIN_PIXELS): SpriteLook {
  const budget = Math.min(MAX_FRACTION, REFERENCE_FRACTION * (REFERENCE_COUNT / count) ** SIZE_EXPONENT)
  const fraction = Math.max(budget, minPixels / drawingBufferHeight)
  const opacity = Math.min(MAX_OPACITY, MAX_OPACITY * (budget / fraction) ** 2)
  return { fraction, opacity }
}

/**
 * Depth cues, in stage units relative to the camera's distance to the stage centre. Fog fades a
 * particle toward the background the farther behind the stage plane it sits; depth of field blooms
 * and dims a sprite the farther it is from that plane in either direction, so the mid-plane stays
 * crisp while near and far particles soften. Both read as space without changing where anything is.
 */
export const FOG_NEAR_OFFSET = -1
export const FOG_FAR_OFFSET = 7
/** Distance from the stage plane at which a sprite has fully bloomed. */
export const FOCUS_RANGE = 4.5
/** A fully defocused sprite is (1 + BOKEH_GAIN) times wider, and dimmer by the square of that. */
export const BOKEH_GAIN = 1.2

/**
 * The GPU stage's bloom: the scene is drawn crisp, then whatever is bright is blurred into a halo and
 * added on top, the soft light around a stipple print. Crisp dots are lifted a little so the halo has
 * something to catch; the glow look already piles up its own light, so it gets less.
 */
export const BLOOM = {
  strength: 0.32,
  glowStrength: 0.18,
  radius: 0.18,
  threshold: 0.3,
  crispLift: 1.1,
} as const
