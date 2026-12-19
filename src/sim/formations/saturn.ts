import { gaussian, type Rand } from '../random'
import { build, SATURN_TILT, TAU, tiltX, toned, type Formation } from './build'

/*
 * Saturn as structure the particles fill in. The planet is a surface, not a volume: a sphere's
 * skin foreshortens into a bright limb on its own, latitude bands follow its curve, and the poles
 * thin out, so it reads as a globe at 10k particles and at a million. The rings carry the real
 * divisions, which is what makes them Saturn's rather than a disc. A storm and two moons give the
 * slow spin something to show.
 */
const PLANET_RADIUS = 1.25
const FLATTENING = 0.92
/** Cloud bands pole to pole; every other one is the paler, sparser kind. */
const BAND_COUNT = 11
const BAND_TONE = 0.6
/** The rings' shadow on the globe: a dark belt in the southern hemisphere, in radians of latitude. */
const SHADOW_LATITUDE: readonly [number, number] = [-0.5, -0.32]
const SHADOW_DEPTH = 0.3
const STORM_LATITUDE = 0.35
const STORM_RADIUS = 0.13
const RING_THICKNESS = 0.006
/** Inner radius, outer radius and relative density, in planet radii, inside out. */
const RINGS: ReadonlyArray<readonly [number, number, number]> = [
  [1.22, 1.52, 0.35], // C ring, translucent
  [1.52, 1.95, 1.0], // B ring, the bright one
  [2.03, 2.27, 0.7], // A ring, past the Cassini division
  [2.29, 2.36, 0.7], // A ring beyond the Encke gap
  [2.42, 2.45, 0.5], // F ring, a thread
]
/** The rings are a cream of the planet's colour (the accent, a tint), the C ring a little less pale. */
const RING_TONES = [0.8, 1, 1, 1, 1]
const STORM_TONE = 1
const MOON_TONE = 1
const MOONS: ReadonlyArray<readonly [number, number]> = [
  [1.99, 0.0], // in the Cassini division
  [2.62, 2.4], // a shepherd outside the F ring
]
const PLANET_SHARE = 56
const RING_SHARE = 42

// Rings are sampled by area so a wide ring is not denser than a narrow one of the same weight.
const ringWeights = RINGS.map(([r0, r1, density]) => density * (r1 * r1 - r0 * r0))
const ringTotal = ringWeights.reduce((sum, w) => sum + w, 0)

function ringSample(rand: Rand): readonly [number, number] {
  let pick = rand() * ringTotal
  let index = 0
  while (index < RINGS.length - 1 && pick > ringWeights[index]) pick -= ringWeights[index++]
  const [r0, r1] = RINGS[index]
  return [PLANET_RADIUS * Math.sqrt(r0 * r0 + rand() * (r1 * r1 - r0 * r0)), RING_TONES[index]]
}

/** Which cloud band a latitude falls in, counted from the south pole. */
const bandAt = (latitude: number): number => Math.floor(((latitude + Math.PI / 2) / Math.PI) * BAND_COUNT)

/** How crowded the surface is at a latitude: the paler bands are sparser, the poles thin out, the ring shadow is dark. */
function surfaceWeight(latitude: number): number {
  const band = bandAt(latitude) % 2 ? 0.7 : 1
  const poles = 0.45 + 0.55 * Math.cos(latitude)
  const shadow = latitude > SHADOW_LATITUDE[0] && latitude < SHADOW_LATITUDE[1] ? SHADOW_DEPTH : 1
  return band * poles * shadow
}

function planetPoint(rand: Rand): readonly [number, number, number, number] {
  for (;;) {
    const y = 2 * rand() - 1
    const latitude = Math.asin(y)
    if (rand() > surfaceWeight(latitude)) continue
    const ring = Math.sqrt(1 - y * y)
    const theta = rand() * TAU
    const tone = bandAt(latitude) % 2 ? BAND_TONE : 0
    return [PLANET_RADIUS * ring * Math.cos(theta), PLANET_RADIUS * FLATTENING * y, PLANET_RADIUS * ring * Math.sin(theta), tone]
  }
}

export const saturn: Formation = (count) =>
  build(count, (i, rand) => {
    const slot = i % 100
    if (slot < PLANET_SHARE) {
      if (slot === 0) {
        // The storm: a dense oval on the surface that turns with the planet.
        const lat = STORM_LATITUDE + gaussian(rand) * STORM_RADIUS * 0.5
        const lon = gaussian(rand) * STORM_RADIUS
        const ring = Math.cos(lat)
        return toned(tiltX(PLANET_RADIUS * ring * Math.cos(lon), PLANET_RADIUS * FLATTENING * Math.sin(lat), PLANET_RADIUS * ring * Math.sin(lon), SATURN_TILT), STORM_TONE)
      }
      const [x, y, z, tone] = planetPoint(rand)
      return toned(tiltX(x, y, z, SATURN_TILT), tone)
    }
    if (slot < PLANET_SHARE + RING_SHARE) {
      // Fine ringlets ripple the two main rings; the gaps between the table's rows stay empty.
      let [r, tone] = ringSample(rand)
      while (r > 1.5 * PLANET_RADIUS && r < 2.4 * PLANET_RADIUS && rand() > 0.75 + 0.25 * Math.sin((r / PLANET_RADIUS) * 90)) [r, tone] = ringSample(rand)
      const a = rand() * TAU
      return toned(tiltX(r * Math.cos(a), gaussian(rand) * RING_THICKNESS, r * Math.sin(a), SATURN_TILT), tone)
    }
    const [orbitRadii, phase] = MOONS[slot % MOONS.length]
    const orbit = orbitRadii * PLANET_RADIUS
    const spread = 0.025
    return toned(tiltX(orbit * Math.cos(phase) + gaussian(rand) * spread, gaussian(rand) * spread, orbit * Math.sin(phase) + gaussian(rand) * spread, SATURN_TILT), MOON_TONE)
  })
