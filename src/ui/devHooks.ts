import type { HandInfo } from '../features/types'
import type { GestureState, Power } from '../gestures/types'
import type { ParticleStage } from '../sim/stage'

export interface PulseHands {
  left?: Partial<HandInfo>
  right?: Partial<HandInfo>
}

/** Development-only playback into the stage: what the demo script and headless checks drive. */
export interface DevHooks {
  stage: ParticleStage
  setGestureState(state: GestureState): void
  /** Holds `power` at full intensity for `seconds`, then returns to neutral. */
  pulse(power: Power, seconds?: number, hands?: PulseHands): Promise<void>
}

const hand = (handedness: 'left' | 'right', overrides: Partial<HandInfo> = {}): HandInfo => ({
  x: handedness === 'left' ? 0.4 : 0.6,
  y: 0.5,
  z: 0.55,
  isOpen: 0.9,
  roll: 0,
  normal: { x: 0, y: 0, z: 1 },
  velocity: { x: 0, y: 0, z: 0 },
  handedness,
  confidence: 1,
  ...overrides,
})

/** Exposed as window.particleNexus in development builds only; production strips the whole body. */
export function installDevHooks(stage: ParticleStage): void {
  if (!import.meta.env.DEV) return
  const hooks: DevHooks = {
    stage,
    setGestureState: (state) => stage.setGestureState(state),
    async pulse(power, seconds = 2, hands = {}) {
      const left = hands.left ? hand('left', hands.left) : undefined
      const right = hands.right ? hand('right', hands.right) : hands.left ? undefined : hand('right')
      const distance = left && right ? Math.hypot(left.x - right.x, left.y - right.y) : 0
      stage.setGestureState({ power, leftHand: left, rightHand: right, distance, intensity: 1, timestamp: performance.now() })
      await new Promise((resolve) => setTimeout(resolve, seconds * 1000))
      stage.setGestureState({ power: 'neutral', leftHand: left, rightHand: right, distance, intensity: 0, timestamp: performance.now() })
    },
  }
  ;(window as Window & { particleNexus?: DevHooks }).particleNexus = hooks
}
