import { FORMATION_IDS, PARTICLE_COUNT_RANGE, type FormationId, type ParticleSettings } from '../sim/types'
import type { TrackerStatus } from '../tracking/useTracker'
import { describeTracking } from './status'

const FORMATION_LABELS: Record<FormationId, string> = {
  saturn: 'Saturn',
  galaxy: 'Spiral galaxy',
  helix: 'Double helix',
  tunnel: 'Vortex tunnel',
  heart: 'Heart',
  sunflower: 'Sunflower',
  swarm: 'Bio swarm',
}

interface Props {
  settings: ParticleSettings
  onChange: (next: ParticleSettings) => void
  tracking: TrackerStatus
  onStartTracking: () => void
  onStopTracking: () => void
}

export function ControlPanel({ settings, onChange, tracking, onStartTracking, onStopTracking }: Props) {
  const trackingActive = tracking.state === 'starting' || tracking.state === 'running'
  const update = <K extends keyof ParticleSettings>(key: K, value: ParticleSettings[K]) =>
    onChange({ ...settings, [key]: value })

  return (
    <aside className="panel" aria-label="Particle controls">
      <h1>Particle Nexus</h1>

      <label>
        <span>Formation</span>
        <select value={settings.formation} onChange={(e) => update('formation', e.target.value as FormationId)}>
          {FORMATION_IDS.map((id) => (
            <option key={id} value={id}>
              {FORMATION_LABELS[id]}
            </option>
          ))}
        </select>
      </label>

      <label>
        <span>
          Particles <output>{settings.particleCount.toLocaleString()}</output>
        </span>
        <input
          type="range"
          min={PARTICLE_COUNT_RANGE.min}
          max={PARTICLE_COUNT_RANGE.max}
          step={PARTICLE_COUNT_RANGE.step}
          value={settings.particleCount}
          onChange={(e) => update('particleCount', Number(e.target.value))}
        />
      </label>

      <label>
        <span>
          Speed <output>{settings.baseSpeed.toFixed(1)}×</output>
        </span>
        <input
          type="range"
          min={0.2}
          max={3}
          step={0.1}
          value={settings.baseSpeed}
          onChange={(e) => update('baseSpeed', Number(e.target.value))}
        />
      </label>

      <label>
        <span>Colour</span>
        <input type="color" value={settings.baseColor} onChange={(e) => update('baseColor', e.target.value)} />
      </label>

      <section className="panel-tracking" aria-label="Hand tracking">
        <span>
          Tracking <output>{describeTracking(tracking)}</output>
        </span>
        {trackingActive ? (
          <button type="button" onClick={onStopTracking}>
            Stop tracking
          </button>
        ) : (
          <button type="button" onClick={onStartTracking}>
            Start camera tracking
          </button>
        )}
      </section>

      <p className="hint">Particles are the Phase 0 CPU stand-in; tracked hands do not drive them yet. D toggles the debug overlay. Drag to orbit.</p>
    </aside>
  )
}
