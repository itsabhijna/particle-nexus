import { useEffect, useRef } from 'react'
import type { GestureState } from '../gestures/types'
import type { Raster } from '../sim/formations'
import { createStage, type ParticleStage } from '../sim/stage'
import type { ParticleSettings } from '../sim/types'
import type { Landmark } from '../tracking/types'

interface Props {
  settings: ParticleSettings
  gesture: GestureState
  faceLandmarks: Landmark[] | null
  raster: Raster | null
  /** Called with the stage once it is running, and with null when it goes away. */
  onStage: (stage: ParticleStage | null) => void
}

export function ParticleCanvas({ settings, gesture, faceLandmarks, raster, onStage }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<ParticleStage | null>(null)
  const latest = useRef({ settings, gesture, faceLandmarks, raster, onStage })
  useEffect(() => {
    latest.current = { settings, gesture, faceLandmarks, raster, onStage }
  })

  useEffect(() => {
    let cancelled = false
    const host = hostRef.current
    if (!host) return
    // Stage creation is asynchronous (WebGPU initialises in the background), so a StrictMode remount
    // may finish creating a stage it no longer wants; cancelled handles that.
    createStage(host, latest.current.settings).then(
      (stage) => {
        if (cancelled) {
          stage.dispose()
          return
        }
        stageRef.current = stage
        stage.setSettings(latest.current.settings)
        stage.setGestureState(latest.current.gesture)
        stage.setFaceLandmarks(latest.current.faceLandmarks)
        stage.setRaster(latest.current.raster)
        stage.start()
        latest.current.onStage(stage)
      },
      (error: unknown) => console.error('[stage] could not start', error),
    )
    return () => {
      cancelled = true
      stageRef.current?.dispose()
      stageRef.current = null
      latest.current.onStage(null)
    }
  }, [])

  useEffect(() => {
    stageRef.current?.setSettings(settings)
  }, [settings])

  useEffect(() => {
    stageRef.current?.setGestureState(gesture)
  }, [gesture])

  useEffect(() => {
    stageRef.current?.setFaceLandmarks(faceLandmarks)
  }, [faceLandmarks])

  useEffect(() => {
    stageRef.current?.setRaster(raster)
  }, [raster])

  return <div ref={hostRef} className="canvas-host" />
}
