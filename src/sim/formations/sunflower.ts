import { gaussian } from '../random'
import { build, GOLDEN_ANGLE, SUNFLOWER_TILT, tiltX, toned, type Formation } from './build'

/*
 * A sunflower has to read as one at 10k particles and at a million, so its structure is fixed and
 * the particles only fill it in: a head of distinct seed clusters on the golden-angle spiral (the
 * spiral families show in the gaps between clusters, not in sub-pixel seeds) and two offset rings
 * of petals, each a filled lobe with a gap to its neighbours.
 */
const HEAD_RADIUS = 1.6
const SEEDS = 1200
const SEED_SPACING = HEAD_RADIUS / Math.sqrt(SEEDS)
const PETALS = 21
const PETAL_BASE = HEAD_RADIUS - 0.12
const PETAL_TIP = 3.1
const PETAL_HALF_WIDTH = 0.22
/** The back ring peeks out between the front petals: shorter, and with fewer particles. */
const BACK_RING_REACH = 0.82
const BACK_RING_SHARE = 0.3
const HEAD_SHARE = 0.55
const PETAL_BINS = 64
/** Below this many particles per petal, most of them trace the outline instead of filling it. */
const PETAL_FILL_BUDGET = 1500
/** Petals lean toward the accent, the back ring a little further. */
const PETAL_TONES = [0.75, 0.9]

/** Half-width of a petal along its length: widest a third of the way out, pointed at the tip. */
const petalProfile = (t: number): number => PETAL_HALF_WIDTH * Math.sqrt(t) * (1 - t) ** 0.6 * 1.9

// Inverse cumulative width, so petal particles spread evenly over the lobe's area.
const petalCdf = (() => {
  const table = new Float64Array(PETAL_BINS + 1)
  for (let b = 1; b <= PETAL_BINS; b++) table[b] = table[b - 1] + petalProfile((b - 0.5) / PETAL_BINS)
  for (let b = 0; b <= PETAL_BINS; b++) table[b] /= table[PETAL_BINS]
  return table
})()

function petalLength(u: number): number {
  let b = 1
  while (b < PETAL_BINS && petalCdf[b] < u) b++
  const span = petalCdf[b] - petalCdf[b - 1]
  return (b - 1 + (span > 0 ? (u - petalCdf[b - 1]) / span : 0)) / PETAL_BINS
}

export const sunflower: Formation = (count) => {
  const headCount = Math.round(count * HEAD_SHARE)
  // A sparse petal is drawn as its edge, a rich one filled with a crisp edge: the shape holds at 10k and at a million.
  const perPetal = (count - headCount) / (2 * PETALS)
  const edgeShare = Math.min(0.85, Math.max(0.4, 1 - perPetal / PETAL_FILL_BUDGET))
  return build(count, (i, rand) => {
    if (i < headCount) {
      // Every seed gets the same number of particles, as a small round cluster.
      const seed = Math.floor((i * SEEDS) / headCount)
      const r = HEAD_RADIUS * Math.sqrt((seed + 0.5) / SEEDS)
      const a = seed * GOLDEN_ANGLE
      const spread = SEED_SPACING * (0.2 + 0.1 * (r / HEAD_RADIUS))
      const x = r * Math.cos(a) + gaussian(rand) * spread
      const y = r * Math.sin(a) + gaussian(rand) * spread
      const bowl = -0.35 * (r / HEAD_RADIUS) ** 2
      return tiltX(x, y, bowl + gaussian(rand) * 0.01, SUNFLOWER_TILT)
    }
    // Every block of ten petal particles serves one petal: seven in front, three behind.
    const k = i - headCount
    const ring = k % 10 < BACK_RING_SHARE * 10 ? 1 : 0
    const petal = Math.floor(k / 10) % PETALS
    const angle = ((petal + 0.5 * ring) / PETALS) * Math.PI * 2
    const onEdge = rand() < edgeShare
    const t = onEdge ? rand() : petalLength(rand())
    // The outline is a thin dense line; the fill stays a little inside it so the line stays legible.
    const across = (onEdge ? (rand() < 0.5 ? -1 : 1) + gaussian(rand) * 0.012 : (rand() * 2 - 1) * 0.9) * petalProfile(t)
    const along = PETAL_BASE + (PETAL_TIP - PETAL_BASE) * t * (ring ? BACK_RING_REACH : 1)
    const x = along * Math.cos(angle) - across * Math.sin(angle)
    const y = along * Math.sin(angle) + across * Math.cos(angle)
    // Petals lift a little, then lean back; the second ring sits behind the first.
    const z = 0.18 * t - 0.36 * t * t - 0.16 * ring + gaussian(rand) * 0.01
    return toned(tiltX(x, y, z, SUNFLOWER_TILT), PETAL_TONES[ring])
  })
}
