import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DynamicDrawUsage,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { CpuParticles, MAX_DT } from './CpuParticles'
import { formations } from './formations'
import { mulberry32 } from './random'
import { DEFAULT_SETTINGS, type ParticleSettings } from './types'

const BACKGROUND = '#05060b'
const FPS_SMOOTHING = 0.1
const SPRITE_SIZE = 64

interface Field {
  sim: CpuParticles
  geometry: BufferGeometry
  positions: BufferAttribute
  points: Points
}

/**
 * Owns the renderer, camera and CPU simulation for one host element.
 * React only mounts it and forwards settings; nothing here knows about React.
 */
export class ParticleScene {
  private readonly canvas: HTMLCanvasElement
  private readonly renderer: WebGLRenderer
  private readonly scene = new Scene()
  private readonly camera = new PerspectiveCamera(50, 1, 0.1, 100)
  private readonly controls: OrbitControls
  private readonly material: PointsMaterial
  private readonly sprite: CanvasTexture
  private readonly observer: ResizeObserver
  private readonly host: HTMLElement
  private field: Field
  private settings: ParticleSettings = DEFAULT_SETTINGS
  private frame = 0
  private lastTime = 0
  /** Rendered frames per second, smoothed. Read by the debug overlay. */
  renderFps = 0

  constructor(host: HTMLElement) {
    this.host = host
    // A fresh canvas per instance: a WebGL context cannot be recreated on a reused element,
    // which matters when React StrictMode mounts twice in development.
    this.canvas = document.createElement('canvas')
    host.appendChild(this.canvas)

    this.renderer = new WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setClearColor(new Color(BACKGROUND))

    this.camera.position.set(0, 1.8, 7.5)
    this.controls = new OrbitControls(this.camera, this.canvas)
    this.controls.enableDamping = true
    this.controls.enablePan = false
    this.controls.autoRotate = true
    this.controls.minDistance = 3
    this.controls.maxDistance = 20

    this.sprite = softDot()
    this.material = new PointsMaterial({
      color: this.settings.baseColor,
      map: this.sprite,
      size: 0.075,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.9,
      blending: AdditiveBlending,
      depthWrite: false,
      // Per-particle brightness lives in the colour attribute; the material colour stays the tint.
      vertexColors: true,
    })

    this.field = this.createField(this.settings)
    this.scene.add(this.field.points)

    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(host)
    this.resize()
  }

  setSettings(next: ParticleSettings): void {
    const prev = this.settings
    this.settings = next
    if (next.baseColor !== prev.baseColor) this.material.color.set(next.baseColor)
    if (next.particleCount !== prev.particleCount) {
      this.scene.remove(this.field.points)
      this.field.geometry.dispose()
      this.field = this.createField(next)
      this.scene.add(this.field.points)
    } else if (next.formation !== prev.formation) {
      this.field.sim.setTargets(formations[next.formation](next.particleCount))
    }
  }

  start(): void {
    this.lastTime = performance.now()
    this.frame = requestAnimationFrame(this.tick)
  }

  dispose(): void {
    cancelAnimationFrame(this.frame)
    this.observer.disconnect()
    this.controls.dispose()
    this.field.geometry.dispose()
    this.material.dispose()
    this.sprite.dispose()
    this.renderer.dispose()
    this.canvas.remove()
  }

  private createField(settings: ParticleSettings): Field {
    const sim = new CpuParticles(settings.particleCount, formations[settings.formation](settings.particleCount))
    // The attribute wraps the simulation buffer directly; each frame only flags it for upload.
    const positions = new BufferAttribute(sim.positions, 3)
    positions.setUsage(DynamicDrawUsage)
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', positions)
    geometry.setAttribute('color', new BufferAttribute(brightness(settings.particleCount), 3))
    return { sim, geometry, positions, points: new Points(geometry, this.material) }
  }

  private readonly tick = (now: number): void => {
    const elapsed = (now - this.lastTime) / 1000
    this.lastTime = now
    if (elapsed > 0) this.renderFps += (1 / elapsed - this.renderFps) * FPS_SMOOTHING
    const dt = Math.min(elapsed, MAX_DT)
    this.field.sim.step(dt, { speed: this.settings.baseSpeed, wander: 1 })
    this.field.positions.needsUpdate = true
    this.controls.autoRotateSpeed = 0.5 * this.settings.baseSpeed
    this.controls.update(dt)
    this.renderer.render(this.scene, this.camera)
    this.frame = requestAnimationFrame(this.tick)
  }

  private resize(): void {
    const width = this.host.clientWidth
    const height = this.host.clientHeight
    if (width === 0 || height === 0) return
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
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

/** Grey per-particle multipliers: many dim, a few bright, so the field has depth instead of a flat glow. */
function brightness(count: number): Float32Array {
  const out = new Float32Array(count * 3)
  const rand = mulberry32(99)
  for (let i = 0; i < count; i++) {
    const level = 0.35 + 0.65 * rand() ** 2
    out[i * 3] = level
    out[i * 3 + 1] = level
    out[i * 3 + 2] = level
  }
  return out
}
