import { gaussian } from '../random'
import { build, SATURN_TILT, TAU, tiltX, type Formation } from './build'

/** A planet with a tilted ring. */
export const saturn: Formation = (count) =>
  build(count, (i, rand) => {
    if (i % 5 < 2) {
      const r = Math.cbrt(rand())
      const theta = rand() * TAU
      const phi = Math.acos(2 * rand() - 1)
      return [r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta)]
    }
    const r = 1.7 + 1.1 * Math.sqrt(rand())
    const a = rand() * TAU
    return tiltX(r * Math.cos(a), gaussian(rand) * 0.015, r * Math.sin(a), SATURN_TILT)
  })
