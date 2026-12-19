import { gaussian } from '../random'
import { build, GALAXY_TILT, TAU, tiltX, toned, type Formation } from './build'

/** Three-armed spiral around a soft central bulge. */
export const galaxy: Formation = (count) =>
  build(count, (i, rand) => {
    // One particle in eight forms the bulge, the ball that gives a thin disc its depth.
    if (i % 8 === 7) {
      return toned(tiltX(gaussian(rand) * 0.45, gaussian(rand) * 0.3, gaussian(rand) * 0.45, GALAXY_TILT), 0.7)
    }
    const arm = i % 3
    // sqrt keeps the core dense; the arms fan out and get fuzzier toward the rim.
    const t = Math.sqrt(rand())
    const r = 0.15 + 2.9 * t
    const spread = 0.35 * (1 - 0.6 * t)
    const angle = (arm / 3) * TAU + t * 4.2 + gaussian(rand) * spread
    const thickness = gaussian(rand) * (0.05 + 0.2 * (1 - t) ** 2)
    // The accent fades out along the arms, so the core and the rim read as two colours.
    return toned(tiltX(r * Math.cos(angle), thickness, r * Math.sin(angle), GALAXY_TILT), 0.5 * (1 - t) ** 2)
  })
