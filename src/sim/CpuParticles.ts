import { mulberry32 } from './random'

export interface StepParams {
  /** Time multiplier: 2 runs the whole field twice as fast. 1 is the reference pace. */
  speed: number
  /** Amplitude of the organic per-particle drift. 0 makes the motion fully deterministic. */
  wander: number
}

const STIFFNESS = 6 // 1/s², spring pull toward the target
const DAMPING = 3.5 // 1/s, a little under critical so arrivals overshoot softly
const ALPHA = DAMPING / 2
// Damped angular frequency; STIFFNESS > ALPHA² keeps the closed form real (under-damped).
const OMEGA = Math.sqrt(STIFFNESS - ALPHA * ALPHA)
const DRIFT_ACCEL = 0.35 // gentle enough to read as breathing, not shimmer
const SCATTER_RADIUS = 7

/** rAF pauses while a tab is hidden; without a cap the first frame back would integrate seconds at once. */
export const MAX_DT = 1 / 20

/**
 * Spring-to-target integrator over flat xyz buffers.
 * The spring is advanced with its closed-form solution, so a particle ends up in the same place
 * whether the frame rate is 30 or 144; only the small drift term is integrated numerically.
 */
export class CpuParticles {
  readonly count: number
  readonly positions: Float32Array
  readonly velocities: Float32Array
  private targets: Float32Array
  private readonly phases: Float32Array
  private time = 0

  constructor(count: number, targets: Float32Array, initial?: Float32Array) {
    if (targets.length !== count * 3) throw new Error(`targets must hold ${count * 3} floats`)
    this.count = count
    this.targets = targets
    this.positions = initial ? Float32Array.from(initial) : scatter(count)
    this.velocities = new Float32Array(count * 3)
    // A per-particle phase keeps the drift from moving the whole cloud in lockstep.
    this.phases = new Float32Array(count)
    const rand = mulberry32(42)
    for (let i = 0; i < count; i++) this.phases[i] = rand() * Math.PI * 2
  }

  setTargets(targets: Float32Array): void {
    if (targets.length !== this.count * 3) throw new Error(`targets must hold ${this.count * 3} floats`)
    this.targets = targets
  }

  step(rawDt: number, { speed, wander }: StepParams): void {
    const dt = Math.min(Math.max(rawDt, 0), MAX_DT) * speed
    this.time += dt

    // Exact state transition of the damped spring over dt; the same four coefficients serve every particle.
    const decay = Math.exp(-ALPHA * dt)
    const cos = Math.cos(OMEGA * dt)
    const sin = Math.sin(OMEGA * dt) / OMEGA
    const pp = decay * (cos + ALPHA * sin)
    const pv = decay * sin
    const vp = -decay * STIFFNESS * sin
    const vv = decay * (cos - ALPHA * sin)

    const kick = wander * DRIFT_ACCEL * dt
    const t = this.time
    const p = this.positions
    const v = this.velocities
    const target = this.targets
    const phases = this.phases

    for (let i = 0, j = 0; i < this.count; i++, j += 3) {
      const phase = phases[i]
      // Drift is a small velocity nudge that the spring damps out again.
      const kx = v[j] + Math.sin(t * 1.3 + phase) * kick
      const ky = v[j + 1] + Math.sin(t * 1.7 + phase * 2.1) * kick
      const kz = v[j + 2] + Math.cos(t * 1.1 + phase * 0.7) * kick
      const dx = p[j] - target[j]
      const dy = p[j + 1] - target[j + 1]
      const dz = p[j + 2] - target[j + 2]
      p[j] = target[j] + pp * dx + pv * kx
      p[j + 1] = target[j + 1] + pp * dy + pv * ky
      p[j + 2] = target[j + 2] + pp * dz + pv * kz
      v[j] = vp * dx + vv * kx
      v[j + 1] = vp * dy + vv * ky
      v[j + 2] = vp * dz + vv * kz
    }
  }
}

/** Random points on a shell well outside the stage, so a fresh field visibly assembles. */
function scatter(count: number): Float32Array {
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
