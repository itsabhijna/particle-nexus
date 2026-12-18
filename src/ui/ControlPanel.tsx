import type { GestureState } from '../gestures/types'
import type { CountRange, StageMode } from '../sim/stage'
import { FORMATION_IDS, type FormationId, type ParticleSettings } from '../sim/types'
import type { TrackerStatus } from '../tracking/useTracker'
import { FormationGlyph } from './FormationGlyph'
import { FORMATION_LABELS } from './formations'
import { POWER_LABELS } from './powers'
import { Slider } from './Slider'
import { describeTracking } from './status'

const PRESET_COLOURS = ['#7cc7ff', '#c8a4ff', '#ff7ca8', '#ffb27c', '#fff08a', '#7cffc4', '#f4f6ff']

interface Props {
  settings: ParticleSettings
  onChange: (next: ParticleSettings) => void
  counts: CountRange
  /** null until the stage has chosen its backend. */
  mode: StageMode | null
  tracking: TrackerStatus
  gesture: GestureState
  onStartTracking: () => void
  onStopTracking: () => void
}

export function ControlPanel({ settings, onChange, counts, mode, tracking, gesture, onStartTracking, onStopTracking }: Props) {
  const update = <K extends keyof ParticleSettings>(key: K, value: ParticleSettings[K]) =>
    onChange({ ...settings, [key]: value })
  const trackingActive = tracking.state === 'starting' || tracking.state === 'running'
  const customColour = !PRESET_COLOURS.includes(settings.baseColor.toLowerCase())

  return (
    <aside className="panel" aria-label="Particle controls">
      <header className="panel-head">
        <div className="wordmark-row">
          <h1 className="wordmark">
            Particle <em>Nexus</em>
          </h1>
          <span className="phase-tag">phase 3</span>
        </div>
        <p className="tagline">
          gesture-driven particle field
          {mode === 'cpu' ? (
            <span className="badge" title="WebGPU is not available here, so the particles run on the CPU over WebGL, capped at 20,000.">
              reduced mode
            </span>
          ) : null}
        </p>
      </header>

      <div className="section" role="group" aria-label="Formation">
        <p className="section-title">
          Formation <span className="section-value">{FORMATION_LABELS[settings.formation]}</span>
        </p>
        <div className="formations">
          {FORMATION_IDS.map((id) => (
            <label key={id} className="formation" title={FORMATION_LABELS[id]}>
              <input
                type="radio"
                name="formation"
                value={id}
                checked={settings.formation === id}
                onChange={() => update('formation', id as FormationId)}
              />
              <FormationGlyph id={id} />
              <span className="sr-only">{FORMATION_LABELS[id]}</span>
            </label>
          ))}
        </div>
      </div>

      <Slider
        label="Particles"
        value={settings.particleCount}
        display={settings.particleCount.toLocaleString()}
        min={counts.min}
        max={counts.max}
        step={counts.step}
        onChange={(v) => update('particleCount', v)}
      />

      <Slider
        label="Speed"
        value={settings.baseSpeed}
        display={`${settings.baseSpeed.toFixed(1)}×`}
        min={0.2}
        max={3}
        step={0.1}
        onChange={(v) => update('baseSpeed', v)}
      />

      <div className="section" role="group" aria-label="Colour">
        <p className="section-title">
          Colour <span className="section-value">{settings.baseColor}</span>
        </p>
        <div className="swatches">
          {PRESET_COLOURS.map((colour) => (
            <label key={colour} className="swatch" title={colour} style={{ color: colour }}>
              <input
                type="radio"
                name="colour"
                value={colour}
                checked={settings.baseColor.toLowerCase() === colour}
                onChange={() => update('baseColor', colour)}
              />
              <span />
            </label>
          ))}
          <label className={`swatch swatch-custom${customColour ? ' is-active' : ''}`} title="Custom colour">
            <input type="color" value={settings.baseColor} onChange={(e) => update('baseColor', e.target.value)} />
            <span />
          </label>
        </div>
      </div>

      <div className="section tracking" role="group" aria-label="Hand tracking">
        <p className="section-title">
          <span className={`led led-${tracking.state}`} aria-hidden="true" />
          Tracking <span className="section-value">{tracking.state === 'error' ? 'error' : describeTracking(tracking)}</span>
        </p>
        {trackingActive ? (
          <button type="button" className="button ghost" onClick={onStopTracking}>
            Stop tracking
          </button>
        ) : (
          <button type="button" className="button" onClick={onStartTracking}>
            Start camera tracking
          </button>
        )}
        {tracking.state === 'error' && tracking.error ? <p className="note error">{tracking.error}</p> : null}
      </div>

      <div className="section" role="group" aria-label="Gesture">
        <p className="section-title">
          Gesture{' '}
          <span className={`section-value${gesture.power === 'neutral' ? ' is-muted' : ''}`} aria-live="polite">
            {POWER_LABELS[gesture.power]}
          </span>
        </p>
        <div className="meter" aria-hidden="true">
          <span style={{ width: `${Math.round(gesture.intensity * 100)}%` }} />
        </div>
      </div>

      <footer className="panel-foot">
        <span>
          <kbd>D</kbd> debug overlay
        </span>
        <span>drag to orbit</span>
      </footer>
    </aside>
  )
}
