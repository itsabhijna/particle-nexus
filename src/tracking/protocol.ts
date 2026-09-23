import type { Delegate, TrackerResult } from './types'

export interface InitMessage {
  type: 'init'
  /** Absolute URLs: the worker's own location is not the page's, so relative paths would resolve wrongly. */
  wasmBase: string
  handModel: string
  faceModel: string
}

export interface FrameMessage {
  type: 'frame'
  /** Transferred, never copied. The worker owns and closes it. */
  frame: VideoFrame | ImageBitmap
  timestamp: number
  width: number
  height: number
}

export interface FaceMessage {
  type: 'face'
  enabled: boolean
}

export interface CloseMessage {
  type: 'close'
}

export type ToWorker = InitMessage | FrameMessage | FaceMessage | CloseMessage

export interface ReadyMessage {
  type: 'ready'
  /** The delegate that actually initialised, not the one that was asked for. */
  delegate: Delegate
  fallbackReason?: string
}

export interface ResultMessage {
  type: 'result'
  result: TrackerResult
}

export interface FaceStatusMessage {
  type: 'face'
  enabled: boolean
}

export interface ErrorMessage {
  type: 'error'
  message: string
  /** Fatal errors end the session; non-fatal ones lose one frame. */
  fatal: boolean
}

export type FromWorker = ReadyMessage | ResultMessage | FaceStatusMessage | ErrorMessage
