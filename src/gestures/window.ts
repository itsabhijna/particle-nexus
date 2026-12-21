import type { HandInfo, Handedness } from '../features/types'
import type { HandFrame } from './types'

/** Half a second at 30 fps: long enough to see an onset, short enough to release quickly. */
export const WINDOW_FRAMES = 15

export interface HandPairSample {
  left: HandInfo
  right: HandInfo
  timestamp: number
}

/**
 * The last few frames of HandInfo. Immutable: `push` returns a new window, so the React side can
 * derive the next state during render without double-counting, and detectors stay pure.
 */
export class GestureWindow {
  readonly frames: readonly HandFrame[]
  readonly capacity: number

  private constructor(frames: readonly HandFrame[], capacity: number) {
    this.frames = frames
    this.capacity = capacity
  }

  static empty(capacity = WINDOW_FRAMES): GestureWindow {
    return new GestureWindow([], capacity)
  }

  /** Builds a window from recorded frames, keeping only the newest `capacity` of them. */
  static of(frames: readonly HandFrame[], capacity = WINDOW_FRAMES): GestureWindow {
    return new GestureWindow(frames.slice(-capacity), capacity)
  }

  push(frame: HandFrame): GestureWindow {
    const drop = Math.max(0, this.frames.length - this.capacity + 1)
    return new GestureWindow([...this.frames.slice(drop), frame], this.capacity)
  }

  get length(): number {
    return this.frames.length
  }

  get latest(): HandFrame | undefined {
    return this.frames[this.frames.length - 1]
  }

  /** Samples of one hand, oldest first, skipping frames in which it was not seen. */
  hand(side: Handedness): HandInfo[] {
    const out: HandInfo[] = []
    for (const frame of this.frames) {
      const sample = frame[side]
      if (sample) out.push(sample)
    }
    return out
  }

  /** Frames in which both hands were seen, oldest first. */
  pairs(): HandPairSample[] {
    const out: HandPairSample[] = []
    for (const { left, right, timestamp } of this.frames) {
      if (left && right) out.push({ left, right, timestamp })
    }
    return out
  }
}
