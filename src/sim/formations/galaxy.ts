import { gaussian, type Rand } from '../random'
import { build, GALAXY_TILT, TAU, tiltX, toned, type Formation } from './build'

/*
 * A grand-design spiral as structure the particles fill in: a warm bulge, two logarithmic arms
 * with a sharp inner edge (the dust lane) and a soft outer one, bright star-forming knots strung
 * along the arms so they stay crisp at any count, a faint disc between the arms and a sparse halo.
 */
const ARMS = 2
const ARM_TURN = 2.3 * Math.PI
const ARM_START = 0.55
const ARM_REACH = 3.1
const KNOTS = 360
const KNOT_RADIUS = 0.06
const DISC_SCALE = 1.4
const BULGE_RADIUS = 0.38
const HALO_RADIUS = 2.2
const BULGE_TONE = 0.8
const DISC_TONE = 0.3
/** Slots out of a hundred: bulge, inter-arm disc, halo, knots, and the rest arms. */
const BULGE_SHARE = 10
const DISC_SHARE = 12
const HALO_SHARE = 5
const KNOT_SHARE = 14

/** Where an arm's spine is at `u` along it, 0 at the bulge and 1 at the rim. */
function spine(arm: number, u: number): readonly [number, number, number] {
  const theta = u * ARM_TURN + (arm / ARMS) * TAU
  const r = ARM_START + ARM_REACH * u
  return [r, theta, 0.09 + 0.3 * u]
}

/** A knot's place along its arm, fixed per knot so every count puts the same knots in the same spots. */
function knotAnchor(k: number): readonly [number, number] {
  const arm = k % ARMS
  const u = ((Math.floor(k / ARMS) + 0.5) / (KNOTS / ARMS)) ** 0.8
  return [arm, u]
}

function armPoint(rand: Rand, arm: number, u: number): readonly [number, number, number] {
  const [r, theta, width] = spine(arm, u)
  let offset = gaussian(rand) * width
  // The inner edge is sharp, the outer soft: a dust lane hugs the inside of a real arm.
  if (offset < 0) offset *= 0.5
  const radius = r + offset
  return [radius * Math.cos(theta), gaussian(rand) * (0.03 + 0.03 * (1 - u)), radius * Math.sin(theta)]
}

export const galaxy: Formation = (count) => {
  const knotCount = Math.round((count * KNOT_SHARE) / 100)
  let knotSeen = 0
  return build(count, (i, rand) => {
    const slot = i % 100
    if (slot < BULGE_SHARE) {
      return toned(tiltX(gaussian(rand) * BULGE_RADIUS, gaussian(rand) * BULGE_RADIUS * 0.6, gaussian(rand) * BULGE_RADIUS, GALAXY_TILT), BULGE_TONE)
    }
    if (slot < BULGE_SHARE + DISC_SHARE) {
      // An exponential disc, the smooth light between the arms.
      const r = -DISC_SCALE * Math.log(1 - rand() * 0.93)
      const a = rand() * TAU
      return toned(tiltX(r * Math.cos(a), gaussian(rand) * 0.05, r * Math.sin(a), GALAXY_TILT), DISC_TONE)
    }
    if (slot < BULGE_SHARE + DISC_SHARE + HALO_SHARE) {
      return toned(tiltX(gaussian(rand) * HALO_RADIUS, gaussian(rand) * HALO_RADIUS * 0.7, gaussian(rand) * HALO_RADIUS, GALAXY_TILT), DISC_TONE)
    }
    if (slot < BULGE_SHARE + DISC_SHARE + HALO_SHARE + KNOT_SHARE) {
      // Every knot gets the same number of particles, as a small bright cluster on the arm's spine.
      const [arm, u] = knotAnchor(Math.floor((knotSeen++ * KNOTS) / Math.max(1, knotCount)) % KNOTS)
      const [r, theta] = spine(arm, u)
      const x = r * Math.cos(theta) + gaussian(rand) * KNOT_RADIUS
      const z = r * Math.sin(theta) + gaussian(rand) * KNOT_RADIUS
      return tiltX(x, gaussian(rand) * 0.02, z, GALAXY_TILT)
    }
    const arm = slot % ARMS
    // More stars toward the middle of an arm than at its faint rim.
    const u = rand() ** 0.6
    const [x, y, z] = armPoint(rand, arm, u)
    return toned(tiltX(x, y, z, GALAXY_TILT), 0.25 * (1 - u) ** 2)
  })
}
