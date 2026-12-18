import { describe, expect, it } from 'vitest'
import {
  assignFaceSlots,
  budgetPaths,
  chainConnections,
  CONTOUR_WEIGHTS,
  FACE_LANDMARK_COUNT,
  faceLandmarkToStage,
  facePaths,
  faceTargets,
} from '../../src/sim/formations/face'
import { FACE_CONTOURS } from '../../src/sim/formations/faceContours'

describe('face silhouette', () => {
  it('chains consecutive connections and splits where the chain breaks', () => {
    expect(chainConnections([[1, 2], [2, 3], [3, 1]])).toEqual([[1, 2, 3, 1]])
    expect(chainConnections([[1, 2], [2, 3], [7, 8], [8, 9]])).toEqual([[1, 2, 3], [7, 8, 9]])
  })

  it('turns every MediaPipe contour into at least one path of valid landmark indices', () => {
    const paths = facePaths()
    expect(paths.length).toBeGreaterThanOrEqual(Object.keys(FACE_CONTOURS).length)
    for (const path of paths) {
      expect(path.indices.length).toBeGreaterThanOrEqual(2)
      for (const index of path.indices) {
        expect(index).toBeGreaterThanOrEqual(0)
        expect(index).toBeLessThan(FACE_LANDMARK_COUNT)
      }
    }
    // The oval is one closed loop.
    const oval = paths.filter((p) => p.contour === 'oval')
    expect(oval).toHaveLength(1)
    expect(oval[0].indices[0]).toBe(oval[0].indices[oval[0].indices.length - 1])
  })

  it('budgets particles by weighted segment count and sums exactly to the count', () => {
    const paths = facePaths()
    for (const count of [7, 1000, 20_000, 499_999]) {
      const budgets = budgetPaths(count, paths)
      expect(budgets.reduce((s, v) => s + v, 0)).toBe(count)
      expect(budgets.every((b) => b >= 0)).toBe(true)
    }
    const budgets = budgetPaths(100_000, paths)
    const oval = paths.findIndex((p) => p.contour === 'oval')
    const iris = paths.findIndex((p) => p.contour === 'leftIris')
    const ovalPerSegment = budgets[oval] / (paths[oval].indices.length - 1)
    const irisPerSegment = budgets[iris] / (paths[iris].indices.length - 1)
    expect(ovalPerSegment / irisPerSegment).toBeCloseTo(CONTOUR_WEIGHTS.oval / CONTOUR_WEIGHTS.leftIris, 1)
  })

  it('assigns every particle a slot on a real segment with a fraction in [0, 1)', () => {
    const count = 5000
    const slots = assignFaceSlots(count)
    expect(slots).toHaveLength(count * 3)
    const valid = new Set(facePaths().flatMap((p) => p.indices.slice(0, -1).map((a, i) => `${a}-${p.indices[i + 1]}`)))
    for (let i = 0; i < count; i++) {
      expect(valid.has(`${slots[i * 3]}-${slots[i * 3 + 1]}`)).toBe(true)
      expect(slots[i * 3 + 2]).toBeGreaterThanOrEqual(0)
      expect(slots[i * 3 + 2]).toBeLessThan(1)
    }
  })

  it('interpolates targets along the slot segment', () => {
    const slots = new Float32Array([0, 1, 0.25])
    const landmarks = new Float32Array([0, 0, 0, 4, 8, -2])
    const out = new Float32Array(3)
    faceTargets(slots, landmarks, out)
    expect(Array.from(out)).toEqual([1, 2, -0.5])
  })

  it('maps landmarks onto the stage mirrored, y up and z toward the camera', () => {
    const viewport = { width: 10, height: 8 }
    const out = { x: 0, y: 0, z: 0 }
    faceLandmarkToStage({ x: 0.5, y: 0.5, z: 0 }, viewport, out)
    expect(out.x).toBeCloseTo(0, 9)
    expect(out.y).toBeCloseTo(0, 9)
    expect(out.z).toBeCloseTo(0, 9)
    faceLandmarkToStage({ x: 0.25, y: 0.25, z: -0.1 }, viewport, out)
    expect(out.x).toBeGreaterThan(0)
    expect(out.y).toBeGreaterThan(0)
    expect(out.z).toBeGreaterThan(0)
  })
})
