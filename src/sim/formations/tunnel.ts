import { gaussian } from '../random'
import { build, TAU, type Formation } from './build'

/** A tube along z with streaks that twist with depth. */
export const tunnel: Formation = (count) =>
  build(count, (i, rand) => {
    const streaks = 14
    const z = (rand() - 0.5) * 9
    const radius = 1.5 + gaussian(rand) * 0.05
    // Streaks twist with depth so the tube reads as a vortex rather than a static pipe.
    const angle = ((i % streaks) / streaks) * TAU + z * 0.55 + gaussian(rand) * 0.06
    return [radius * Math.cos(angle), radius * Math.sin(angle), z]
  })
