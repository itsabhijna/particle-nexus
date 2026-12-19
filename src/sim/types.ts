export const FORMATION_IDS = ['saturn', 'galaxy', 'helix', 'tunnel', 'heart', 'sunflower', 'swarm', 'face', 'custom'] as const

export type FormationId = (typeof FORMATION_IDS)[number]

export interface ParticleSettings {
  /** Changing this reallocates every buffer, so the UI steps it coarsely. The stage clamps it to its range. */
  particleCount: number
  /** Multiplies spring stiffness, drift and spin. 1 is the reference pace. */
  baseSpeed: number
  /** CSS hex colour shared by every particle. */
  baseColor: string
  formation: FormationId
}

export const DEFAULT_SETTINGS: ParticleSettings = {
  particleCount: 500_000,
  baseSpeed: 1,
  baseColor: '#7cc7ff',
  formation: 'galaxy',
}
