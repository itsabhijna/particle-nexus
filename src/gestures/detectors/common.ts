import type { HandInfo, Vector3 } from '../../features/types'

/** Hands slower than this read as still; stillness falls to zero at this speed, metres per second. */
export const STILL_SPEED = 0.3
/** Two-hand detectors want both hands in at least this many of the window's frames. */
export const MIN_PAIR_FRAMES = 8
/** One-hand detectors want the hand in at least this many frames. */
export const MIN_HAND_FRAMES = 10

export const clamp01 = (value: number): number => Math.min(1, Math.max(0, value))

/** 0 at or below `from`, 1 at or above `to`, linear in between. */
export const ramp = (value: number, from: number, to: number): number => clamp01((value - from) / (to - from))

export const mean = (values: readonly number[]): number =>
  values.length === 0 ? 0 : values.reduce((sum, v) => sum + v, 0) / values.length

export const dot = (a: Vector3, b: Vector3): number => a.x * b.x + a.y * b.y + a.z * b.z

export const speedOf = (hand: HandInfo): number => Math.hypot(hand.velocity.x, hand.velocity.y, hand.velocity.z)

export const stillness = (hand: HandInfo): number => 1 - ramp(speedOf(hand), 0, STILL_SPEED)

/** Screen-space distance between two palm centres. */
export const palmDistance = (a: HandInfo, b: HandInfo): number => Math.hypot(a.x - b.x, a.y - b.y)
