import type { Vector3 } from './types'

export const sub = (a: Vector3, b: Vector3): Vector3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })

export const cross = (a: Vector3, b: Vector3): Vector3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
})

export const length = (a: Vector3): number => Math.hypot(a.x, a.y, a.z)

export const dist = (a: Vector3, b: Vector3): number => length(sub(a, b))

export function normalize(a: Vector3): Vector3 {
  const l = length(a)
  return l > 0 ? { x: a.x / l, y: a.y / l, z: a.z / l } : { x: 0, y: 0, z: 0 }
}
