export type FrameSourceKind = 'track-processor' | 'image-bitmap'

export interface FrameSource {
  kind: FrameSourceKind
  stop(): void
}

export type FrameHandler = (frame: VideoFrame | ImageBitmap, timestamp: number, width: number, height: number) => void

type TrackProcessor = { readable: ReadableStream<VideoFrame> }
type TrackProcessorConstructor = new (init: { track: MediaStreamTrack }) => TrackProcessor

export function openCamera(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
    audio: false,
  })
}

/**
 * Streams camera frames to `onFrame`. `shouldSend` is the back-pressure valve: while it returns false,
 * frames are closed on the spot instead of being handed on, so a slow worker never builds a queue.
 */
export function startFrameSource(
  stream: MediaStream,
  video: HTMLVideoElement,
  shouldSend: () => boolean,
  onFrame: FrameHandler,
): FrameSource {
  const track = stream.getVideoTracks()[0]
  // Chrome and Edge hand out VideoFrames straight from the track: no pixel copy and no video element in the loop.
  const Processor = (globalThis as { MediaStreamTrackProcessor?: TrackProcessorConstructor }).MediaStreamTrackProcessor
  if (track && Processor) return readTrack(new Processor({ track }), shouldSend, onFrame)
  return captureBitmaps(video, shouldSend, onFrame)
}

function readTrack(processor: TrackProcessor, shouldSend: () => boolean, onFrame: FrameHandler): FrameSource {
  const reader = processor.readable.getReader()
  let live = true
  const pump = async (): Promise<void> => {
    while (live) {
      const { value: frame, done } = await reader.read()
      if (done || !frame) return
      if (!live || !shouldSend()) {
        frame.close()
        continue
      }
      onFrame(frame, performance.now(), frame.displayWidth, frame.displayHeight)
    }
  }
  pump().catch(() => {
    // The stream errors when the track stops; there is nothing left to do.
  })
  return {
    kind: 'track-processor',
    stop() {
      live = false
      reader.cancel().catch(() => {})
    },
  }
}

function captureBitmaps(video: HTMLVideoElement, shouldSend: () => boolean, onFrame: FrameHandler): FrameSource {
  let live = true
  let pending = false
  let frame = 0
  const tick = (): void => {
    if (!live) return
    frame = requestAnimationFrame(tick)
    if (pending || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !shouldSend()) return
    pending = true
    createImageBitmap(video).then(
      (bitmap) => {
        pending = false
        if (!live || !shouldSend()) {
          bitmap.close()
          return
        }
        onFrame(bitmap, performance.now(), bitmap.width, bitmap.height)
      },
      () => {
        pending = false
      },
    )
  }
  frame = requestAnimationFrame(tick)
  return {
    kind: 'image-bitmap',
    stop() {
      live = false
      cancelAnimationFrame(frame)
    },
  }
}
