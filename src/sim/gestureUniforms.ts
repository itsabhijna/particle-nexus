import type { HandInfo } from '../features/types'
import { GESTURES, type Gesture, type GestureState, type Power } from '../gestures/types'
import type { Vec3 } from './forces'
import { PUSH_END, PUSH_SPEED, PUSH_START } from './forces'

/** The visible stage at z = 0, in stage units. */
export interface Viewport {
  width: number
  height: number
}

/** Everything the simulation reads per frame. Built from one GestureState; nothing else sees hands. */
export interface SimInputs {
  power: Power
  /** Eased gate per gesture, 0..1. */
  gates: Record<Gesture, number>
  attractHand: Vec3
  spiralHand: Vec3
  midpoint: Vec3
  /** Acceleration for the clouds drift, stage units per second squared. */
  drift: Vec3
  /** z of the push wave front, or null while no wave is travelling. */
  pushFront: number | null
}

/** Gates ease in and out over about this long, so activation does not pop. */
export const GATE_TAU = 0.12
/** Hand velocities are metres per second; the stage is roughly this many units per metre. */
export const STAGE_UNITS_PER_METRE = 6
export const DRIFT_GAIN = 1.5

const ZERO: Vec3 = { x: 0, y: 0, z: 0 }

export const INITIAL_INPUTS: SimInputs = {
  power: 'neutral',
  gates: { qiBall: 0, push: 0, clouds: 0, spiral: 0, attract: 0 },
  attractHand: ZERO,
  spiralHand: ZERO,
  midpoint: ZERO,
  drift: ZERO,
  pushFront: null,
}

/** Maps a mirrored, normalised screen position onto the stage plane at z = 0. */
export function stageFromScreen(x: number, y: number, viewport: Viewport): Vec3 {
  return { x: (x - 0.5) * viewport.width, y: (0.5 - y) * viewport.height, z: 0 }
}

const speedOf = (hand: HandInfo): number => Math.hypot(hand.velocity.x, hand.velocity.y, hand.velocity.z)

/** One frame of input stepping: eased gates, hand positions on the stage, drift and the push wave. */
export function stepSimInputs(prev: SimInputs, state: GestureState, viewport: Viewport, dt: number): SimInputs {
  const ease = 1 - Math.exp(-dt / GATE_TAU)
  const gates = { ...prev.gates }
  for (const gesture of GESTURES) {
    const target = state.power === gesture ? state.intensity : 0
    gates[gesture] += (target - gates[gesture]) * ease
  }

  const left = state.leftHand ? stageFromScreen(state.leftHand.x, state.leftHand.y, viewport) : null
  const right = state.rightHand ? stageFromScreen(state.rightHand.x, state.rightHand.y, viewport) : null
  const hands = [state.leftHand, state.rightHand].filter((h): h is HandInfo => h !== undefined)

  const midpoint =
    left && right ? { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2, z: 0 } : (left ?? right ?? prev.midpoint)

  // With one hand there is no choice; with two, the spiral belongs to the faster hand and attract to the more open one.
  const pick = (score: (hand: HandInfo) => number): Vec3 => {
    if (!state.leftHand || !left) return right ?? prev.attractHand
    if (!state.rightHand || !right) return left
    return score(state.leftHand) >= score(state.rightHand) ? left : right
  }
  const spiralHand = pick(speedOf)
  const attractHand = pick((h) => h.isOpen)

  const drift =
    hands.length > 0
      ? {
          x: (hands.reduce((s, h) => s + h.velocity.x, 0) / hands.length) * STAGE_UNITS_PER_METRE * DRIFT_GAIN,
          y: (hands.reduce((s, h) => s + h.velocity.y, 0) / hands.length) * STAGE_UNITS_PER_METRE * DRIFT_GAIN,
          z: 0,
        }
      : prev.drift

  // A new push launches a wave behind the field; it travels toward the camera until it is spent.
  let pushFront = prev.pushFront
  if (state.power === 'push' && prev.power !== 'push') pushFront = PUSH_START
  if (pushFront !== null) {
    pushFront += PUSH_SPEED * dt
    if (pushFront > PUSH_END) pushFront = null
  }

  return { power: state.power, gates, attractHand, spiralHand, midpoint, drift, pushFront }
}
