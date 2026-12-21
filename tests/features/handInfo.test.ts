import { describe, expect, it } from 'vitest'
import { landmarksToHandInfo, mirrorX } from '../../src/features/handInfo'
import type { HandInfo } from '../../src/features/types'
import { dist } from '../../src/features/vec'
import type { HandFixture, Landmark, RawHand } from '../../src/tracking/types'
import closedFistJson from '../fixtures/hands/closed-fist.json'
import leftAwayJson from '../fixtures/hands/left-palm-away.json'
import leftTowardJson from '../fixtures/hands/left-palm-toward.json'
import openHandJson from '../fixtures/hands/open-hand.json'
import rightAwayJson from '../fixtures/hands/right-palm-away.json'
import rightTowardJson from '../fixtures/hands/right-palm-toward.json'

// Expectations are keyed by file name, so a recording that replaces a synthetic fixture needs no code change.
const fixtures = {
  openHand: openHandJson as HandFixture,
  closedFist: closedFistJson as HandFixture,
  rightToward: rightTowardJson as HandFixture,
  rightAway: rightAwayJson as HandFixture,
  leftToward: leftTowardJson as HandFixture,
  leftAway: leftAwayJson as HandFixture,
}

function firstHand(fixture: HandFixture): RawHand {
  const hand = fixture.hands[0]
  if (!hand) throw new Error('fixture holds no hand')
  return hand
}

const aspectOf = (fixture: HandFixture): number => fixture.width / fixture.height
const info = (fixture: HandFixture, prev?: HandInfo, dt = 0): HandInfo =>
  landmarksToHandInfo(firstHand(fixture), aspectOf(fixture), prev, dt)
const length = (v: { x: number; y: number; z: number }): number => Math.hypot(v.x, v.y, v.z)

/** Applies `map` to the normalised image landmarks only; world landmarks stay as they are. */
const moved = (hand: RawHand, map: (p: Landmark) => Landmark): RawHand => ({ ...hand, landmarks: hand.landmarks.map(map) })

describe('landmarksToHandInfo', () => {
  it('reads an open hand as open', () => {
    expect(info(fixtures.openHand).isOpen).toBeGreaterThan(0.7)
  })

  it('reads a fist as closed', () => {
    expect(info(fixtures.closedFist).isOpen).toBeLessThan(0.3)
  })

  it.each(Object.entries(fixtures))('%s: palm normal is unit length', (_, fixture) => {
    expect(length(info(fixture).normal)).toBeCloseTo(1, 6)
  })

  it('swaps MediaPipe handedness because the camera image is not mirrored', () => {
    expect(firstHand(fixtures.openHand).label).toBe('Left')
    expect(info(fixtures.openHand).handedness).toBe('right')
    expect(firstHand(fixtures.leftToward).label).toBe('Right')
    expect(info(fixtures.leftToward).handedness).toBe('left')
  })

  it("mirrors x so the user's right hand sits on the right of the screen", () => {
    expect(info(fixtures.openHand).x).toBeGreaterThan(0.5)
    expect(info(fixtures.leftToward).x).toBeLessThan(0.5)
  })

  it('keeps confidence from the handedness score', () => {
    expect(info(fixtures.openHand).confidence).toBe(firstHand(fixtures.openHand).score)
  })

  describe('palm normal sign, z > 0 facing the camera', () => {
    it.each([
      ['rightToward', 'right', 1],
      ['rightAway', 'right', -1],
      ['leftToward', 'left', 1],
      ['leftAway', 'left', -1],
    ] as const)('%s', (name, handedness, sign) => {
      const hand = info(fixtures[name])
      expect(hand.handedness).toBe(handedness)
      expect(Math.sign(hand.normal.z)).toBe(sign)
      expect(Math.abs(hand.normal.z)).toBeGreaterThan(0.5)
    })
  })

  describe('velocity', () => {
    const fixture = fixtures.openHand
    const hand = firstHand(fixture)
    const aspect = aspectOf(fixture)
    const palmMetres = dist(hand.worldLandmarks[0], hand.worldLandmarks[9])
    const palmOnScreen = Math.hypot((hand.landmarks[0].x - hand.landmarks[9].x) * aspect, hand.landmarks[0].y - hand.landmarks[9].y)

    it('is zero without a previous frame and when the hand has not moved', () => {
      expect(info(fixture).velocity).toEqual({ x: 0, y: 0, z: 0 })
      expect(length(info(fixture, info(fixture), 1 / 30).velocity)).toBeLessThan(1e-9)
    })

    it('is one palm length per second when the palm moves one palm length in one second', () => {
      // Shifting left in the raw image is a move toward the user's right on the mirrored screen.
      const dx = -palmOnScreen / aspect
      const later = landmarksToHandInfo(moved(hand, (p) => ({ ...p, x: p.x + dx })), aspect, info(fixture), 1)
      expect(later.velocity.x).toBeCloseTo(palmMetres, 6)
      expect(later.velocity.y).toBeCloseTo(0, 9)
      expect(later.velocity.z).toBeCloseTo(0, 9)
    })

    it('points up when the hand rises on screen', () => {
      const later = landmarksToHandInfo(moved(hand, (p) => ({ ...p, y: p.y - 0.1 })), aspect, info(fixture), 0.5)
      expect(later.velocity.y).toBeGreaterThan(0)
      expect(Math.abs(later.velocity.x)).toBeLessThan(1e-9)
    })

    it('points toward the camera when the hand grows on screen', () => {
      const before = info(fixture)
      const cx = mirrorX(before.x)
      const cy = before.y
      const bigger = moved(hand, (p) => ({ ...p, x: cx + (p.x - cx) * 1.2, y: cy + (p.y - cy) * 1.2 }))
      const later = landmarksToHandInfo(bigger, aspect, before, 0.1)
      expect(later.z).toBeLessThan(before.z)
      expect(later.velocity.z).toBeGreaterThan(0)
    })

    it('scales with the time step', () => {
      const shifted = moved(hand, (p) => ({ ...p, x: p.x - 0.05 }))
      const fast = landmarksToHandInfo(shifted, aspect, info(fixture), 0.05)
      const slow = landmarksToHandInfo(shifted, aspect, info(fixture), 0.1)
      expect(fast.velocity.x).toBeCloseTo(slow.velocity.x * 2, 9)
    })
  })

  describe('roll', () => {
    it('is zero with the fingers pointing up', () => {
      expect(Math.abs(info(fixtures.openHand).roll)).toBeLessThan(1e-6)
    })

    it('is positive when the hand turns clockwise on the mirrored screen', () => {
      const fixture = fixtures.openHand
      const hand = firstHand(fixture)
      const aspect = aspectOf(fixture)
      const angle = Math.PI / 6
      const wrist = hand.landmarks[0]
      // Rotate about the wrist in mirrored screen units: frame-height units on both axes, y down.
      const wx = mirrorX(wrist.x) * aspect
      const wy = wrist.y
      const rotated = moved(hand, (p) => {
        const px = mirrorX(p.x) * aspect - wx
        const py = p.y - wy
        const rx = px * Math.cos(angle) - py * Math.sin(angle)
        const ry = px * Math.sin(angle) + py * Math.cos(angle)
        return { ...p, x: mirrorX((rx + wx) / aspect), y: ry + wy }
      })
      expect(landmarksToHandInfo(rotated, aspect, undefined, 0).roll).toBeCloseTo(angle, 6)
    })
  })
})
