import type { StageMode } from '../sim/stage'
import type { FormationId } from '../sim/types'
import type { TrackerStatus } from '../tracking/useTracker'
import { FORMATION_LABELS } from './formations'
import { describeTracking } from './status'

interface Props {
  formation: FormationId
  mode: StageMode | null
  tracking: TrackerStatus
  drawerOpen: boolean
  onToggleDrawer: () => void
  onStartTracking: () => void
  onStopTracking: () => void
}

/** The slim bar that stays: a way into the controls, where we are, and whether the camera sees. */
export function TopBar({ formation, mode, tracking, drawerOpen, onToggleDrawer, onStartTracking, onStopTracking }: Props) {
  const active = tracking.state === 'starting' || tracking.state === 'running'
  return (
    <header className="topbar chrome">
      <div className="topbar-side">
        <button type="button" className="icon-button" aria-label="Controls" aria-expanded={drawerOpen} onClick={onToggleDrawer}>
          <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <path d="M3 6h14M3 10h14M3 14h14" />
          </svg>
        </button>
        <span className="wordmark wordmark-small">
          Particle <em>Nexus</em>
        </span>
        {mode === 'cpu' ? (
          <span className="badge" title="WebGPU is not available here, so the particles run on the CPU over WebGL, capped at 20,000.">
            reduced mode
          </span>
        ) : null}
      </div>
      <p className="topbar-title" aria-live="polite">
        {FORMATION_LABELS[formation]}
      </p>
      <div className="topbar-side topbar-end">
        <span className={`tracking-state${tracking.state === 'error' ? ' is-error' : ''}`} title={tracking.error}>
          <span className={`led led-${tracking.state}`} aria-hidden="true" />
          {tracking.state === 'off' ? 'camera off' : tracking.state === 'error' ? 'camera error' : describeTracking(tracking)}
        </span>
        {active ? (
          <button type="button" className="button ghost small" onClick={onStopTracking}>
            Stop camera
          </button>
        ) : (
          <button type="button" className="button small" onClick={onStartTracking}>
            Start camera
          </button>
        )}
      </div>
    </header>
  )
}
