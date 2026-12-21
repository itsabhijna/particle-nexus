import {
  AdditiveBlending,
  NormalBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DynamicDrawUsage,
  Points,
  PointsMaterial,
  SRGBColorSpace,
  WebGLRenderer,
} from 'three'
import { CpuParticles } from './CpuParticles'
import { FORMATION_ACCENT, type Shape } from './formations'
import { accentFor, iridescentColors, iridescentWeights } from './palette'
import { assignFaceSlots, FACE_LANDMARK_COUNT, faceLandmarkToStage, faceTargets } from './formations/face'
import type { Vec3 } from './forces'
import { CRISP_ALPHA_TEST, SPRITE_CORE } from './look'
import { brightness } from './spring'
import { CPU_COUNTS, clampCount, type CountRange, type StageMode } from './stage'
import { BACKGROUND, StageBase } from './StageBase'
import type { ParticleSettings } from './types'

const SPRITE_SIZE = 64
const FACE_MIX_TAU = 0.25

interface Field {
  sim: CpuParticles
  geometry: BufferGeometry
  positions: BufferAttribute
  points: Points
  /** The formation's own targets and tones. */
  shape: Shape
  levels: Float32Array
  colors: BufferAttribute
  /** Blend of shape and live face targets, what the sim actually follows. */
  blended: Float32Array
  faceSlots: Float32Array
  faceShape: Float32Array
}

/**
 * The WebGL fallback: the Phase 0 CPU integrator with the force fields in JavaScript, capped where a
 * laptop still keeps 60 fps. Same formations, same conventions, same spring as the GPU stage.
 */
export class CpuParticleSim extends StageBase {
  readonly mode: StageMode = 'cpu'
  readonly counts: CountRange = CPU_COUNTS
  private readonly gl: WebGLRenderer
  private readonly material: PointsMaterial
  private readonly sprite: CanvasTexture
  private field: Field
  private readonly stageLandmarks = new Float32Array(FACE_LANDMARK_COUNT * 3)
  private readonly scratch: Vec3 = { x: 0, y: 0, z: 0 }
  private faceMix = 0

  constructor(host: HTMLElement, settings: ParticleSettings) {
    super(host, { ...settings, particleCount: clampCount(settings.particleCount, CPU_COUNTS) })
    this.gl = new WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance' })
    this.gl.setClearColor(new Color(BACKGROUND))
    this.sprite = softDot()
    this.material = new PointsMaterial({
      color: '#ffffff',
      map: this.sprite,
      sizeAttenuation: true,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      vertexColors: true,
    })
    this.applyLook()
    this.field = this.createField(this.settings)
    this.scene.add(this.field.points)
    this.attachRenderer(this.gl)
  }

  protected rebuild(settings: ParticleSettings): void {
    this.scene.remove(this.field.points)
    this.field.geometry.dispose()
    this.field = this.createField({ ...settings, particleCount: clampCount(settings.particleCount, CPU_COUNTS) })
    this.scene.add(this.field.points)
  }

  protected applyFormation(settings: ParticleSettings): void {
    this.field.shape = this.shapeFor(settings, this.field.sim.count)
    this.paint(this.field)
  }

  protected applyLook(): void {
    const crisp = this.settings.look === 'crisp'
    this.material.transparent = !crisp
    this.material.depthWrite = crisp
    this.material.blending = crisp ? NormalBlending : AdditiveBlending
    this.material.alphaTest = crisp ? CRISP_ALPHA_TEST : 0
    this.material.needsUpdate = true
  }

  protected applyColor(): void {
    this.paint(this.field)
  }

  /** Vertex colours: the base mixed toward its accent by the formation's tone, times brightness. */
  private paint(field: Field): void {
    if (this.settings.palette === 'iridescent') {
      this.paintIridescent(field)
      return
    }
    const base = new Color(this.settings.baseColor)
    const accent = accentFor(this.settings.baseColor, FORMATION_ACCENT[this.settings.formation])
    const { tones } = field.shape
    const colors = field.colors.array as Float32Array
    for (let i = 0; i < field.levels.length; i++) {
      const t = tones[i]
      const level = field.levels[i]
      colors[i * 3] = (base.r + (accent.r - base.r) * t) * level
      colors[i * 3 + 1] = (base.g + (accent.g - base.g) * t) * level
      colors[i * 3 + 2] = (base.b + (accent.b - base.b) * t) * level
    }
    field.colors.needsUpdate = true
  }

  private paintTime = 0

  /** The same colour field as the GPU shader, from each particle's current position. */
  private paintIridescent(field: Field): void {
    const [a, b, c] = iridescentColors(this.settings.baseColor)
    const p = field.sim.positions
    const colors = field.colors.array as Float32Array
    for (let i = 0; i < field.levels.length; i++) {
      const [g1, g2] = iridescentWeights(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], this.paintTime)
      const level = field.levels[i]
      const r = a.r + (b.r - a.r) * g1
      const g = a.g + (b.g - a.g) * g1
      const bl = a.b + (b.b - a.b) * g1
      colors[i * 3] = (r + (c.r - r) * g2) * level
      colors[i * 3 + 1] = (g + (c.g - g) * g2) * level
      colors[i * 3 + 2] = (bl + (c.b - bl) * g2) * level
    }
    field.colors.needsUpdate = true
  }

  protected update(dt: number): void {
    const field = this.field
    this.paintTime += dt * this.settings.baseSpeed
    if (this.settings.palette === 'iridescent') this.paintIridescent(field)
    // PointsMaterial scales a point by half the viewport height over its depth with no tan(fov/2)
    // in the formula, so the stage-unit size is divided by it to land on the same pixels as a sprite.
    const look = this.spriteLook(field.sim.count)
    this.material.size = look.size / Math.tan((this.camera.fov * Math.PI) / 360)
    const crisp = this.settings.look === 'crisp'
    this.material.opacity = crisp ? 1 : Math.min(1, look.opacity * this.settings.glow)
    this.material.color.setScalar(crisp ? this.settings.glow / 1.6 : 1)
    const liveFace = this.settings.formation === 'face' && this.faceLandmarks !== null
    this.faceMix += ((liveFace ? 1 : 0) - this.faceMix) * (1 - Math.exp(-dt / FACE_MIX_TAU))

    let targets = field.shape.positions
    if (this.faceMix > 0.001) {
      if (liveFace && this.faceLandmarks) {
        const viewport = this.viewport
        for (let i = 0; i < FACE_LANDMARK_COUNT; i++) {
          const point = faceLandmarkToStage(this.faceLandmarks[i], viewport, this.scratch)
          this.stageLandmarks[i * 3] = point.x
          this.stageLandmarks[i * 3 + 1] = point.y
          this.stageLandmarks[i * 3 + 2] = point.z
        }
        faceTargets(field.faceSlots, this.stageLandmarks, field.faceShape)
      }
      const mix = this.faceMix
      for (let i = 0; i < field.blended.length; i++) {
        field.blended[i] = field.shape.positions[i] + (field.faceShape[i] - field.shape.positions[i]) * mix
      }
      targets = field.blended
    }
    field.sim.setTargets(targets)
    field.sim.step(dt, {
      speed: this.settings.baseSpeed,
      drift: look.drift,
      inputs: this.inputs,
      rotation: this.rotation.elements,
      spins: field.shape.spins,
    })
    field.positions.needsUpdate = true
    this.gl.render(this.scene, this.camera)
  }

  protected disposeParticles(): void {
    this.field.geometry.dispose()
    this.material.dispose()
    this.sprite.dispose()
  }

  private createField(settings: ParticleSettings): Field {
    const count = settings.particleCount
    const shape = this.shapeFor(settings, count)
    const sim = new CpuParticles(count, shape.positions)
    const positions = new BufferAttribute(sim.positions, 3)
    positions.setUsage(DynamicDrawUsage)
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', positions)
    const colors = new BufferAttribute(new Float32Array(count * 3), 3)
    geometry.setAttribute('color', colors)
    const field: Field = {
      sim,
      geometry,
      positions,
      points: new Points(geometry, this.material),
      shape,
      levels: brightness(count),
      colors,
      blended: new Float32Array(count * 3),
      faceSlots: assignFaceSlots(count),
      faceShape: new Float32Array(count * 3),
    }
    this.paint(field)
    return field
  }
}

/** A radial falloff sprite so points render as soft glows rather than hard squares. */
function softDot(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = SPRITE_SIZE
  canvas.height = SPRITE_SIZE
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const half = SPRITE_SIZE / 2
    const gradient = ctx.createRadialGradient(half, half, 0, half, half, half)
    // The same solid core and thin edge as the GPU sprite.
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)')
    gradient.addColorStop(SPRITE_CORE * 2, 'rgba(255, 255, 255, 1)')
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}
