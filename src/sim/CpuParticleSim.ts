import {
  AdditiveBlending,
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
import { formations } from './formations'
import { assignFaceSlots, FACE_LANDMARK_COUNT, faceLandmarkToStage, faceTargets } from './formations/face'
import type { Vec3 } from './forces'
import { brightness } from './spring'
import { CPU_COUNTS, clampCount, type CountRange, type StageMode } from './stage'
import { StageBase } from './StageBase'
import type { ParticleSettings } from './types'

const BACKGROUND = '#05060b'
const SPRITE_SIZE = 64
const FACE_MIX_TAU = 0.25

interface Field {
  sim: CpuParticles
  geometry: BufferGeometry
  positions: BufferAttribute
  points: Points
  /** The formation's own targets. */
  shape: Float32Array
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
      color: this.settings.baseColor,
      map: this.sprite,
      sizeAttenuation: true,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      vertexColors: true,
    })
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
    this.field.shape = formations[settings.formation](this.field.sim.count)
  }

  protected applyColor(hex: string): void {
    this.material.color.set(hex)
  }

  protected update(dt: number): void {
    const field = this.field
    // PointsMaterial scales a point by half the viewport height over its depth with no tan(fov/2)
    // in the formula, so the stage-unit size is divided by it to land on the same pixels as a sprite.
    const look = this.spriteLook(field.sim.count)
    this.material.size = look.size / Math.tan((this.camera.fov * Math.PI) / 360)
    this.material.opacity = look.opacity
    const liveFace = this.settings.formation === 'face' && this.faceLandmarks !== null
    this.faceMix += ((liveFace ? 1 : 0) - this.faceMix) * (1 - Math.exp(-dt / FACE_MIX_TAU))

    let targets = field.shape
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
        field.blended[i] = field.shape[i] + (field.faceShape[i] - field.shape[i]) * mix
      }
      targets = field.blended
    }
    field.sim.setTargets(targets)
    field.sim.step(dt, { speed: this.settings.baseSpeed, wander: 1, inputs: this.inputs, rotation: this.rotation.elements })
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
    const shape = formations[settings.formation](count)
    const sim = new CpuParticles(count, shape)
    const positions = new BufferAttribute(sim.positions, 3)
    positions.setUsage(DynamicDrawUsage)
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', positions)
    const levels = brightness(count)
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = levels[i]
    geometry.setAttribute('color', new BufferAttribute(colors, 3))
    return {
      sim,
      geometry,
      positions,
      points: new Points(geometry, this.material),
      shape,
      blended: new Float32Array(count * 3),
      faceSlots: assignFaceSlots(count),
      faceShape: new Float32Array(count * 3),
    }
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
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)')
    gradient.addColorStop(0.3, 'rgba(255, 255, 255, 0.6)')
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}
