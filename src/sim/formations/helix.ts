import { gaussian, type Rand } from '../random'
import { build, TAU, toned, type Formation } from './build'

/*
 * DNA as structure the particles fill in: two backbones drawn as beaded tubes, and base pairs as
 * bars between them, each bar split at the middle into two halves of different colour, so the
 * rungs read as pairs rather than sticks and the strands stay sharp at any count.
 */
const RADIUS = 1.05
const HEIGHT = 5
const TURNS = 3
const RUNGS = 30
const BEADS_PER_STRAND = 30
const STRAND_WIDTH = 0.03
const BEAD_RADIUS = 0.055
const RUNG_WIDTH = 0.022
/** Half the gap at the centre of a rung, where the two bases meet. */
const RUNG_GAP = 0.08
const STRAND_SHARE = 42
const BEAD_SHARE = 16

const strandPoint = (t: number, strand: number): readonly [number, number, number] => {
  const angle = t * TAU * TURNS + strand * Math.PI
  return [RADIUS * Math.cos(angle), (t - 0.5) * HEIGHT, RADIUS * Math.sin(angle)]
}

/** A per-rung coin toss that is the same for every particle of that rung. */
const flipped = (rung: number): boolean => ((rung * 2654435761) >>> 0) % 7 < 3

function beadPoint(rand: Rand, k: number): readonly [number, number, number] {
  const strand = k % 2
  const t = (Math.floor(k / 2) + 0.5) / BEADS_PER_STRAND
  const [x, y, z] = strandPoint(t, strand)
  return [x + gaussian(rand) * BEAD_RADIUS, y + gaussian(rand) * BEAD_RADIUS, z + gaussian(rand) * BEAD_RADIUS]
}

export const helix: Formation = (count) => {
  const beadCount = Math.round((count * BEAD_SHARE) / 100)
  const beads = BEADS_PER_STRAND * 2
  let beadSeen = 0
  return build(count, (i, rand) => {
    const slot = i % 100
    if (slot < STRAND_SHARE) {
      const [x, y, z] = strandPoint(rand(), slot % 2)
      return [x + gaussian(rand) * STRAND_WIDTH, y + gaussian(rand) * STRAND_WIDTH, z + gaussian(rand) * STRAND_WIDTH]
    }
    if (slot < STRAND_SHARE + BEAD_SHARE) {
      return beadPoint(rand, Math.floor((beadSeen++ * beads) / Math.max(1, beadCount)) % beads)
    }
    // A rung: a bar from one strand to the other with a gap at the middle; each half its own colour.
    const rung = Math.floor(rand() * RUNGS)
    const t = (rung + 0.5) / RUNGS
    const angle = t * TAU * TURNS
    let s = rand() * 2 - 1
    if (Math.abs(s) < RUNG_GAP) s = Math.sign(s || 1) * (RUNG_GAP + rand() * (1 - RUNG_GAP))
    const side = s < 0 ? 0 : 1
    const tone = flipped(rung) ? 1 - side : side
    return toned(
      [s * RADIUS * Math.cos(angle) + gaussian(rand) * RUNG_WIDTH, (t - 0.5) * HEIGHT + gaussian(rand) * RUNG_WIDTH, s * RADIUS * Math.sin(angle) + gaussian(rand) * RUNG_WIDTH],
      tone,
    )
  })
}
