import { Fog, Matrix3, Matrix4, PerspectiveCamera, Scene, Vector3, type Camera, type Object3D } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { GestureState } from '../gestures/types'
import { formations, shapeFromRaster, type Raster, type Shape } from './formations'
import { CRISP_MIN_PIXELS, DRIFT_BREATH, FOG_FAR_OFFSET, FOG_NEAR_OFFSET, spriteLook } from './look'
import { driftAccel } from './spring'
import type { Landmark } from '../tracking/types'
import { FORMATION_SPIN } from './formations'
import { INITIAL_INPUTS, stepSimInputs, type SimInputs, type Viewport } from './gestureUniforms'
import { MAX_DT } from './spring'
import type { CountRange, ParticleStage, StageMode } from './stage'
import type { ParticleSettings } from './types'

const FPS_SMOOTHING = 0.1

/** The little both renderers need to agree on. */
export interface StageRenderer {
  setSize(width: number, height: number, updateStyle: boolean): void
  setPixelRatio(ratio: number): void
  render(scene: Object3D, camera: Camera): unknown
  dispose(): void
}

/** The stage's clear colour; fog fades particles toward it. */
export const BACKGROUND = '#05060b'

/**
 * Everything a stage does that does not depend on where the particles live: the camera, the
 * controls, resizing, timing, the formation spin and turning gesture states into inputs.
 */
export abstract class StageBase implements ParticleStage {
  abstract readonly mode: StageMode
  abstract readonly counts: CountRange
  renderFps = 0

  protected readonly host: HTMLElement
  protected readonly canvas: HTMLCanvasElement
  protected readonly scene = new Scene()
  private readonly fog = new Fog(BACKGROUND, 1, 10)
  protected readonly camera = new PerspectiveCamera(50, 1, 0.1, 100)
  protected readonly controls: OrbitControls
  protected settings: ParticleSettings
  protected inputs: SimInputs = INITIAL_INPUTS
  protected faceLandmarks: Landmark[] | null = null
  private raster: Raster | null = null
  /** The formation's spin as a rotation of its targets, so forces and particles stay in world space. */
  protected readonly rotation = new Matrix3()
  private renderer: StageRenderer | null = null
  private observer: ResizeObserver | null = null
  private readonly pixelRatio = Math.min(window.devicePixelRatio, 2)
  private drawingBufferHeight = 1
  private gesture: GestureState | null = null
  private spinAngle = 0
  private readonly spinAxis = new Vector3(0, 1, 0)
  private readonly spinMatrix = new Matrix4()
  private frame = 0
  private lastTime = 0

  constructor(host: HTMLElement, settings: ParticleSettings) {
    this.host = host
    this.settings = settings
    // A fresh canvas per instance: a WebGL context cannot be recreated on a reused element,
    // which matters when React StrictMode mounts twice in development.
    this.canvas = document.createElement('canvas')
    host.appendChild(this.canvas)

    // The camera holds still a little above the stage and each formation turns on its own axis.
    this.camera.position.set(0, 1.8, 8.5)
    this.scene.fog = this.fog
    this.controls = new OrbitControls(this.camera, this.canvas)
    this.controls.enableDamping = true
    this.controls.enablePan = false
    this.controls.rotateSpeed = 0.6
    this.controls.minDistance = 3
    this.controls.maxDistance = 20
    this.controls.minPolarAngle = Math.PI * 0.15
    this.controls.maxPolarAngle = Math.PI * 0.6
    this.resetSpin()
  }

  /** The visible stage at z = 0, in stage units, for the current aspect. */
  get viewport(): Viewport {
    const distance = this.camera.position.length()
    const height = 2 * distance * Math.tan((this.camera.fov * Math.PI) / 360)
    return { width: height * this.camera.aspect, height }
  }

  /** Camera distance to the stage centre: the plane that is in focus and where fog begins. */
  protected get focusDistance(): number {
    return this.camera.position.length()
  }

  /**
   * One particle's diameter in stage units at the stage plane, its peak opacity, and the drift
   * acceleration that breathes it by a fraction of that diameter, for `count` particles.
   */
  protected spriteLook(count: number): { size: number; opacity: number; drift: number } {
    const look = this.settings.look === 'crisp' ? spriteLook(count, this.drawingBufferHeight, CRISP_MIN_PIXELS) : spriteLook(count, this.drawingBufferHeight)
    const size = look.fraction * this.viewport.height
    return { size, opacity: look.opacity, drift: driftAccel(DRIFT_BREATH * size) }
  }

  setSettings(next: ParticleSettings): void {
    const prev = this.settings
    this.settings = next
    if (next.baseColor !== prev.baseColor || next.palette !== prev.palette) this.applyColor(next.baseColor)
    if (next.look !== prev.look) this.applyLook()
    if (next.particleCount !== prev.particleCount) {
      this.rebuild(next)
      this.resetSpin()
    } else if (next.formation !== prev.formation) {
      this.applyFormation(next)
      this.resetSpin()
    }
  }

  setGestureState(state: GestureState): void {
    this.gesture = state
  }

  setFaceLandmarks(landmarks: Landmark[] | null): void {
    this.faceLandmarks = landmarks
  }

  setRaster(raster: Raster | null): void {
    this.raster = raster
    if (this.settings.formation === 'custom') {
      this.applyFormation(this.settings)
      this.resetSpin()
    }
  }

  /** The targets for a formation at a count: the custom one takes the picture's shape once there is one. */
  protected shapeFor(settings: ParticleSettings, count: number): Shape {
    if (settings.formation === 'custom' && this.raster) return shapeFromRaster(count, this.raster)
    return formations[settings.formation](count)
  }

  start(): void {
    this.lastTime = performance.now()
    this.frame = requestAnimationFrame(this.tick)
  }

  dispose(): void {
    cancelAnimationFrame(this.frame)
    this.observer?.disconnect()
    this.controls.dispose()
    this.disposeParticles()
    this.renderer?.dispose()
    this.canvas.remove()
  }

  /** Subclasses call this once their renderer exists. */
  protected attachRenderer(renderer: StageRenderer): void {
    this.renderer = renderer
    renderer.setPixelRatio(this.pixelRatio)
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(this.host)
    this.resize()
  }

  /** Reallocate for a new particle count. */
  protected abstract rebuild(settings: ParticleSettings): void
  /** Point the existing particles at a new formation. */
  protected abstract applyFormation(settings: ParticleSettings): void
  protected abstract applyColor(hex: string): void

  /** Switches blending, depth and alpha test for `settings.look`; per-frame values follow in update. */
  protected abstract applyLook(): void
  /** Advance the particles by dt seconds (already clamped) and draw them. */
  protected abstract update(dt: number): void
  protected abstract disposeParticles(): void

  private resetSpin(): void {
    const { axis } = FORMATION_SPIN[this.settings.formation]
    this.spinAxis.set(axis[0], axis[1], axis[2]).normalize()
    this.spinAngle = 0
    this.rotation.identity()
  }

  private readonly tick = (now: number): void => {
    const elapsed = (now - this.lastTime) / 1000
    this.lastTime = now
    if (elapsed > 0) this.renderFps += (1 / elapsed - this.renderFps) * FPS_SMOOTHING
    const dt = Math.min(elapsed, MAX_DT)

    // Inputs step every frame, not only when a gesture arrives, so gates ease and the push wave travels.
    if (this.gesture) this.inputs = stepSimInputs(this.inputs, this.gesture, this.viewport, dt)

    const { rate } = FORMATION_SPIN[this.settings.formation]
    if (rate > 0) {
      this.spinAngle += rate * this.settings.baseSpeed * dt
      this.rotation.setFromMatrix4(this.spinMatrix.makeRotationAxis(this.spinAxis, this.spinAngle))
    }

    this.fog.near = this.focusDistance + FOG_NEAR_OFFSET
    this.fog.far = this.focusDistance + FOG_FAR_OFFSET
    this.update(dt)
    this.controls.update(dt)
    this.frame = requestAnimationFrame(this.tick)
  }

  private resize(): void {
    const width = this.host.clientWidth
    const height = this.host.clientHeight
    if (width === 0 || height === 0 || !this.renderer) return
    this.renderer.setSize(width, height, false)
    this.drawingBufferHeight = height * this.pixelRatio
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
  }
}
