import type { GestureFixture } from '../gestures/types'
import type { GestureWindow } from '../gestures/window'

/** Writes the current window in the exact shape of tests/fixtures/gestures/*.json to the console and clipboard. */
export function recordGesture(window: GestureWindow): void {
  if (window.length === 0) {
    console.info('[gesture] nothing to record: start tracking and hold the gesture first')
    return
  }
  const fixture: GestureFixture = {
    synthetic: false,
    note: '',
    recordedAt: new Date().toISOString(),
    frames: [...window.frames],
  }
  const json = JSON.stringify(fixture, null, 2)
  console.log(json)
  navigator.clipboard?.writeText(json).then(
    () => console.info(`[gesture] copied ${window.length} frames to the clipboard`),
    () => console.info('[gesture] clipboard unavailable; copy the JSON above'),
  )
}
