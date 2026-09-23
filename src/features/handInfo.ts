// TODO: reconcile with handTracking.ts. The reference/ai-studio-export branch did not exist when this was
// written, so the maths below is derived from the HandInfo contract rather than ported from the original.
import type { Landmark, RawHand, RawHandLabel } from '../tracking/types'
import type { HandInfo, Handedness, Vector3 } from './types'
import { cross, dist, normalize, sub } from './vec'

// MediaPipe hand landmark indices.
const WRIST = 0
const INDEX_MCP = 5
const MIDDLE_MCP = 9
const RING_MCP = 13
const PINKY_MCP = 17
const PALM = [WRIST, INDEX_MCP, MIDDLE_MCP, RING_MCP, PINKY_MCP] as const
/** [MCP, tip] for index, middle, ring and pinky. The thumb moves differently and is left out. */
const FINGERS = [
  [INDEX_MCP, 8],
  [MIDDLE_MCP, 12],
  [RING_MCP, 16],
  [PINKY_MCP, 20],
] as const

// Tip-to-wrist over MCP-to-wrist: about 1.0 for a curled finger, 1.9 for an extended one.
const CURLED_RATIO = 1.1
const EXTENDED_RATIO = 1.8

// Nominal vertical field of view of a laptop webcam. Only the metre scale of z and velocity depends on it;
// directions and relative magnitudes do not.
const VERTICAL_FOV = (50 * Math.PI) / 180
const FRAME_HEIGHT_PER_METRE_OF_DEPTH = 2 * Math.tan(VERTICAL_FOV / 2)

/** MediaPipe labels assume a mirrored image; our frames are raw, so its 'Left' is the user's right hand. */
export function correctHandedness(label: RawHandLabel): Handedness {
  return label === 'Left' ? 'right' : 'left'
}

/** Mirrors a normalised image x so it grows toward the user's right. The overlay draws through this same function. */
export function mirrorX(x: number): number {
  return 1 - x
}

/**
 * Turns one detected hand into HandInfo.
 * @param aspect frame width / height, so screen distances can be measured in units of frame height on both axes
 * @param prev   the previous HandInfo of this same hand, for velocity; undefined on the first frame
 * @param dt     seconds since `prev`
 */
export function landmarksToHandInfo(hand: RawHand, aspect: number, prev: HandInfo | undefined, dt: number): HandInfo {
  const image = hand.landmarks
  const world = hand.worldLandmarks
  const handedness = correctHandedness(hand.label)

  const palm = centroid(PALM.map((i) => image[i]))
  const x = mirrorX(palm.x)
  const y = palm.y

  // Metric ruler: the same palm segment measured in metres and in units of frame height.
  const palmMetres = dist(world[WRIST], world[MIDDLE_MCP])
  const palmOnScreen = screenDistance(image[WRIST], image[MIDDLE_MCP], aspect)
  const metresPerScreenUnit = palmOnScreen > 0 ? palmMetres / palmOnScreen : 0
  const z = metresPerScreenUnit / FRAME_HEIGHT_PER_METRE_OF_DEPTH

  const isOpen = mean(
    FINGERS.map(([mcp, tip]) => {
      const base = dist(world[mcp], world[WRIST])
      if (base === 0) return 0
      const ratio = dist(world[tip], world[WRIST]) / base
      return clamp01((ratio - CURLED_RATIO) / (EXTENDED_RATIO - CURLED_RATIO))
    }),
  )

  // Finger axis on the mirrored screen in frame-height units; image y grows downward.
  const axisX = (mirrorX(image[MIDDLE_MCP].x) - mirrorX(image[WRIST].x)) * aspect
  const axisY = image[MIDDLE_MCP].y - image[WRIST].y
  const roll = Math.atan2(axisX, -axisY)

  // MediaPipe's world frame (x to the image's right, y down, z away from the camera) is right-handed, and in
  // any right-handed frame (index MCP − wrist) × (pinky MCP − wrist) points out of a right palm. The left hand
  // is the mirror image, so its product is reversed. Negating all three axes then moves the vector into viewer space.
  const toIndex = sub(world[INDEX_MCP], world[WRIST])
  const toPinky = sub(world[PINKY_MCP], world[WRIST])
  const outOfPalm = normalize(handedness === 'right' ? cross(toIndex, toPinky) : cross(toPinky, toIndex))
  const normal: Vector3 = { x: -outOfPalm.x, y: -outOfPalm.y, z: -outOfPalm.z }

  let velocity: Vector3 = { x: 0, y: 0, z: 0 }
  if (prev && dt > 0) {
    velocity = {
      x: ((x - prev.x) * aspect * metresPerScreenUnit) / dt,
      y: (-(y - prev.y) * metresPerScreenUnit) / dt,
      // A shrinking distance means the hand is coming toward the camera, which is +z in viewer space.
      z: -(z - prev.z) / dt,
    }
  }

  return { x, y, z, isOpen, roll, normal, velocity, handedness, confidence: hand.score }
}

function centroid(points: Landmark[]): Landmark {
  const sum = points.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y, z: acc.z + p.z }), { x: 0, y: 0, z: 0 })
  return { x: sum.x / points.length, y: sum.y / points.length, z: sum.z / points.length }
}

function screenDistance(a: Landmark, b: Landmark, aspect: number): number {
  return Math.hypot((a.x - b.x) * aspect, a.y - b.y)
}

const mean = (values: number[]): number => values.reduce((s, v) => s + v, 0) / values.length

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v))
