import { FORMATION_IDS, type FormationId } from '../sim/types'
import { FormationGlyph } from './FormationGlyph'
import { FORMATION_LABELS } from './formations'

interface Props {
  formation: FormationId
  onChange: (formation: FormationId) => void
}

/** The formations as one strip along the bottom of the stage, sized for a finger. */
export function FormationStrip({ formation, onChange }: Props) {
  return (
    <nav className="strip chrome" aria-label="Formation">
      {FORMATION_IDS.map((id) => (
        <label key={id} className="strip-tile">
          <input type="radio" name="formation" value={id} checked={formation === id} onChange={() => onChange(id)} />
          <FormationGlyph id={id} size={24} />
          <span className="strip-caption">{FORMATION_LABELS[id]}</span>
        </label>
      ))}
    </nav>
  )
}
