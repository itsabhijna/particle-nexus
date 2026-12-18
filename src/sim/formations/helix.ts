import { gaussian } from '../random'
import { build, TAU, type Formation } from './build'

/** Two coils with rungs. */
export const helix: Formation = (count) =>
  build(count, (i, rand) => {
    const radius = 1.05
    const height = 5
    const turns = 3
    if (i % 7 === 0) {
      // Rungs between the strands are what make two coils read as DNA.
      const rungs = 26
      const t = (Math.floor(rand() * rungs) + 0.5) / rungs
      const angle = t * TAU * turns
      const s = rand() * 2 - 1
      return [s * radius * Math.cos(angle), (t - 0.5) * height, s * radius * Math.sin(angle)]
    }
    const strand = i % 2
    const t = rand()
    const angle = t * TAU * turns + strand * Math.PI
    const jitter = 0.04
    return [
      radius * Math.cos(angle) + gaussian(rand) * jitter,
      (t - 0.5) * height,
      radius * Math.sin(angle) + gaussian(rand) * jitter,
    ]
  })
