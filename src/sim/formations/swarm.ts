import { gaussian } from '../random'
import { build, toned, type Formation } from './build'

/*
 * A swarm as structure the particles fill in: seven flocks strung along one winding flight path,
 * each an elongated school pointing the way it flies, two kinds by colour, and a few stragglers
 * between them. The breathing drift does the rest.
 */
const FLOCKS = 7
const ALONG = 0.38
const ACROSS = 0.22
const TALL = 0.14
const STRAGGLER_SHARE = 8

/** The flight path, a loose figure through the stage. */
const path = (t: number): readonly [number, number, number] => [
  3.0 * Math.sin(Math.PI * t * 1.05 - 0.2),
  1.1 * Math.cos(Math.PI * t * 0.8) - 0.2,
  1.4 * Math.sin(Math.PI * t * 0.6 + 1),
]

/** The path's direction at t, by a small step. */
function heading(t: number): readonly [number, number, number] {
  const a = path(t - 0.01)
  const b = path(t + 0.01)
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const length = Math.hypot(d[0], d[1], d[2]) || 1
  return [d[0] / length, d[1] / length, d[2] / length]
}

export const swarm: Formation = (count) =>
  build(count, (i, rand) => {
    if (i % 100 < STRAGGLER_SHARE) {
      const t = rand()
      const [x, y, z] = path(t)
      return [x + gaussian(rand) * 0.5, y + gaussian(rand) * 0.3, z + gaussian(rand) * 0.5]
    }
    const flock = i % FLOCKS
    const t = (flock + 0.5) / FLOCKS
    const [cx, cy, cz] = path(t)
    const [hx, hy, hz] = heading(t)
    // A school is long along its heading and narrow across it; a sideways unit vector comes from the heading and up.
    const sx = -hz
    const sz = hx
    const side = Math.hypot(sx, sz) || 1
    const along = gaussian(rand) * ALONG
    const across = gaussian(rand) * ACROSS
    const tall = gaussian(rand) * TALL
    const x = cx + hx * along + (sx / side) * across
    const y = cy + hy * along + tall
    const z = cz + hz * along + (sz / side) * across
    return toned([x, y, z], flock % 2)
  })
