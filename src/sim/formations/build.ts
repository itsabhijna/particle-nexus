import { mulberry32, type Rand } from '../random'

/**
 * A formation maps a particle count to packed xyz targets in stage units.
 * The camera sits about 8.5 units back, so shapes should stay within roughly ±3.
 */
export type Formation = (count: number) => Float32Array

export const TAU = Math.PI * 2
export const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))
// One shared seed: re-selecting a shape lands every particle where it was, and tests see stable output.
const SEED = 0x9e3779b9

export type Placer = (index: number, rand: Rand) => readonly [number, number, number]

export function build(count: number, place: Placer): Float32Array {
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
export function tiltX(x: number, y: number, z: number, angle: number): [number, number, number] {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return [x, y * c - z * s, y * s + z * c]
}

// Flat shapes are tilted toward the slightly elevated camera; the same angles define their spin axes.
export const SATURN_TILT = 0.45
export const GALAXY_TILT = 1.0
export const SUNFLOWER_TILT = -0.25
