import { describe, expect, it } from 'vitest'
import { custom, shapeFromRaster, type Raster } from '../../src/sim/formations/raster'

/** A raster with one lit rectangle in the middle of a dark field. */
function square(width = 40, height = 30): Raster {
  const values = new Float32Array(width * height)
  for (let y = 10; y < 20; y++) for (let x = 15; x < 25; x++) values[y * width + x] = 1
  return { width, height, values }
}

describe('shapeFromRaster', () => {
  it('crops to the lit area and fills the stage box with it', () => {
    const shape = shapeFromRaster(2000, square())
    expect(shape.positions).toHaveLength(6000)
    // The lit square is 10 × 10 pixels; cropped, it fills the 4.4-unit height, centred on the stage.
    // Edge particles sit on the pixel ring just outside it, and the dust a little past that.
    let maxX = -Infinity
    let maxY = -Infinity
    for (let i = 0; i < 2000; i++) {
      const x = shape.positions[i * 3]
      const y = shape.positions[i * 3 + 1]
      expect(Math.abs(x)).toBeLessThan(3.6)
      expect(Math.abs(y)).toBeLessThan(3.6)
      maxX = Math.max(maxX, x)
      maxY = Math.max(maxY, y)
    }
    expect(maxX).toBeGreaterThan(1.9)
    expect(maxY).toBeGreaterThan(1.9)
  })

  it('fills mostly in the base, with a thin edge in the accent', () => {
    const { tones, spins } = shapeFromRaster(1000, square())
    const edges = tones.filter((t) => t === 1).length
    expect(edges).toBe(100)
    expect(tones.every((t) => t === 0 || t === 1)).toBe(true)
    expect(spins.every((s) => s === 1)).toBe(true)
  })

  it('is deterministic', () => {
    expect(shapeFromRaster(500, square())).toEqual(shapeFromRaster(500, square()))
  })

  it('falls back to the empty frame for a dark picture', () => {
    const dark: Raster = { width: 8, height: 8, values: new Float32Array(64) }
    expect(shapeFromRaster(300, dark)).toEqual(custom(300))
  })

  it('keeps the frame finite and on the stage', () => {
    const { positions } = custom(1000)
    for (const v of positions) {
      expect(Number.isFinite(v)).toBe(true)
      expect(Math.abs(v)).toBeLessThan(4)
    }
  })
})
