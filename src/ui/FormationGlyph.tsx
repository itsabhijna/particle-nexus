import type { ReactNode } from 'react'
import type { FormationId } from '../sim/types'

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))

// 24×24 line glyphs, one per formation. Kept schematic so they read at 20px.
const GLYPHS: Record<FormationId, () => ReactNode> = {
  saturn: () => (
    <>
      <circle cx="12" cy="12" r="4.5" />
      <ellipse cx="12" cy="12" rx="10" ry="3" transform="rotate(-18 12 12)" />
    </>
  ),
  galaxy: () => (
    <>
      <path d="M12 12c0-4 3.5-6.5 8-5" />
      <path d="M12 12c0 4-3.5 6.5-8 5" />
      <path d="M12 12c4 0 6.5 3.5 5 8" />
      <path d="M12 12c-4 0-6.5-3.5-5-8" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
  helix: () => (
    <>
      <path d="M6 3c8 4 8 14 0 18" />
      <path d="M18 3c-8 4-8 14 0 18" />
      <path d="M8.5 8.5h7M7 12h10M8.5 15.5h7" />
    </>
  ),
  tunnel: () => (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12.6" cy="12" r="5.6" />
      <circle cx="13.2" cy="12" r="2.4" />
    </>
  ),
  heart: () => <path d="M12 20c-5.5-4.3-8.5-7.3-8.5-11A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8.5 2c0 3.7-3 6.7-8.5 11Z" />,
  sunflower: () => (
    <>
      {Array.from({ length: 16 }, (_, i) => {
        const r = 1.5 + 7.5 * Math.sqrt((i + 0.5) / 16)
        const a = i * GOLDEN_ANGLE
        return <circle key={i} cx={12 + r * Math.cos(a)} cy={12 + r * Math.sin(a)} r="1.3" fill="currentColor" stroke="none" />
      })}
    </>
  ),
  swarm: () => (
    <>
      {[
        [6, 8, 1.6],
        [10, 5, 1.1],
        [15, 7, 1.4],
        [18, 12, 1.1],
        [14, 13, 1.8],
        [8, 15, 1.2],
        [12, 19, 1.5],
        [17, 17, 1],
      ].map(([x, y, r]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="currentColor" stroke="none" />
      ))}
    </>
  ),
  face: () => (
    <>
      <ellipse cx="12" cy="12" rx="7" ry="9" />
      <circle cx="9.2" cy="10.2" r="1" fill="currentColor" stroke="none" />
      <circle cx="14.8" cy="10.2" r="1" fill="currentColor" stroke="none" />
      <path d="M9 15.5c1.8 1.6 4.2 1.6 6 0" />
    </>
  ),
  custom: () => (
    <>
      <rect x="3" y="4.5" width="18" height="15" rx="2.5" />
      <path d="M6 16l4-5.5 3 3.8 2-2.3L18 16" />
      <circle cx="15.5" cy="8.5" r="1.3" fill="currentColor" stroke="none" />
    </>
  ),
}

export function FormationGlyph({ id, size = 20 }: { id: FormationId; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      {GLYPHS[id]()}
    </svg>
  )
}
