import type { SimInputs } from './gestureUniforms'

// Field strengths are accelerations in stage units per second squared. The spring pulls back with
// STIFFNESS × distance, so a field of about 10 displaces particles by a unit or two: visible, not chaotic.
export const ATTRACT_STRENGTH = 12
export const ATTRACT_RANGE = 4
export const QI_STRENGTH = 10
export const QI_SWIRL = 4
export const QI_RANGE = 4
export const SPIRAL_STRENGTH = 14
export const SPIRAL_PULL = 3
export const SPIRAL_RANGE = 5
export const CLOUDS_GAIN = 1
export const PUSH_STRENGTH = 40
export const PUSH_THICKNESS = 1.2
export const PUSH_SPEED = 12 // stage units per second the wave front travels toward the camera
export const PUSH_START = -7 // where the front appears, behind the field
export const PUSH_END = 10 // past the camera; the wave is spent
/** Below this distance a field stops growing, so particles on top of a hand are not flung. */
export const NEAR = 0.2

export interface Vec3 {
  x: number
  y: number
  z: number
}

export const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/** 1 up close, 0 beyond `range`; the GPU uses the same expression. */
export const falloff = (distance: number, range: number): number => 1 - smoothstep(0.5, range, distance)

/**
 * The gesture force fields at one point, summed into `out`. Mirrors the TSL compute shader step for step;
 * keep the two in sync. Gates are already eased, so a field fades in and out rather than popping.
 */
export function accelerationAt(p: Vec3, inputs: SimInputs, out: Vec3): Vec3 {
  out.x = 0
  out.y = 0
  out.z = 0
  const { gates } = inputs

  if (gates.attract > 0) {
    const h = inputs.attractHand
    const dx = h.x - p.x
    const dy = h.y - p.y
    const dz = h.z - p.z
    const dist = Math.max(Math.hypot(dx, dy, dz), NEAR)
    const k = (ATTRACT_STRENGTH * gates.attract * falloff(dist, ATTRACT_RANGE)) / dist
    out.x += dx * k
    out.y += dy * k
    out.z += dz * k
  }

  if (gates.qiBall > 0) {
    const m = inputs.midpoint
    const dx = m.x - p.x
    const dy = m.y - p.y
    const dz = m.z - p.z
    const dist = Math.max(Math.hypot(dx, dy, dz), NEAR)
    const pull = (QI_STRENGTH * gates.qiBall) / dist
    // Swirl about the axis through the midpoint toward the camera.
    const rxy = Math.max(Math.hypot(dx, dy), NEAR)
    const swirl = (QI_SWIRL * gates.qiBall * falloff(dist, QI_RANGE)) / rxy
    out.x += dx * pull + dy * swirl
    out.y += dy * pull - dx * swirl
    out.z += dz * pull
  }

  if (gates.spiral > 0) {
    const h = inputs.spiralHand
    const rx = p.x - h.x
    const ry = p.y - h.y
    const rxy = Math.max(Math.hypot(rx, ry), NEAR)
    const fall = falloff(rxy, SPIRAL_RANGE) * gates.spiral
    // Tangential acceleration plus a mild inward pull makes a vortex rather than a ring.
    out.x += (-ry * SPIRAL_STRENGTH - rx * SPIRAL_PULL) * (fall / rxy)
    out.y += (rx * SPIRAL_STRENGTH - ry * SPIRAL_PULL) * (fall / rxy)
  }

  if (gates.clouds > 0) {
    out.x += inputs.drift.x * CLOUDS_GAIN * gates.clouds
    out.y += inputs.drift.y * CLOUDS_GAIN * gates.clouds
    out.z += inputs.drift.z * CLOUDS_GAIN * gates.clouds
  }

  if (gates.push > 0 && inputs.pushFront !== null) {
    const dz = (p.z - inputs.pushFront) / PUSH_THICKNESS
    const near = Math.exp(-dz * dz) * PUSH_STRENGTH * gates.push
    out.x += p.x * 0.3 * near
    out.y += p.y * 0.3 * near
    out.z += near
  }

  return out
}
