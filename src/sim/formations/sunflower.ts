import { gaussian } from '../random'
import { build, GOLDEN_ANGLE, SUNFLOWER_TILT, tiltX, type Formation } from './build'

/** A phyllotaxis seed head, slightly bowled. */
export const sunflower: Formation = (count) =>
  build(count, (i, rand) => {
    // Vogel's model: golden-angle spiral with sqrt radius gives an even seed head.
    const r = 2.7 * Math.sqrt((i + 0.5) / count)
    const a = i * GOLDEN_ANGLE
    const bowl = -0.5 * (r / 2.7) ** 2
    return tiltX(r * Math.cos(a), r * Math.sin(a) + gaussian(rand) * 0.01, bowl, SUNFLOWER_TILT)
  })
