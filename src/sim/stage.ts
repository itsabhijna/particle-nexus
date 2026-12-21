import type { GestureState } from '../gestures/types'
import type { Raster } from './formations'
import type { Landmark } from '../tracking/types'
import type { ParticleSettings } from './types'

export type StageMode = 'gpu' | 'cpu'

export interface CountRange {
  min: number
  max: number
  step: number
  default: number
}

export const GPU_COUNTS: CountRange = { min: 10_000, max: 1_000_000, step: 10_000, default: 500_000 }
/** The CPU integrator is comfortable to about 20k on a laptop. */
export const CPU_COUNTS: CountRange = { min: 1_000, max: 20_000, step: 1_000, default: 10_000 }

/** What the UI talks to. Both backends implement it; the UI never knows which one it got. */
export interface ParticleStage {
  readonly mode: StageMode
  readonly counts: CountRange
  /** Rendered frames per second, smoothed. */
  readonly renderFps: number
  setSettings(next: ParticleSettings): void
  /** The one per-frame input from the gesture layer. The stage never sees hands any other way. */
  setGestureState(state: GestureState): void
  /** Live face landmarks for the face formation, or null when there is no face. */
  setFaceLandmarks(landmarks: Landmark[] | null): void
  /** The picture the custom formation takes the shape of, or null for its empty frame. */
  setRaster(raster: Raster | null): void
  start(): void
  dispose(): void
}

export const clampCount = (count: number, range: CountRange): number =>
  Math.min(range.max, Math.max(range.min, Math.round(count / range.step) * range.step))

/** Picks the GPU stage when WebGPU is available and initialises, otherwise the WebGL fallback. */
export async function createStage(host: HTMLElement, settings: ParticleSettings): Promise<ParticleStage> {
  if (await hasWebGPU()) {
    try {
      const { GpuParticleSim } = await import('./ParticleSim')
      return await GpuParticleSim.create(host, settings)
    } catch (error) {
      console.warn('[stage] WebGPU is available but the GPU stage failed to start; using the fallback', error)
    }
  }
  const { CpuParticleSim } = await import('./CpuParticleSim')
  return new CpuParticleSim(host, settings)
}

interface GpuLike {
  requestAdapter(): Promise<unknown | null>
}

async function hasWebGPU(): Promise<boolean> {
  const gpu = (navigator as Navigator & { gpu?: GpuLike }).gpu
  if (!gpu) return false
  try {
    return (await gpu.requestAdapter()) !== null
  } catch {
    return false
  }
}
