import { gaussian } from '../random'
import { build, type Formation } from './build'

/** A filled heart facing the camera. */
export const heart: Formation = (count) =>
  build(count, (_, rand) => {
    // Rejection-sample the implicit heart (x² + y² − 1)³ − x²y³ ≤ 0: an even fill with no seams,
    // unlike scaling the parametric outline, which bunches points where the curve crosses x = 0.
    for (;;) {
      const x = (rand() * 2 - 1) * 1.25
      const y = rand() * 2.5 - 1.15
      const q = x * x + y * y - 1
      if (q * q * q - x * x * y * y * y <= 0) return [x * 1.55, y * 1.55 - 0.2, gaussian(rand) * 0.12]
    }
  })
