import type { HandInfo } from '../features/types'
import type { GestureState, Power } from '../gestures/types'
import type { ParticleStage } from '../sim/stage'

export interface PulseHands {
  left?: Partial<HandInfo>
  right?: Partial<HandInfo>
}

/** Development-only playback into the app: what the demo script and headless checks drive. */
export interface DevHooks {
  stage: ParticleStage
  /** Replaces the live gesture state, for the stage and the interface alike, until `clear()`. */
  setGestureState(state: GestureState): void
  clear(): void
  /** Holds `power` at full intensity for `seconds`, then hands control back to the tracker. */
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
export function installDevHooks(stage: ParticleStage, override: (state: GestureState | null) => void): void {
  if (!import.meta.env.DEV) return
  const hooks: DevHooks = {
    stage,
    setGestureState: (state) => override(state),
    clear: () => override(null),
    async pulse(power, seconds = 2, hands = {}) {
      const left = hands.left ? hand('left', hands.left) : undefined
      const right = hands.right ? hand('right', hands.right) : hands.left ? undefined : hand('right')
      const distance = left && right ? Math.hypot(left.x - right.x, left.y - right.y) : 0
      override({ power, leftHand: left, rightHand: right, distance, intensity: 1, timestamp: performance.now() })
      await new Promise((resolve) => setTimeout(resolve, seconds * 1000))
      override(null)
    },
  }
  ;(window as Window & { particleNexus?: DevHooks }).particleNexus = hooks
}
