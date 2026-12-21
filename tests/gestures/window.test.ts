import { describe, expect, it } from 'vitest'
import { GestureWindow } from '../../src/gestures/window'
import { makeHand } from './hands'

const frame = (timestamp: number, sides: ('left' | 'right')[] = ['right']) => ({
  timestamp,
  ...(sides.includes('left') ? { left: makeHand('left') } : {}),
  ...(sides.includes('right') ? { right: makeHand('right') } : {}),
})

describe('GestureWindow', () => {
  it('keeps only the newest frames', () => {
    let window = GestureWindow.empty(3)
    for (let t = 0; t < 5; t++) window = window.push(frame(t))
    expect(window.length).toBe(3)
    expect(window.frames.map((f) => f.timestamp)).toEqual([2, 3, 4])
    expect(window.latest?.timestamp).toBe(4)
  })

  it('never mutates an earlier window', () => {
    const empty = GestureWindow.empty()
    const one = empty.push(frame(1))
    expect(empty.length).toBe(0)
    expect(one.length).toBe(1)
  })

  it('exposes per-hand samples and frames with both hands', () => {
    const window = GestureWindow.of([frame(0, ['left']), frame(1, ['left', 'right']), frame(2, ['right'])])
    expect(window.hand('left')).toHaveLength(2)
    expect(window.hand('right')).toHaveLength(2)
    expect(window.pairs().map((p) => p.timestamp)).toEqual([1])
  })

  it('trims recorded frames to its capacity', () => {
    const window = GestureWindow.of(Array.from({ length: 40 }, (_, t) => frame(t)))
    expect(window.length).toBe(15)
    expect(window.frames[0].timestamp).toBe(25)
  })
})
