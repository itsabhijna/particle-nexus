import { accelerationAt, type Vec3 } from './forces'
import type { SimInputs } from './gestureUniforms'
import { MAX_DT, phases, scatter, springCoefficients } from './spring'

export { MAX_DT } from './spring'

export interface StepParams {
  /** Time multiplier: 2 runs the whole field twice as fast. 1 is the reference pace. */
  speed: number
  /** Breathing drift acceleration, stage units per second squared. 0 makes the motion fully deterministic. */
  drift: number
  /** Gesture force fields; omit for a field that only breathes. */
  inputs?: SimInputs
  /** Column-major 3×3 rotation applied to every target, the formation's spin. */
  rotation?: ArrayLike<number>
  /** Per particle, 0 keeps it out of the rotation; every particle turns when omitted. */
  spins?: Float32Array
}

/**
 * Spring-to-target integrator over flat xyz buffers, the WebGL fallback and the reference for the shader.
 * The spring is advanced with its closed-form solution, so a particle ends up in the same place
 * whether the frame rate is 30 or 144; only the small drift and the force kicks are integrated numerically.
 */
export class CpuParticles {
  readonly count: number
  readonly positions: Float32Array
  readonly velocities: Float32Array
  private targets: Float32Array
  private readonly phases: Float32Array
  private time = 0
  private readonly point: Vec3 = { x: 0, y: 0, z: 0 }
  private readonly force: Vec3 = { x: 0, y: 0, z: 0 }

  constructor(count: number, targets: Float32Array, initial?: Float32Array) {
    if (targets.length !== count * 3) throw new Error(`targets must hold ${count * 3} floats`)
    this.count = count
    this.targets = targets
    this.positions = initial ? Float32Array.from(initial) : scatter(count)
    this.velocities = new Float32Array(count * 3)
    this.phases = phases(count)
  }

  setTargets(targets: Float32Array): void {
    if (targets.length !== this.count * 3) throw new Error(`targets must hold ${this.count * 3} floats`)
    this.targets = targets
  }

  step(rawDt: number, { speed, drift, inputs, rotation, spins }: StepParams): void {
    const dt = Math.min(Math.max(rawDt, 0), MAX_DT) * speed
    this.time += dt
    const { pp, pv, vp, vv } = springCoefficients(dt)
    const kick = drift * dt
    const t = this.time
    const p = this.positions
    const v = this.velocities
    const target = this.targets
    const ph = this.phases
    const r = rotation
    const point = this.point
    const force = this.force

    for (let i = 0, j = 0; i < this.count; i++, j += 3) {
      let tx = target[j]
      let ty = target[j + 1]
      let tz = target[j + 2]
      if (r && (!spins || spins[i] > 0)) {
        const x = tx
        const y = ty
        const z = tz
        tx = r[0] * x + r[3] * y + r[6] * z
        ty = r[1] * x + r[4] * y + r[7] * z
        tz = r[2] * x + r[5] * y + r[8] * z
      }

      let ax = 0
      let ay = 0
      let az = 0
      if (inputs) {
        point.x = p[j]
        point.y = p[j + 1]
        point.z = p[j + 2]
        accelerationAt(point, inputs, force)
        ax = force.x
        ay = force.y
        az = force.z
      }

      // Drift and forces are velocity nudges that the spring damps out again.
      const phase = ph[i]
      const kx = v[j] + Math.sin(t * 1.3 + phase) * kick + ax * dt
      const ky = v[j + 1] + Math.sin(t * 1.7 + phase * 2.1) * kick + ay * dt
      const kz = v[j + 2] + Math.cos(t * 1.1 + phase * 0.7) * kick + az * dt
      const dx = p[j] - tx
      const dy = p[j + 1] - ty
      const dz = p[j + 2] - tz
      p[j] = tx + pp * dx + pv * kx
      p[j + 1] = ty + pp * dy + pv * ky
      p[j + 2] = tz + pp * dz + pv * kz
      v[j] = vp * dx + vv * kx
      v[j + 1] = vp * dy + vv * ky
      v[j + 2] = vp * dz + vv * kz
    }
  }
}
