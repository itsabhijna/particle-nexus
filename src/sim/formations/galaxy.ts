import { gaussian } from '../random'
import { build, GALAXY_TILT, TAU, tiltX, type Formation } from './build'

/** Three-armed spiral with a dense core. */
export const galaxy: Formation = (count) =>
  build(count, (i, rand) => {
    const arm = i % 3
    // sqrt keeps the core dense; the arms fan out and get fuzzier toward the rim.
    const t = Math.sqrt(rand())
    const r = 0.15 + 2.9 * t
    const spread = 0.35 * (1 - 0.6 * t)
    const angle = (arm / 3) * TAU + t * 4.2 + gaussian(rand) * spread
    const thickness = gaussian(rand) * (0.05 + 0.12 * (1 - t))
    return tiltX(r * Math.cos(angle), thickness, r * Math.sin(angle), GALAXY_TILT)
  })
