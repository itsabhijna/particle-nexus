import { gaussian, mulberry32 } from '../random'
import { build, toned, type Formation, type Shape } from './build'

/**
 * A picture for the particles to take the shape of: brightness per pixel in 0..1, rows top first.
 * The interface rasterises typed text or a dropped image into one; the sampler below is pure.
 */
export interface Raster {
  width: number
  height: number
  values: Float32Array
}

/** The box a raster is fitted into, in stage units, centred on the stage. */
const MAX_WIDTH = 6.6
const MAX_HEIGHT = 4.4
/** How far bright pixels stand forward of dark ones. */
const RELIEF = 0.3
/** Share of the particles that trace edges rather than fill; edges take the accent. */
const EDGE_SHARE = 1
/** Per hundred particles, how many dust the space just past the edges, the scatter around a stipple print. */
const DUST_SHARE = 3
const DUST_SPREAD = 0.09
const GAMMA = 1.3
/** Below this a pixel counts as background when the picture is cropped to its subject. */
const LIT = 0.06
const SEED = 0x51f15e

/** First index whose cumulative weight exceeds `pick`. */
function search(cdf: Float64Array, pick: number): number {
  let low = 0
  let high = cdf.length - 1
  while (low < high) {
    const mid = (low + high) >> 1
    if (cdf[mid] > pick) high = mid
    else low = mid + 1
  }
  return low
}

function cumulative(weights: Float64Array): Float64Array {
  const cdf = new Float64Array(weights.length)
  let sum = 0
  for (let i = 0; i < weights.length; i++) {
    sum += weights[i]
    cdf[i] = sum
  }
  return cdf
}

/** Particles over a raster: most fill it in proportion to brightness, the rest trace its edges. */
export function shapeFromRaster(count: number, raster: Raster): Shape {
  const { width, height, values } = raster
  const pixels = width * height
  const fill = new Float64Array(pixels)
  const edge = new Float64Array(pixels)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      fill[i] = values[i] ** GAMMA
      if (x > 0 && x < width - 1 && y > 0 && y < height - 1) {
        const gx = values[i + 1] - values[i - 1]
        const gy = values[i + width] - values[i - width]
        edge[i] = Math.hypot(gx, gy)
      }
    }
  }
  const fillCdf = cumulative(fill)
  const edgeCdf = cumulative(edge)
  const fillTotal = fillCdf[pixels - 1]
  const edgeTotal = edgeCdf[pixels - 1]
  if (!(fillTotal > 0)) return custom(count)

  // Fit the lit part of the picture, not its margins, so the subject fills the stage.
  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1
  for (let i = 0; i < pixels; i++) {
    if (values[i] < LIT) continue
    const x = i % width
    const y = (i - x) / width
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
  const boxWidth = maxX - minX + 1
  const boxHeight = maxY - minY + 1
  const scale = Math.min(MAX_WIDTH / boxWidth, MAX_HEIGHT / boxHeight)
  const left = -((minX + boxWidth / 2) * scale)
  const top = (minY + boxHeight / 2) * scale
  const positions = new Float32Array(count * 3)
  const tones = new Float32Array(count)
  const spins = new Float32Array(count).fill(1)
  const rand = mulberry32(SEED)
  for (let i = 0; i < count; i++) {
    const slot = i % 100
    const onEdge = edgeTotal > 0 && slot < EDGE_SHARE * 10
    const dust = edgeTotal > 0 && !onEdge && slot < EDGE_SHARE * 10 + DUST_SHARE
    const pixel = onEdge || dust ? search(edgeCdf, rand() * edgeTotal) : search(fillCdf, rand() * fillTotal)
    const px = pixel % width
    const py = (pixel - px) / width
    const spread = dust ? Math.abs(gaussian(rand)) * DUST_SPREAD + scale : 0
    const angle = rand() * Math.PI * 2
    positions[i * 3] = left + (px + rand()) * scale + Math.cos(angle) * spread
    positions[i * 3 + 1] = top - (py + rand()) * scale + Math.sin(angle) * spread
    positions[i * 3 + 2] = onEdge || dust ? gaussian(rand) * 0.015 : (values[pixel] - 0.5) * RELIEF + gaussian(rand) * 0.02
    tones[i] = onEdge ? 1 : 0
  }
  return { positions, tones, spins }
}

/** What the custom formation shows before a picture arrives: an empty frame waiting to be filled. */
export const custom: Formation = (count) =>
  build(count, (_, rand) => {
    const w = 2.8
    const h = 1.8
    const r = 0.3
    // Walk the rounded rectangle's perimeter by arc length.
    const straight = 2 * (w - r) * 2 + 2 * (h - r) * 2
    const arcs = 2 * Math.PI * r
    let s = rand() * (straight + arcs)
    const jitter = () => gaussian(rand) * 0.015
    const edges: ReadonlyArray<readonly [number, number, number, number]> = [
      [-(w - r), h, w - r, h],
      [w, h - r, w, -(h - r)],
      [w - r, -h, -(w - r), -h],
      [-w, -(h - r), -w, h - r],
    ]
    for (const [x0, y0, x1, y1] of edges) {
      const length = Math.hypot(x1 - x0, y1 - y0)
      if (s < length) {
        const t = s / length
        return toned([x0 + (x1 - x0) * t + jitter(), y0 + (y1 - y0) * t + jitter(), jitter()], 1)
      }
      s -= length
    }
    const corner = Math.floor((s / arcs) * 4)
    const a = ((s / arcs) * 4 - corner) * (Math.PI / 2) + corner * (Math.PI / 2)
    const cx = corner === 0 || corner === 3 ? w - r : -(w - r)
    const cy = corner < 2 ? h - r : -(h - r)
    return toned([cx + r * Math.cos(a) + jitter(), cy + r * Math.sin(a) + jitter(), jitter()], 1)
  })
