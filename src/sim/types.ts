export const FORMATION_IDS = ['saturn', 'galaxy', 'helix', 'tunnel', 'heart', 'sunflower', 'swarm', 'face', 'custom'] as const

export type FormationId = (typeof FORMATION_IDS)[number]

/**
 * How a particle is drawn. `crisp`: an opaque disc that hides what is behind it, no depth of field,
 * so every particle is a sharp dot. `glow`: additive light that builds where particles crowd, with a
 * depth of field, softer and dreamier.
 */
export type Look = 'crisp' | 'glow'

/** `iridescent`: colour flows across the shape as one field. `tones`: the formation's own two colours. */
export type Palette = 'iridescent' | 'tones'

export interface ParticleSettings {
  /** Changing this reallocates every buffer, so the UI steps it coarsely. The stage clamps it to its range. */
  particleCount: number
  /** Multiplies spring stiffness, drift and spin. 1 is the reference pace. */
  baseSpeed: number
  /** Multiplies every particle's brightness. 1 is the exposure the look rule computes; more clips sooner. */
  glow: number
  look: Look
  palette: Palette
  /** CSS hex colour shared by every particle. */
  baseColor: string
  formation: FormationId
}

export const DEFAULT_SETTINGS: ParticleSettings = {
  particleCount: 500_000,
  baseSpeed: 1,
  glow: 1.6,
  look: 'crisp',
  palette: 'iridescent',
  baseColor: '#7cc7ff',
  formation: 'galaxy',
}
