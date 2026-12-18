import { gaussian, mulberry32, type Rand } from './random'
import type { FormationId } from './types'

/**
 * A formation maps a particle count to packed xyz targets in stage units.
 * The camera sits about 8.5 units back, so shapes should stay within roughly ±3.
 */
export type Formation = (count: number) => Float32Array

/** How a formation turns on the stage: a unit axis in formation space and a rate in radians per second. */
export interface FormationSpin {
  axis: readonly [number, number, number]
  rate: number
}

const TAU = Math.PI * 2
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))
// One shared seed: re-selecting a shape lands every particle where it was, and tests see stable output.
const SEED = 0x9e3779b9

// Flat shapes are tilted toward the slightly elevated camera; the same angles define their spin axes below.
const SATURN_TILT = 0.45
const GALAXY_TILT = 1.0
const SUNFLOWER_TILT = -0.25

type Placer = (index: number, rand: Rand) => readonly [number, number, number]

function build(count: number, place: Placer): Float32Array {
  const out = new Float32Array(count * 3)
  const rand = mulberry32(SEED)
  for (let i = 0; i < count; i++) {
    const [x, y, z] = place(i, rand)
    out[i * 3] = x
    out[i * 3 + 1] = y
    out[i * 3 + 2] = z
  }
  return out
}

/** Rotates about the x axis. */
function tiltX(x: number, y: number, z: number, angle: number): [number, number, number] {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return [x, y * c - z * s, y * s + z * c]
}

/** Normal of a disc built in the xz plane and tilted about x by `angle`. */
const tiltedUp = (angle: number) => [0, Math.cos(angle), Math.sin(angle)] as const

/** Normal of a disc built in the xy plane (facing the camera) and tilted about x by `angle`. */
const tiltedForward = (angle: number) => [0, -Math.sin(angle), Math.cos(angle)] as const

const saturn: Formation = (count) =>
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

const galaxy: Formation = (count) =>
  build(count, (i, rand) => {
    const arm = i % 3
    // sqrt keeps the core dense; the arms fan out and get fuzzier toward the rim.
    const t = Math.sqrt(rand())
    const r = 0.15 + 2.9 * t
    const spread = 0.35 * (1 - 0.6 * t)
    const angle = (arm / 3) * TAU + t * 4.2 + gaussian(rand) * spread
    const thickness = gaussian(rand) * (0.05 + 0.12 * (1 - t))
    return tiltX(r * Math.cos(angle), thickness, r * Math.sin(angle), GALAXY_TILT)
  })

const helix: Formation = (count) =>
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

const tunnel: Formation = (count) =>
  build(count, (i, rand) => {
    const streaks = 14
    const z = (rand() - 0.5) * 9
    const radius = 1.5 + gaussian(rand) * 0.05
    // Streaks twist with depth so the tube reads as a vortex rather than a static pipe.
    const angle = ((i % streaks) / streaks) * TAU + z * 0.55 + gaussian(rand) * 0.06
    return [radius * Math.cos(angle), radius * Math.sin(angle), z]
  })

const heart: Formation = (count) =>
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

const sunflower: Formation = (count) =>
  build(count, (i, rand) => {
    // Vogel's model: golden-angle spiral with sqrt radius gives an even seed head.
    const r = 2.7 * Math.sqrt((i + 0.5) / count)
    const a = i * GOLDEN_ANGLE
    const bowl = -0.5 * (r / 2.7) ** 2
    return tiltX(r * Math.cos(a), r * Math.sin(a) + gaussian(rand) * 0.01, bowl, SUNFLOWER_TILT)
  })

const swarm: Formation = (count) =>
  build(count, (_, rand) => [gaussian(rand) * 0.9, gaussian(rand) * 0.6, gaussian(rand) * 0.9])

export const formations: Record<FormationId, Formation> = {
  saturn,
  galaxy,
  helix,
  tunnel,
  heart,
  sunflower,
  swarm,
}

/** Each shape turns about its own natural axis, slowly enough to read as motion rather than spin. */
export const FORMATION_SPIN: Record<FormationId, FormationSpin> = {
  saturn: { axis: tiltedUp(SATURN_TILT), rate: 0.12 },
  galaxy: { axis: tiltedUp(GALAXY_TILT), rate: 0.08 },
  helix: { axis: [0, 1, 0], rate: 0.3 },
  tunnel: { axis: [0, 0, 1], rate: 0.2 },
  heart: { axis: [0, 1, 0], rate: 0 },
  sunflower: { axis: tiltedForward(SUNFLOWER_TILT), rate: 0.06 },
  swarm: { axis: [0, 1, 0], rate: 0.05 },
}
