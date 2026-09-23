import type { TrackerStatus } from '../tracking/useTracker'

/** One wording for tracker state, shared by the control panel and the debug overlay. */
export function describeTracking(status: TrackerStatus): string {
  switch (status.state) {
    case 'off':
      return 'off'
    case 'starting':
      return 'starting…'
    case 'running':
      return `${status.delegate ?? '…'} · ${status.fps.toFixed(0)} fps`
    case 'error':
      return `error: ${status.error ?? 'unknown'}`
  }
}
