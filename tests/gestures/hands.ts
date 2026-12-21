import type { HandInfo, Handedness } from '../../src/features/types'

/** A plausible open hand facing the camera; override what the test is about. */
export function makeHand(handedness: Handedness, overrides: Partial<HandInfo> = {}): HandInfo {
  return {
    x: handedness === 'right' ? 0.6 : 0.4,
    y: 0.5,
    z: 0.55,
    isOpen: 0.9,
    roll: 0,
    normal: { x: 0, y: 0, z: 1 },
    velocity: { x: 0, y: 0, z: 0 },
    handedness,
    confidence: 0.97,
    ...overrides,
  }
}
