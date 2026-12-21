import type { Raster } from '../sim/formations'

/*
 * Pictures for the custom formation, made with a 2D canvas: typed text set in the display face, or
 * an image the user drops in. Both come out as brightness per pixel; the sampler in the sim does
 * the rest and is pure, so everything that touches the DOM lives here.
 */
const TEXT_WIDTH = 1024
const TEXT_HEIGHT = 480
const IMAGE_LONG_SIDE = 420
// A heavy sans: thick strokes hold enough dots to read as solid letters; a thin serif only gives outlines.
const FONT = '"Segoe UI", "Helvetica Neue", Arial, "Liberation Sans", "DejaVu Sans", system-ui, sans-serif'
const WEIGHT = 900

function rasterOf(canvas: HTMLCanvasElement, luminance: (r: number, g: number, b: number, a: number) => number): Raster {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas unavailable')
  const { width, height } = canvas
  const { data } = ctx.getImageData(0, 0, width, height)
  const values = new Float32Array(width * height)
  for (let i = 0; i < values.length; i++) values[i] = luminance(data[i * 4], data[i * 4 + 1], data[i * 4 + 2], data[i * 4 + 3])
  return { width, height, values }
}

/** Text in the display face, as large as fits on one line. */
export async function rasterizeText(text: string): Promise<Raster> {
  const trimmed = text.trim() || 'Nexus'
  await document.fonts.load(`${WEIGHT} 300px ${FONT}`).catch(() => undefined)
  const canvas = document.createElement('canvas')
  canvas.width = TEXT_WIDTH
  canvas.height = TEXT_HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas unavailable')
  let size = 320
  ctx.font = `${WEIGHT} ${size}px ${FONT}`
  const measured = ctx.measureText(trimmed).width
  if (measured > TEXT_WIDTH * 0.92) size = Math.floor((size * TEXT_WIDTH * 0.92) / measured)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, TEXT_WIDTH, TEXT_HEIGHT)
  ctx.fillStyle = '#fff'
  ctx.font = `${WEIGHT} ${size}px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(trimmed, TEXT_WIDTH / 2, TEXT_HEIGHT / 2 + size * 0.04)
  return rasterOf(canvas, (r) => r / 255)
}

/** An image, scaled down, its subject lifted off whatever background it has. */
export async function rasterizeImage(blob: Blob): Promise<Raster> {
  const bitmap = await createImageBitmap(blob)
  const scale = IMAGE_LONG_SIDE / Math.max(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas unavailable')
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const raw = rasterOf(canvas, (r, g, b, a) => ((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255) * (a / 255))
  const alpha = rasterOf(canvas, (_r, _g, _b, a) => a / 255)
  const transparent = alpha.values.some((a) => a < 0.5)
  if (transparent) return raw
  // Opaque pictures: the border is taken as background, and what differs from it is the subject,
  // so a dark figure on a light page and a bright one on a dark page both come through.
  const border: number[] = []
  const { width, height, values } = raw
  for (let x = 0; x < width; x++) border.push(values[x], values[(height - 1) * width + x])
  for (let y = 0; y < height; y++) border.push(values[y * width], values[y * width + width - 1])
  border.sort((a, b) => a - b)
  const background = border[Math.floor(border.length / 2)]
  let peak = 0
  const lifted = new Float32Array(values.length)
  for (let i = 0; i < values.length; i++) {
    lifted[i] = Math.abs(values[i] - background)
    if (lifted[i] > peak) peak = lifted[i]
  }
  if (peak > 0) for (let i = 0; i < lifted.length; i++) lifted[i] = Math.max(0, lifted[i] / peak - 0.08) / 0.92
  return { width, height, values: lifted }
}
