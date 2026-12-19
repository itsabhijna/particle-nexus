import type { StageMode } from '../sim/stage'

interface Props {
  /** null until the stage has chosen its backend. */
  mode: StageMode | null
  onStartCamera: () => void
  onWatch: () => void
}

/** The first screen: one sentence, two ways in, and why the camera prompt is about to appear. */
export function StartScreen({ mode, onStartCamera, onWatch }: Props) {
  return (
    <section className="start" aria-label="Welcome">
      <div className="start-card">
        <h1 className="wordmark wordmark-large">
          Particle <em>Nexus</em>
        </h1>
        <p className="start-lead">A field of light that follows your hands.</p>
        <div className="start-actions">
          <button type="button" className="button" onClick={onStartCamera}>
            Start with camera
          </button>
          <button type="button" className="button ghost" onClick={onWatch}>
            Just watch
          </button>
        </div>
        <p className="start-note">Hand tracking runs on this device. No video leaves your browser.</p>
        {mode === 'cpu' ? (
          <p className="start-note">This browser has no WebGPU, so the field runs in reduced mode: up to 20,000 particles over WebGL.</p>
        ) : null}
      </div>
    </section>
  )
}
