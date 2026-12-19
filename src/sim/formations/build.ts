import { mulberry32, type Rand } from '../random'

/**
 * A formation maps a particle count to packed xyz targets in stage units, plus a tone per particle
 * (0 draws the base colour, 1 its accent, so a shape can carry two colours from one setting) and a
 * spin per particle (1 follows the formation's turn, 0 stays put, for parts lit by a fixed sun).
 * The camera sits about 8.5 units back, so shapes should stay within roughly ±3.
 */
export interface Shape {
  positions: Float32Array
  tones: Float32Array
  spins: Float32Array
}

export type Formation = (count: number) => Shape

export const TAU = Math.PI * 2
export const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))
// One shared seed: re-selecting a shape lands every particle where it was, and tests see stable output.
const SEED = 0x9e3779b9

export type Point = readonly [number, number, number]
export type TonedPoint = readonly [number, number, number, number]
export type PinnedPoint = readonly [number, number, number, number, number]
export type Placer = (index: number, rand: Rand) => Point | TonedPoint | PinnedPoint

export function build(count: number, place: Placer): Shape {
  const positions = new Float32Array(count * 3)
  const tones = new Float32Array(count)
  const spins = new Float32Array(count)
  const rand = mulberry32(SEED)
  for (let i = 0; i < count; i++) {
    const point = place(i, rand)
    positions[i * 3] = point[0]
    positions[i * 3 + 1] = point[1]
    positions[i * 3 + 2] = point[2]
    tones[i] = point[3] ?? 0
    spins[i] = point[4] ?? 1
  }
  return { positions, tones, spins }
}

/** A point with its tone. */
export const toned = (point: Point, tone: number): TonedPoint => [point[0], point[1], point[2], tone]

/** A point with its tone that does not turn with the formation. */
export const pinned = (point: Point, tone: number): PinnedPoint => [point[0], point[1], point[2], tone, 0]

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
