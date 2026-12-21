import { gaussian, type Rand } from '../random'
import { build, TAU, toned, type Formation, type Point } from './build'

/*
 * A heart as structure the particles fill in: one closed, rounded surface whose outline from the
 * front is the classic curve, so it stays a solid heart however the view is dragged. A faint rim in
 * the accent keeps that outline crisp.
 */
const SCALE = 1.55
const LIFT = -0.2
/** Half the thickness at the middle, in stage units. */
const DEPTH = 0.85
const SKIN = 0.015
const RIM_WIDTH = 0.018
const RIM_SHARE = 8
const CENTRE_Y = 0.25
const OUTLINE_STEPS = 720

/** The implicit heart: negative inside, zero on the curve. */
const inside = (x: number, y: number): number => {
  const q = x * x + y * y - 1
  return q * q * q - x * x * y * y * y
}

/** From a centre inside the heart, walks out along a ray to where the implicit function crosses zero. */
function outlinePoint(angle: number): readonly [number, number] {
  const dx = Math.cos(angle)
  const dy = Math.sin(angle)
  let inner = 0
  let outer = 2
  // The last inside-to-outside crossing along the ray is the outline; bisect once the bracket is found.
  for (let r = 2; r > 0; r -= 0.02) {
    if (inside(dx * r, CENTRE_Y + dy * r) <= 0) {
      inner = r
      outer = r + 0.02
      break
    }
  }
  for (let step = 0; step < 24; step++) {
    const mid = (inner + outer) / 2
    if (inside(dx * mid, CENTRE_Y + dy * mid) <= 0) inner = mid
    else outer = mid
  }
  return [dx * inner, CENTRE_Y + dy * inner]
}

const CENTRE_X = 0
const CENTRE = CENTRE_Y * SCALE + LIFT

/** The outline in stage units, as short straight pieces: where each starts, its run, its length and the area it sweeps from the centre. */
const OUTLINE = Array.from({ length: OUTLINE_STEPS }, (_, i) => {
  const [ax, ay] = outlinePoint((i / OUTLINE_STEPS) * TAU)
  const [bx, by] = outlinePoint(((i + 1) / OUTLINE_STEPS) * TAU)
  const x = ax * SCALE
  const y = ay * SCALE + LIFT
  const ex = (bx - ax) * SCALE
  const ey = (by - ay) * SCALE
  return { x, y, ex, ey, length: Math.hypot(ex, ey), sweep: Math.abs(ex * (y - CENTRE) - ey * (x - CENTRE_X)) }
})

const MOST_AREA = OUTLINE.reduce((most, piece) => Math.max(most, DEPTH * piece.length, piece.sweep), 0)

/**
 * A point on the rounded surface, even per unit of area so no view shows bare patches or bands.
 * `phi` runs from the middle of a face (0) to the outline (a quarter turn).
 */
function surfacePoint(rand: Rand): Point {
  for (;;) {
    const piece = OUTLINE[Math.floor(rand() * OUTLINE_STEPS)]
    const along = rand()
    const phi = (rand() * Math.PI) / 2
    const out = Math.sin(phi)
    const up = Math.cos(phi)
    if (rand() * MOST_AREA > out * Math.hypot(DEPTH * piece.length * out, piece.sweep * up)) continue
    const x = piece.x + piece.ex * along
    const y = piece.y + piece.ey * along
    const z = (rand() < 0.5 ? 1 : -1) * DEPTH * up
    return [CENTRE_X + (x - CENTRE_X) * out + gaussian(rand) * SKIN, CENTRE + (y - CENTRE) * out + gaussian(rand) * SKIN, z + gaussian(rand) * SKIN]
  }
}

export const heart: Formation = (count) =>
  build(count, (i, rand) => {
    if (i % 100 >= RIM_SHARE) return surfacePoint(rand)
    const piece = OUTLINE[Math.floor(rand() * OUTLINE_STEPS)]
    const along = rand()
    return toned([piece.x + piece.ex * along + gaussian(rand) * RIM_WIDTH, piece.y + piece.ey * along + gaussian(rand) * RIM_WIDTH, gaussian(rand) * RIM_WIDTH], 1)
  })
