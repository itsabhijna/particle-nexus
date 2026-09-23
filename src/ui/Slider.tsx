import { useId, type CSSProperties } from 'react'

interface Props {
  label: string
  value: number
  /** Formatted value shown next to the label. */
  display: string
  min: number
  max: number
  step: number
  onChange: (value: number) => void
}

export function Slider({ label, value, display, min, max, step, onChange }: Props) {
  const id = useId()
  const fill = `${((value - min) / (max - min)) * 100}%`
  return (
    <div className="section">
      <label className="section-title" htmlFor={id}>
        {label} <output className="section-value">{display}</output>
      </label>
      <input
        id={id}
        className="range"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ '--fill': fill } as CSSProperties}
      />
    </div>
  )
}
