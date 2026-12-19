import type { AccentMode } from '../palette'
import type { FormationId } from '../types'
import { GALAXY_TILT, SATURN_TILT, SUNFLOWER_TILT, type Formation } from './build'
import { face } from './face'
import { galaxy } from './galaxy'
import { heart } from './heart'
import { custom } from './raster'
import { helix } from './helix'
import { saturn } from './saturn'
import { sunflower } from './sunflower'
import { swarm } from './swarm'
import { tunnel } from './tunnel'

export type { Formation, Shape } from './build'
export { shapeFromRaster, type Raster } from './raster'

export const formations: Record<FormationId, Formation> = {
  saturn,
  galaxy,
  helix,
  tunnel,
  heart,
  sunflower,
  swarm,
  face,
  custom,
}

/** How a formation turns on the stage: a unit axis in formation space and a rate in radians per second. */
export interface FormationSpin {
  axis: readonly [number, number, number]
  rate: number
}

/** Normal of a disc built in the xz plane and tilted about x by `angle`. */
const tiltedUp = (angle: number) => [0, Math.cos(angle), Math.sin(angle)] as const

/** Normal of a disc built in the xy plane (facing the camera) and tilted about x by `angle`. */
const tiltedForward = (angle: number) => [0, -Math.sin(angle), Math.cos(angle)] as const

/** Each shape turns about its own natural axis, slowly enough to read as motion rather than spin. */
export const FORMATION_SPIN: Record<FormationId, FormationSpin> = {
  saturn: { axis: tiltedUp(SATURN_TILT), rate: 0.12 },
  galaxy: { axis: tiltedUp(GALAXY_TILT), rate: 0.08 },
  helix: { axis: [0, 1, 0], rate: 0.3 },
  tunnel: { axis: [0, 0, 1], rate: 0.2 },
  heart: { axis: [0, 1, 0], rate: 0 },
  sunflower: { axis: tiltedForward(SUNFLOWER_TILT), rate: 0.06 },
  swarm: { axis: [0, 1, 0], rate: 0.05 },
  face: { axis: [0, 1, 0], rate: 0 },
  custom: { axis: [0, 1, 0], rate: 0 },
}

/** How each formation's second colour follows from the first: Saturn's rings are a cream of the planet, the rest contrast. */
export const FORMATION_ACCENT: Record<FormationId, AccentMode> = {
  saturn: 'tint',
  galaxy: 'complement',
  helix: 'complement',
  tunnel: 'complement',
  heart: 'complement',
  sunflower: 'complement',
  swarm: 'complement',
  face: 'complement',
  custom: 'complement',
}
