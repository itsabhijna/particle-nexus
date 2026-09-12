import { useEffect, useRef } from 'react'
import { ParticleScene } from '../sim/ParticleScene'
import type { ParticleSettings } from '../sim/types'

interface Props {
  settings: ParticleSettings
}

export function ParticleCanvas({ settings }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<ParticleScene | null>(null)

  useEffect(() => {
    const scene = new ParticleScene(hostRef.current!)
    sceneRef.current = scene
    scene.start()
    return () => {
      scene.dispose()
      sceneRef.current = null
    }
  }, [])

  // Runs after the mount effect above, so the first render also applies the initial settings.
  useEffect(() => {
    sceneRef.current?.setSettings(settings)
  }, [settings])

  return <div ref={hostRef} className="canvas-host" />
}
