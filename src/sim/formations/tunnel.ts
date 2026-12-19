import { gaussian } from '../random'
import { build, TAU, toned, type Formation } from './build'

/*
 * A vortex tunnel as structure the particles fill in: crisp hoops at even depths and streaks that
 * twist along the tube, a lattice whose perspective reads as depth at any count, flaring open at
 * the near end. Hoops take the base colour, streaks the accent, and a thin haze fills the bore.
 */
const LENGTH = 9
const HOOPS = 22
const STREAKS = 14
const RADIUS = 1.5
const FLARE = 0.3
const TWIST = 0.55
const HOOP_WIDTH = 0.018
const STREAK_WIDTH = 0.02
const HOOP_SHARE = 52
const STREAK_SHARE = 38

/** The tube's radius at depth z: a little wider toward the camera. */
const radiusAt = (z: number): number => RADIUS + FLARE * ((z / LENGTH + 0.5) ** 2)

export const tunnel: Formation = (count) =>
  build(count, (i, rand) => {
    const slot = i % 100
    if (slot < HOOP_SHARE) {
      const z = ((Math.floor(rand() * HOOPS) + 0.5) / HOOPS - 0.5) * LENGTH
      const a = rand() * TAU
      const r = radiusAt(z) + gaussian(rand) * HOOP_WIDTH
      return [r * Math.cos(a), r * Math.sin(a), z + gaussian(rand) * HOOP_WIDTH]
    }
    if (slot < HOOP_SHARE + STREAK_SHARE) {
      // Streaks twist with depth so the tube reads as a vortex rather than a static pipe.
      const z = (rand() - 0.5) * LENGTH
      const a = ((slot % STREAKS) / STREAKS) * TAU + z * TWIST
      const r = radiusAt(z) + gaussian(rand) * STREAK_WIDTH
      return toned([r * Math.cos(a) + gaussian(rand) * STREAK_WIDTH, r * Math.sin(a) + gaussian(rand) * STREAK_WIDTH, z], 1)
    }
    const z = (rand() - 0.5) * LENGTH
    const r = radiusAt(z) * Math.sqrt(rand()) * 0.9
    const a = rand() * TAU
    return toned([r * Math.cos(a), r * Math.sin(a), z], 0.5)
  })
