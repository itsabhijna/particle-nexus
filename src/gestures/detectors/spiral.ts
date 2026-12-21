import type { HandInfo } from '../../features/types'
import type { Detector } from '../types'
import { mean, MIN_HAND_FRAMES, ramp, speedOf } from './common'

/** One hand tracing a circle: a fitted circle with wide arc coverage, a small residual and a plausible radius. */
export const spiral: Detector = (window) => ({
  score: Math.max(scoreHand(window.hand('left')), scoreHand(window.hand('right'))),
})

function scoreHand(samples: HandInfo[]): number {
  if (samples.length < MIN_HAND_FRAMES) return 0
  const moving = ramp(mean(samples.map(speedOf)), 0.1, 0.3)
  if (moving === 0) return 0
  const fit = fitCircle(samples.map((h) => [h.x, h.y]))
  if (!fit) return 0
  const { cx, cy, r, residual } = fit
  // Smaller circles are finger wiggle; larger ones are arm sweeps that happen to curve.
  if (r < 0.05 || r > 0.35) return 0
  const coverage = arcCoverage(samples.map((h) => Math.atan2(h.y - cy, h.x - cx)))
  return ramp(coverage, 0.3, 0.7) * (1 - ramp(residual / r, 0.05, 0.25)) * moving
}

interface CircleFit {
  cx: number
  cy: number
  r: number
  residual: number
}

/** Algebraic (Kåsa) least-squares circle, minimising Σ(x² + y² + ax + by + c)². Null for collinear points. */
function fitCircle(points: ReadonlyArray<readonly [number, number]>): CircleFit | null {
  let sxx = 0
  let sxy = 0
  let syy = 0
  let sx = 0
  let sy = 0
  let bx = 0
  let by = 0
  let b1 = 0
  for (const [x, y] of points) {
    const q = x * x + y * y
    sxx += x * x
    sxy += x * y
    syy += y * y
    sx += x
    sy += y
    bx -= q * x
    by -= q * y
    b1 -= q
  }
  const solution = solve3([sxx, sxy, sx, sxy, syy, sy, sx, sy, points.length], [bx, by, b1])
  if (!solution) return null
  const [a, b, c] = solution
  const cx = -a / 2
  const cy = -b / 2
  const r2 = cx * cx + cy * cy - c
  if (!(r2 > 0)) return null
  const r = Math.sqrt(r2)
  const residual = Math.sqrt(mean(points.map(([x, y]) => (Math.hypot(x - cx, y - cy) - r) ** 2)))
  return { cx, cy, r, residual }
}

/** Solves a 3×3 system (row-major) by Cramer's rule; null when singular. */
function solve3(m: number[], v: number[]): [number, number, number] | null {
  const det = det3(m)
  if (!Number.isFinite(det) || Math.abs(det) < 1e-12) return null
  const withColumn = (col: number) => m.map((value, i) => (i % 3 === col ? v[Math.floor(i / 3)] : value))
  return [det3(withColumn(0)) / det, det3(withColumn(1)) / det, det3(withColumn(2)) / det]
}

function det3([a, b, c, d, e, f, g, h, i]: number[]): number {
  return a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g)
}

/** Fraction of a full turn the sampled angles cover: one minus the largest gap between neighbours. */
function arcCoverage(angles: number[]): number {
  const sorted = [...angles].sort((p, q) => p - q)
  let largestGap = sorted[0] + Math.PI * 2 - sorted[sorted.length - 1]
  for (let i = 1; i < sorted.length; i++) largestGap = Math.max(largestGap, sorted[i] - sorted[i - 1])
  return 1 - largestGap / (Math.PI * 2)
}
