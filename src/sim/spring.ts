import { mulberry32 } from './random'

export const STIFFNESS = 6 // 1/s², spring pull toward the target
export const DAMPING = 3.5 // 1/s, a little under critical so arrivals overshoot softly
const ALPHA = DAMPING / 2
// Damped angular frequency; STIFFNESS > ALPHA² keeps the closed form real (under-damped).
const OMEGA = Math.sqrt(STIFFNESS - ALPHA * ALPHA)
/** The breathing drift's middle frequency, rad/s; the three kicks run at 1.1, 1.3 and 1.7. */
const DRIFT_FREQUENCY = 1.3
/** The driven spring's gain at that frequency: acceleration per unit of steady-state amplitude. */
const DRIFT_RESPONSE = Math.hypot(STIFFNESS - DRIFT_FREQUENCY ** 2, DAMPING * DRIFT_FREQUENCY)
/** The drift acceleration that breathes a particle about `amplitude` units around its target. */
export const driftAccel = (amplitude: number): number => amplitude * DRIFT_RESPONSE
export const SCATTER_RADIUS = 7

/** rAF pauses while a tab is hidden; without a cap the first frame back would integrate seconds at once. */
export const MAX_DT = 1 / 20

/** Exact state transition of the damped spring over dt: p' = target + pp·d + pv·v, v' = vp·d + vv·v with d = p − target. */
export interface SpringCoefficients {
  pp: number
  pv: number
  vp: number
  vv: number
}

/** The same four numbers serve every particle, on the CPU and as a uniform on the GPU. */
export function springCoefficients(dt: number): SpringCoefficients {
  const decay = Math.exp(-ALPHA * dt)
  const cos = Math.cos(OMEGA * dt)
  const sin = Math.sin(OMEGA * dt) / OMEGA
  return { pp: decay * (cos + ALPHA * sin), pv: decay * sin, vp: -decay * STIFFNESS * sin, vv: decay * (cos - ALPHA * sin) }
}

/** Random points on a shell well outside the stage, so a fresh field visibly assembles. */
export function scatter(count: number): Float32Array {
  const out = new Float32Array(count * 3)
  const rand = mulberry32(7)
  for (let i = 0; i < count; i++) {
    const theta = rand() * Math.PI * 2
    const phi = Math.acos(2 * rand() - 1)
    out[i * 3] = SCATTER_RADIUS * Math.sin(phi) * Math.cos(theta)
    out[i * 3 + 1] = SCATTER_RADIUS * Math.cos(phi)
    out[i * 3 + 2] = SCATTER_RADIUS * Math.sin(phi) * Math.sin(theta)
  }
  return out
}

/** Per-particle phase for the drift, so the cloud does not breathe in lockstep. */
export function phases(count: number): Float32Array {
  const out = new Float32Array(count)
  const rand = mulberry32(42)
  for (let i = 0; i < count; i++) out[i] = rand() * Math.PI * 2
  return out
}

/** Grey per-particle multipliers: many dim, a few bright, so the field has depth instead of a flat glow. */
export function brightness(count: number): Float32Array {
  const out = new Float32Array(count)
  const rand = mulberry32(99)
  for (let i = 0; i < count; i++) out[i] = 0.35 + 0.65 * rand() ** 2
  return out
}
