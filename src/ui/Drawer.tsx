import type { CountRange, StageMode } from '../sim/stage'
import type { ParticleSettings } from '../sim/types'
import type { TrackerStatus } from '../tracking/useTracker'
import { Slider } from './Slider'
import { describeTracking } from './status'

const PRESET_COLOURS = ['#7cc7ff', '#c8a4ff', '#ff7ca8', '#ffb27c', '#fff08a', '#7cffc4', '#f4f6ff']

interface Props {
  open: boolean
  onClose: () => void
  settings: ParticleSettings
  onChange: (next: ParticleSettings) => void
  counts: CountRange
  /** null until the stage has chosen its backend. */
  mode: StageMode | null
  tracking: TrackerStatus
  previewOn: boolean
  onTogglePreview: () => void
  onStartTracking: () => void
  onStopTracking: () => void
  onHideChrome: () => void
  customText: string
  onCustomText: (text: string) => void
  onCustomImage: (file: File) => void
}

/** Everything that is set once and left: particle budget, pace, colour, the camera, the interface itself. */
export function Drawer({
  open,
  onClose,
  settings,
  onChange,
  counts,
  mode,
  tracking,
  previewOn,
  onTogglePreview,
  onStartTracking,
  onStopTracking,
  onHideChrome,
  customText,
  onCustomText,
  onCustomImage,
}: Props) {
  const update = <K extends keyof ParticleSettings>(key: K, value: ParticleSettings[K]) => onChange({ ...settings, [key]: value })
  const trackingActive = tracking.state === 'starting' || tracking.state === 'running'
  const customColour = !PRESET_COLOURS.includes(settings.baseColor.toLowerCase())
  const iridescent = settings.palette === 'iridescent'

  return (
    <aside className={`drawer${open ? ' is-open' : ''}`} aria-label="Controls" aria-hidden={!open} inert={!open}>
      <header className="drawer-head">
        <h2 className="drawer-title">Controls</h2>
        <button type="button" className="icon-button" aria-label="Close controls" onClick={onClose}>
          <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <path d="M5 5l10 10M15 5L5 15" />
          </svg>
        </button>
      </header>

      <Slider
        label="Particles"
        value={settings.particleCount}
        display={settings.particleCount.toLocaleString()}
        min={counts.min}
        max={counts.max}
        step={counts.step}
        onChange={(v) => update('particleCount', v)}
      />

      <div className="section" role="radiogroup" aria-label="Look">
        <p className="section-title">Look</p>
        <div className="segmented">
          {(['crisp', 'glow'] as const).map((look) => (
            <label key={look} className="segment">
              <input type="radio" name="look" value={look} checked={settings.look === look} onChange={() => update('look', look)} />
              <span>{look === 'crisp' ? 'Crisp' : 'Glow'}</span>
            </label>
          ))}
        </div>
      </div>

      <Slider
        label={settings.look === 'crisp' ? 'Brightness' : 'Glow'}
        value={settings.glow}
        display={`${settings.glow.toFixed(1)}×`}
        min={0.4}
        max={4}
        step={0.1}
        onChange={(v) => update('glow', v)}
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
          Colour <span className="section-value">{iridescent ? 'iridescent' : settings.baseColor}</span>
        </p>
        <div className="swatches">
          <label className="swatch swatch-iridescent" title="Iridescent: colour flows across the shape">
            <input type="radio" name="colour" value="iridescent" checked={iridescent} onChange={() => update('palette', 'iridescent')} />
            <span />
          </label>
          {PRESET_COLOURS.map((colour) => (
            <label key={colour} className="swatch" title={colour} style={{ color: colour }}>
              <input
                type="radio"
                name="colour"
                value={colour}
                checked={!iridescent && settings.baseColor.toLowerCase() === colour}
                onChange={() => onChange({ ...settings, baseColor: colour, palette: 'tones' })}
              />
              <span />
            </label>
          ))}
          <label className={`swatch swatch-custom${customColour && !iridescent ? ' is-active' : ''}`} title="Custom colour">
            <input type="color" value={settings.baseColor} onChange={(e) => onChange({ ...settings, baseColor: e.target.value, palette: 'tones' })} />
            <span />
          </label>
        </div>
      </div>

      <div className="section" role="group" aria-label="Your shape">
        <p className="section-title">Your shape</p>
        <input
          type="text"
          className="field"
          value={customText}
          placeholder="Type a word"
          maxLength={24}
          spellCheck={false}
          aria-label="Text for the particles to form"
          onChange={(e) => onCustomText(e.target.value)}
        />
        <label className="button ghost file">
          Use an image
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) onCustomImage(file)
              e.target.value = ''
            }}
          />
        </label>
        <p className="note">Or drop an image anywhere on the stage.</p>
      </div>

      <div className="section" role="group" aria-label="Camera">
        <p className="section-title">
          <span className={`led led-${tracking.state}`} aria-hidden="true" />
          Camera <span className="section-value">{tracking.state === 'error' ? 'error' : describeTracking(tracking)}</span>
        </p>
        {trackingActive ? (
          <button type="button" className="button ghost" onClick={onStopTracking}>
            Stop camera
          </button>
        ) : (
          <button type="button" className="button" onClick={onStartTracking}>
            Start camera
          </button>
        )}
        {tracking.state === 'error' && tracking.error ? <p className="note error">{tracking.error}</p> : null}
        <label className="switch">
          <input type="checkbox" checked={previewOn} onChange={onTogglePreview} />
          <span className="switch-track" aria-hidden="true" />
          <span className="switch-label">
            Camera preview <kbd>C</kbd>
          </span>
        </label>
      </div>

      <div className="section" role="group" aria-label="Interface">
        <p className="section-title">Interface</p>
        <button type="button" className="button ghost" onClick={onHideChrome}>
          Hide the interface
        </button>
        <ul className="keys">
          <li>
            <kbd>H</kbd> show or hide the interface
          </li>
          <li>
            <kbd>C</kbd> camera preview
          </li>
          <li>
            <kbd>D</kbd> tracking details
          </li>
          <li>
            <kbd>Esc</kbd> close this drawer
          </li>
          <li>drag to orbit, scroll to zoom</li>
        </ul>
      </div>

      {mode === 'cpu' ? (
        <p className="note">
          <span className="badge">reduced mode</span> WebGPU is not available in this browser, so the particles run on the CPU over WebGL, capped at
          20,000.
        </p>
      ) : null}
    </aside>
  )
}
