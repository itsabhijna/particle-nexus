export const FORMATION_IDS = ['saturn', 'galaxy', 'helix', 'tunnel', 'heart', 'sunflower', 'swarm'] as const

export type FormationId = (typeof FORMATION_IDS)[number]

export interface ParticleSettings {
  /** Changing this reallocates every buffer, so the UI should step it coarsely. */
  particleCount: number
  /** Multiplies spring stiffness, drift and orbit speed. 1 is the reference pace. */
  baseSpeed: number
  /** CSS hex colour shared by every particle. */
  baseColor: string
  formation: FormationId
}

// The CPU integrator is comfortable to ~50k on a laptop; the GPU sim in Phase 3 lifts this cap.
export const PARTICLE_COUNT_RANGE = { min: 1000, max: 50000, step: 1000 } as const

export const DEFAULT_SETTINGS: ParticleSettings = {
  particleCount: 8000,
  baseSpeed: 1,
  baseColor: '#7cc7ff',
  formation: 'galaxy',
}
