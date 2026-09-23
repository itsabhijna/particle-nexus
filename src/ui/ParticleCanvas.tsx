import { useEffect, useRef, type RefObject } from 'react'
import { ParticleScene } from '../sim/ParticleScene'
import type { ParticleSettings } from '../sim/types'

interface Props {
  settings: ParticleSettings
  /** Filled while mounted, so the debug overlay can read render FPS without owning the scene. */
  sceneRef: RefObject<ParticleScene | null>
}

export function ParticleCanvas({ settings, sceneRef }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const scene = new ParticleScene(hostRef.current!)
    sceneRef.current = scene
    scene.start()
    return () => {
      scene.dispose()
      sceneRef.current = null
    }
  }, [sceneRef])

  // Runs after the mount effect above, so the first render also applies the initial settings.
  useEffect(() => {
    sceneRef.current?.setSettings(settings)
  }, [sceneRef, settings])

  return <div ref={hostRef} className="canvas-host" />
}
