/**
 * How big and how bright one particle is drawn, as a function of how many there are.
 *
 * The reference is the Phase 1 look: 10k particles, each about 0.43 % of the viewport height,
 * which reads as crisp points that glow where they crowd. Sprite area scales with 1/count so the
 * field's total ink stays put as the slider moves; a floor in device pixels keeps a sprite from
 * shrinking into sub-pixel shimmer, and when that floor enlarges a sprite its opacity drops to
 * compensate, though never so far that a lone particle disappears.
 */
const REFERENCE_COUNT = 10_000
const REFERENCE_FRACTION = 0.0043
const MIN_PIXELS = 2.5
const MAX_FRACTION = 0.01
const MAX_OPACITY = 0.9
const MIN_OPACITY = 0.5

export interface SpriteLook {
  /** Sprite diameter at the stage plane as a fraction of the viewport height. */
  fraction: number
  /** Peak opacity at the sprite's centre. */
  opacity: number
}

export function spriteLook(count: number, drawingBufferHeight: number): SpriteLook {
  const budget = Math.min(MAX_FRACTION, REFERENCE_FRACTION * Math.sqrt(REFERENCE_COUNT / count))
  const fraction = Math.max(budget, MIN_PIXELS / drawingBufferHeight)
  const opacity = Math.min(MAX_OPACITY, Math.max(MIN_OPACITY, MAX_OPACITY * (budget / fraction) ** 2))
  return { fraction, opacity }
}
