import type { Landmark } from '../../tracking/types'
import type { Vec3 } from '../forces'
import type { Viewport } from '../gestureUniforms'
import { gaussian } from '../random'
import { build, TAU, type Formation } from './build'
import { FACE_CONTOURS, type Connection, type FaceContour } from './faceContours'

export const FACE_LANDMARK_COUNT = 478
/** The face is drawn larger than life so it fills the stage the way the other formations do. */
export const FACE_SCALE = 1.4

/** Particle budget weight per contour, multiplied by the contour's segment count. */
export const CONTOUR_WEIGHTS: Record<FaceContour, number> = {
  oval: 1,
  lips: 1,
  leftEye: 0.8,
  rightEye: 0.8,
  leftEyebrow: 0.6,
  rightEyebrow: 0.6,
  leftIris: 0.3,
  rightIris: 0.3,
}

export interface FacePath {
  contour: FaceContour
  indices: number[]
}

/** Chains [start, end] pairs into ordered index paths; a new path starts wherever the chain breaks. */
export function chainConnections(connections: readonly Connection[]): number[][] {
  const paths: number[][] = []
  let current: number[] = []
  for (const [start, end] of connections) {
    if (current.length > 0 && current[current.length - 1] === start) {
      current.push(end)
    } else {
      if (current.length > 0) paths.push(current)
      current = [start, end]
    }
  }
  if (current.length > 0) paths.push(current)
  return paths
}

export function facePaths(): FacePath[] {
  return (Object.keys(FACE_CONTOURS) as FaceContour[]).flatMap((contour) =>
    chainConnections(FACE_CONTOURS[contour]).map((indices) => ({ contour, indices })),
  )
}

/** Particles per path, proportional to weighted segment count and summing exactly to `count`. */
export function budgetPaths(count: number, paths: FacePath[]): number[] {
  const weights = paths.map((path) => (path.indices.length - 1) * CONTOUR_WEIGHTS[path.contour])
  const total = weights.reduce((sum, w) => sum + w, 0)
  const exact = weights.map((w) => (count * w) / total)
  const budgets = exact.map(Math.floor)
  let remainder = count - budgets.reduce((sum, v) => sum + v, 0)
  // Largest remainder first, so rounding never changes the total.
  const byRemainder = exact.map((v, i) => [v - budgets[i], i] as const).sort((a, b) => b[0] - a[0])
  for (const [, i] of byRemainder) {
    if (remainder <= 0) break
    budgets[i] += 1
    remainder -= 1
  }
  return budgets
}

/**
 * One slot per particle: the landmark index at its segment's start, at its end, and the fraction
 * between them. Particles are spread evenly along each path by segment, so a path's budget is all
 * that decides its density.
 */
export function assignFaceSlots(count: number, paths: FacePath[] = facePaths()): Float32Array {
  const slots = new Float32Array(count * 3)
  const budgets = budgetPaths(count, paths)
  let i = 0
  paths.forEach((path, p) => {
    const segments = path.indices.length - 1
    const n = budgets[p]
    for (let k = 0; k < n; k++) {
      const along = ((k + 0.5) / n) * segments
      const segment = Math.min(segments - 1, Math.floor(along))
      slots[i * 3] = path.indices[segment]
      slots[i * 3 + 1] = path.indices[segment + 1]
      slots[i * 3 + 2] = along - segment
      i += 1
    }
  })
  return slots
}

/** A raw-frame landmark onto the stage: mirrored like the hands, scaled up, with a little depth from z. */
export function faceLandmarkToStage(landmark: Landmark, viewport: Viewport, out: Vec3): Vec3 {
  out.x = (0.5 - landmark.x) * viewport.width * FACE_SCALE
  out.y = (0.5 - landmark.y) * viewport.height * FACE_SCALE
  // MediaPipe z grows away from the camera; stage z grows toward it.
  out.z = -landmark.z * viewport.width * FACE_SCALE * 0.5
  return out
}

/** CPU path: a target for every slot from landmarks already in stage space, packed 478 × 3. */
export function faceTargets(slots: Float32Array, stageLandmarks: Float32Array, out: Float32Array): void {
  for (let i = 0; i < slots.length; i += 3) {
    const a = slots[i] * 3
    const b = slots[i + 1] * 3
    const t = slots[i + 2]
    out[i] = stageLandmarks[a] + (stageLandmarks[b] - stageLandmarks[a]) * t
    out[i + 1] = stageLandmarks[a + 1] + (stageLandmarks[b + 1] - stageLandmarks[a + 1]) * t
    out[i + 2] = stageLandmarks[a + 2] + (stageLandmarks[b + 2] - stageLandmarks[a + 2]) * t
  }
}

/**
 * What the face formation shows while no face is tracked: a schematic oval, eyes, brows, irises and
 * lips, weighted like the real contours so the switch to live landmarks is a morph, not a jump.
 */
export const face: Formation = (count) =>
  build(count, (_, rand) => {
    const pick = rand()
    const jitter = () => gaussian(rand) * 0.02
    const z = gaussian(rand) * 0.03
    if (pick < 0.32) {
      const a = rand() * TAU
      return [1.55 * Math.cos(a) + jitter(), 2.05 * Math.sin(a) + 0.1 + jitter(), z]
    }
    if (pick < 0.67) {
      const x = (rand() * 2 - 1) * 0.6
      const bulge = 1 - (x / 0.6) ** 2
      const upper = rand() < 0.5
      return [x + jitter(), (upper ? -1.05 + 0.12 * bulge : -1.15 - 0.18 * bulge) + jitter(), z]
    }
    const side = rand() < 0.5 ? -1 : 1
    if (pick < 0.9) {
      const a = rand() * TAU
      return [side * 0.6 + 0.32 * Math.cos(a) + jitter(), 0.45 + 0.16 * Math.sin(a) + jitter(), z]
    }
    if (pick < 0.98) {
      const dx = (rand() * 2 - 1) * 0.42
      return [side * 0.6 + dx + jitter(), 0.85 + 0.12 * (1 - (dx / 0.42) ** 2) + jitter(), z]
    }
    const a = rand() * TAU
    return [side * 0.6 + 0.1 * Math.cos(a), 0.45 + 0.1 * Math.sin(a), z]
  })
