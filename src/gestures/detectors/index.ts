import type { Detector, Gesture, Scores } from '../types'
import type { GestureWindow } from '../window'
import { attract } from './attract'
import { clouds } from './clouds'
import { push } from './push'
import { qiBall } from './qiBall'
import { spiral } from './spiral'

export const DETECTORS: Record<Gesture, Detector> = { qiBall, push, clouds, spiral, attract }

export function detectAll(window: GestureWindow): Scores {
  return {
    qiBall: qiBall(window).score,
    push: push(window).score,
    clouds: clouds(window).score,
    spiral: spiral(window).score,
    attract: attract(window).score,
  }
}
