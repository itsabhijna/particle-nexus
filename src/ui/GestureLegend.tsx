import type { ReactNode } from 'react'
import type { Gesture, GestureState } from '../gestures/types'
import { POWER_LABELS } from './powers'

/** The five gestures in the order they are easiest to learn, each with the one line that teaches it. */
const LEGEND: ReadonlyArray<{ gesture: Gesture; how: string }> = [
  { gesture: 'attract', how: 'One open hand, held still' },
  { gesture: 'qiBall', how: 'Two palms facing each other' },
  { gesture: 'push', how: 'Push both palms forward' },
  { gesture: 'clouds', how: 'Sweep both hands sideways' },
  { gesture: 'spiral', how: 'Draw a circle with one hand' },
]

// 24×24 line glyphs, schematic enough to read at 22px.
const GLYPHS: Record<Gesture, () => ReactNode> = {
  attract: () => (
    <>
      <path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12M11 11V4.5a1.5 1.5 0 0 1 3 0V12M14 11.5V6a1.5 1.5 0 0 1 3 0v7" />
      <path d="M8 13l-1.8-2.4a1.4 1.4 0 0 0-2.3 1.6L7.5 18a6 6 0 0 0 5 3h1.5a4.5 4.5 0 0 0 4.5-4.5V13" />
    </>
  ),
  qiBall: () => (
    <>
      <path d="M6 5c-2.5 2.2-2.5 11.8 0 14" />
      <path d="M18 5c2.5 2.2 2.5 11.8 0 14" />
      <circle cx="12" cy="12" r="3" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  push: () => (
    <>
      <path d="M7 14V8a1.3 1.3 0 0 1 2.6 0v5M9.6 13V6a1.3 1.3 0 0 1 2.6 0v7M12.2 13V7a1.3 1.3 0 0 1 2.6 0v6" />
      <path d="M7 14l-1.4-1.7a1.3 1.3 0 0 0-2 1.6L6 18.5A5 5 0 0 0 10.3 21h1.4a4.3 4.3 0 0 0 4.3-4.3V14" />
      <path d="M19 6l2 2-2 2M21 8h-3.5" />
    </>
  ),
  clouds: () => (
    <>
      <path d="M7 15h9a3 3 0 0 0 .4-6A4.5 4.5 0 0 0 8 8.5 3.3 3.3 0 0 0 7 15Z" />
      <path d="M4 19h12M14 17l2 2-2 2" />
    </>
  ),
  spiral: () => (
    <>
      <path d="M12 12c0-1.6 1.6-2.4 2.8-1.4 1.6 1.4.8 4-1.4 4.6-3 .8-5.6-1.8-5-4.8.8-3.8 5.6-5.2 8.6-2.8 3.6 2.8 3 8.4-1 10.6" />
      <path d="M13.6 18.6l2.4-.4.4 2.4" />
    </>
  ),
}

interface Props {
  gesture: GestureState
  trackingRunning: boolean
}

/** What the hands can do, with the active gesture lit: the one piece of chrome a newcomer needs. */
export function GestureLegend({ gesture, trackingRunning }: Props) {
  return (
    <aside className={`legend chrome${trackingRunning ? '' : ' is-dormant'}`} aria-label="Gestures">
      {LEGEND.map(({ gesture: id, how }) => {
        const active = gesture.power === id
        return (
          <div key={id} className={`legend-card${active ? ' is-active' : ''}`} aria-current={active ? 'true' : undefined}>
            <svg className="legend-glyph" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {GLYPHS[id]()}
            </svg>
            <span className="legend-text">
              <span className="legend-name">{POWER_LABELS[id]}</span>
              <span className="legend-how">{how}</span>
            </span>
            <span className="legend-meter" aria-hidden="true">
              <span style={{ width: active ? `${Math.round(gesture.intensity * 100)}%` : '0%' }} />
            </span>
          </div>
        )
      })}
      {trackingRunning ? null : <p className="legend-hint">Start the camera to use gestures</p>}
    </aside>
  )
}
