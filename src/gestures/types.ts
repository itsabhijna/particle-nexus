import type { HandInfo } from '../features/types'
import type { GestureWindow } from './window'

export const GESTURES = ['qiBall', 'push', 'clouds', 'spiral', 'attract'] as const

export type Gesture = (typeof GESTURES)[number]

export type Power = Gesture | 'neutral'

/** The only thing downstream stages read. Keep it stable. */
export interface GestureState {
  power: Power
  leftHand?: HandInfo
  rightHand?: HandInfo
  /** Normalised screen distance between the palm centres; 0 with fewer than two hands. */
  distance: number
  /** Score of the active gesture, 0..1; 0 when neutral. */
  intensity: number
  /** Tracker time of the frame that produced this state, milliseconds. */
  timestamp: number
}

/** One frame as the gesture layer sees it: whatever hands the feature layer produced, with the tracker's time. */
export interface HandFrame {
  timestamp: number
  left?: HandInfo
  right?: HandInfo
}

/** A recorded or synthetic window on disk, exactly as the debug overlay's G key writes it. */
export interface GestureFixture {
  synthetic: boolean
  note?: string
  recordedAt?: string
  frames: HandFrame[]
}

export type Detector = (window: GestureWindow) => { score: number }

export type Scores = Record<Gesture, number>
