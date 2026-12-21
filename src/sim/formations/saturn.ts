import { gaussian, type Rand } from '../random'
import { build, pinned, SATURN_TILT, TAU, tiltX, toned, type Formation, type Point } from './build'

/*
 * Saturn as structure the particles fill in, under one fixed sun. The globe and the rings do not
 * turn with the formation: a banded globe and a smooth ring look the same turned, and holding them
 * still lets the light stay put, so there is a day side and a night side, the planet's shadow
 * across the rings behind it and the rings' shadow across the globe. The moons orbit, so the spin
 * still shows. A particle field cannot occlude, but a dark night side and an emptied shadow do
 * most of what occlusion would.
 */
const PLANET_RADIUS = 1.25
const FLATTENING = 0.92
/** Cloud bands pole to pole; every other one is the paler, sparser kind. */
const BAND_COUNT = 11
const BAND_TONE = 0.6
/** The sun, in stage space: in front of the stage, up and to the right. */
const LIGHT = unit(0.45, 0.6, 1)
/** Density on the night side relative to the point under the sun. */
const NIGHT = 0.06
const TERMINATOR_SOFTNESS = 1.6
/** How much of the light survives in a shadow, on the globe and on the rings. */
const SHADOW_DEPTH = 0.2
const RING_SHADOW_DEPTH = 0.08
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
const MOON_TONE = 1
const MOONS: ReadonlyArray<readonly [number, number]> = [
  [1.99, 0.0], // in the Cassini division
  [2.62, 2.4], // a shepherd outside the F ring
]
const PLANET_SHARE = 56
const RING_SHARE = 42

/** The ring plane's normal in stage space, the formation's own axis. */
const AXIS = tiltX(0, 1, 0, SATURN_TILT)
const RING_INNER = RINGS[0][0] * PLANET_RADIUS
const RING_OUTER = RINGS[RINGS.length - 1][1] * PLANET_RADIUS

function unit(x: number, y: number, z: number): Point {
  const length = Math.hypot(x, y, z)
  return [x / length, y / length, z / length]
}

const dot = (a: Point, b: Point): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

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

/** True where the rings stand between a point on the globe and the sun. */
function inRingShadow(point: Point): boolean {
  const toward = dot(LIGHT, AXIS)
  if (Math.abs(toward) < 1e-6) return false
  const t = -dot(point, AXIS) / toward
  if (t <= 0) return false
  const hit: Point = [point[0] + LIGHT[0] * t, point[1] + LIGHT[1] * t, point[2] + LIGHT[2] * t]
  const radius = Math.hypot(hit[0], hit[1], hit[2])
  return radius >= RING_INNER && radius <= RING_OUTER
}

/** True where the planet stands between a point on the rings and the sun. */
function inPlanetShadow(point: Point): boolean {
  const along = dot(point, LIGHT)
  if (along >= 0) return false
  const px = point[0] - LIGHT[0] * along
  const py = point[1] - LIGHT[1] * along
  const pz = point[2] - LIGHT[2] * along
  return Math.hypot(px, py, pz) < PLANET_RADIUS
}

/** A point on the globe, drawn as often as the sun and the clouds make it bright. */
function planetPoint(rand: Rand): readonly [Point, number] {
  for (;;) {
    const y = 2 * rand() - 1
    const latitude = Math.asin(y)
    const ring = Math.sqrt(1 - y * y)
    const theta = rand() * TAU
    const normal = tiltX(ring * Math.cos(theta), y, ring * Math.sin(theta), SATURN_TILT)
    const point = tiltX(PLANET_RADIUS * ring * Math.cos(theta), PLANET_RADIUS * FLATTENING * y, PLANET_RADIUS * ring * Math.sin(theta), SATURN_TILT)
    const lit = NIGHT + (1 - NIGHT) * Math.max(0, dot(normal, LIGHT)) ** TERMINATOR_SOFTNESS
    const band = bandAt(latitude) % 2 ? 0.7 : 1
    const poles = 0.45 + 0.55 * Math.cos(latitude)
    const shadow = inRingShadow(point) ? SHADOW_DEPTH : 1
    if (rand() > lit * band * poles * shadow) continue
    return [point, bandAt(latitude) % 2 ? BAND_TONE : 0]
  }
}

export const saturn: Formation = (count) =>
  build(count, (i, rand) => {
    const slot = i % 100
    if (slot < PLANET_SHARE) {
      const [point, tone] = planetPoint(rand)
      return pinned(point, tone)
    }
    if (slot < PLANET_SHARE + RING_SHARE) {
      for (;;) {
        // Fine ringlets ripple the two main rings; the gaps between the table's rows stay empty.
        let [r, tone] = ringSample(rand)
        while (r > 1.5 * PLANET_RADIUS && r < 2.4 * PLANET_RADIUS && rand() > 0.75 + 0.25 * Math.sin((r / PLANET_RADIUS) * 90)) [r, tone] = ringSample(rand)
        const a = rand() * TAU
        const point = tiltX(r * Math.cos(a), gaussian(rand) * RING_THICKNESS, r * Math.sin(a), SATURN_TILT)
        if (inPlanetShadow(point) && rand() > RING_SHADOW_DEPTH) continue
        return pinned(point, tone)
      }
    }
    const [orbitRadii, phase] = MOONS[slot % MOONS.length]
    const orbit = orbitRadii * PLANET_RADIUS
    const spread = 0.025
    return toned(tiltX(orbit * Math.cos(phase) + gaussian(rand) * spread, gaussian(rand) * spread, orbit * Math.sin(phase) + gaussian(rand) * spread, SATURN_TILT), MOON_TONE)
  })
