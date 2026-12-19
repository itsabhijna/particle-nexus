import { gaussian } from '../random'
import { build, toned, type Formation } from './build'

/*
 * A heart as structure the particles fill in: a bright rim along the curve, and a pillowed body
 * whose front and back surfaces bulge out from the rim, so it reads as a solid shape with a crisp
 * edge at any count. The rim takes the accent, the body the base colour.
 */
const SCALE = 1.55
const LIFT = -0.2
const DEPTH = 0.55
const RIM_WIDTH = 0.018
const RIM_SHARE = 22

/** The implicit heart: negative inside, zero on the curve. */
const inside = (x: number, y: number): number => {
  const q = x * x + y * y - 1
  return q * q * q - x * x * y * y * y
}

/** The rim is the same curve the body fills: from a centre inside the heart, walk out along a ray to where the implicit function crosses zero. */
const RIM_CENTRE_Y = 0.25
function rimPoint(u: number): readonly [number, number] {
  const angle = u * Math.PI * 2
  const dx = Math.cos(angle)
  const dy = Math.sin(angle)
  let inner = 0
  let outer = 2
  // The last inside-to-outside crossing along the ray is the rim; bisect once the bracket is found.
  for (let r = 2; r > 0; r -= 0.02) {
    if (inside(dx * r, RIM_CENTRE_Y + dy * r) <= 0) {
      inner = r
      outer = r + 0.02
      break
    }
  }
  for (let step = 0; step < 24; step++) {
    const mid = (inner + outer) / 2
    if (inside(dx * mid, RIM_CENTRE_Y + dy * mid) <= 0) inner = mid
    else outer = mid
  }
  return [dx * inner, RIM_CENTRE_Y + dy * inner]
}

export const heart: Formation = (count) =>
  build(count, (i, rand) => {
    if (i % 100 < RIM_SHARE) {
      const [x, y] = rimPoint(rand())
      return toned([x * SCALE + gaussian(rand) * RIM_WIDTH, y * SCALE + LIFT + gaussian(rand) * RIM_WIDTH, gaussian(rand) * RIM_WIDTH], 1)
    }
    // Rejection-sample the implicit heart for an even fill with no seams, then pillow it in depth:
    // deeper inside the curve, further out of the plane, on the front face or the back.
    for (;;) {
      const x = (rand() * 2 - 1) * 1.25
      const y = rand() * 2.5 - 1.15
      const f = inside(x, y)
      if (f > 0) continue
      const bulge = Math.min(1, Math.sqrt(-f) * 1.3)
      const z = (rand() < 0.5 ? 1 : -1) * DEPTH * Math.sqrt(bulge) + gaussian(rand) * 0.02
      return [x * SCALE, y * SCALE + LIFT, z]
    }
  })
