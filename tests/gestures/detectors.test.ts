import { describe, expect, it } from 'vitest'
import { DETECTORS, detectAll } from '../../src/gestures/detectors'
import { INITIAL_MACHINE_STATE, stepStateMachine } from '../../src/gestures/stateMachine'
import { GESTURES, type Gesture, type GestureFixture } from '../../src/gestures/types'
import { GestureWindow } from '../../src/gestures/window'
import attractJson from '../fixtures/gestures/attract.json'
import cloudsJson from '../fixtures/gestures/clouds.json'
import pushJson from '../fixtures/gestures/push.json'
import qiBallJson from '../fixtures/gestures/qiBall.json'
import spiralJson from '../fixtures/gestures/spiral.json'

// Expectations are keyed by file name, so a G-key recording that replaces a synthetic fixture needs no code change.
const fixtures: Record<Gesture, GestureFixture> = {
  qiBall: qiBallJson as GestureFixture,
  push: pushJson as GestureFixture,
  clouds: cloudsJson as GestureFixture,
  spiral: spiralJson as GestureFixture,
  attract: attractJson as GestureFixture,
}

const FIRES = 0.6
const QUIET = 0.3

describe('detectors', () => {
  it.each(GESTURES)('%s fires on its own fixture and stays quiet on the others', (gesture) => {
    for (const other of GESTURES) {
      const { score } = DETECTORS[gesture](GestureWindow.of(fixtures[other].frames))
      if (other === gesture) expect(score, `${gesture} on its own fixture`).toBeGreaterThanOrEqual(FIRES)
      else expect(score, `${gesture} on the ${other} fixture`).toBeLessThanOrEqual(QUIET)
    }
  })

  it.each(GESTURES)('%s: the state machine settles on it when fed the fixture frame by frame', (gesture) => {
    let window = GestureWindow.empty()
    let machine = INITIAL_MACHINE_STATE
    for (const frame of fixtures[gesture].frames) {
      window = window.push(frame)
      machine = stepStateMachine(machine, detectAll(window))
    }
    expect(machine.power).toBe(gesture)
  })

  it('scores nothing on an empty window or on frames without hands', () => {
    const empty = detectAll(GestureWindow.empty())
    const nobody = detectAll(GestureWindow.of(Array.from({ length: 15 }, (_, i) => ({ timestamp: i }))))
    for (const gesture of GESTURES) {
      expect(empty[gesture]).toBe(0)
      expect(nobody[gesture]).toBe(0)
    }
  })

  it('keeps every score inside 0..1 on every fixture', () => {
    for (const gesture of GESTURES) {
      const scores = detectAll(GestureWindow.of(fixtures[gesture].frames))
      for (const value of Object.values(scores)) {
        expect(value).toBeGreaterThanOrEqual(0)
        expect(value).toBeLessThanOrEqual(1)
      }
    }
  })
})
