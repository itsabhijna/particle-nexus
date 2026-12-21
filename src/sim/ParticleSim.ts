import {
  AdditiveBlending,
  NormalBlending,
  RenderPipeline,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Matrix3,
  Sprite,
  SpriteNodeMaterial,
  Vector3,
  Vector4,
  WebGPURenderer,
  type ComputeNode,
  type Node,
  type StorageBufferNode,
} from 'three/webgpu'
import {
  abs,
  cos,
  exp,
  float,
  Fn,
  instancedArray,
  instanceIndex,
  length,
  max,
  mix,
  modelViewMatrix,
  saturate,
  sin,
  smoothstep,
  uniform,
  uniformArray,
  uv,
  varying,
  vec3,
  vec4,
  pass,
} from 'three/tsl'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { FORMATION_ACCENT, type Shape } from './formations'
import { accentFor, IRIDESCENT, iridescentColors } from './palette'
import { assignFaceSlots, FACE_LANDMARK_COUNT, faceLandmarkToStage } from './formations/face'
import {
  ATTRACT_RANGE,
  ATTRACT_STRENGTH,
  CLOUDS_GAIN,
  NEAR,
  PUSH_STRENGTH,
  PUSH_THICKNESS,
  QI_RANGE,
  QI_STRENGTH,
  QI_SWIRL,
  SPIRAL_PULL,
  SPIRAL_RANGE,
  SPIRAL_STRENGTH,
  type Vec3,
} from './forces'
import { brightness, phases, scatter, springCoefficients } from './spring'
import { BLOOM, BOKEH_GAIN, CRISP_ALPHA_TEST, FOCUS_RANGE, SPRITE_CORE } from './look'
import { clampCount, GPU_COUNTS, type CountRange, type StageMode } from './stage'
import { BACKGROUND, StageBase } from './StageBase'
import type { ParticleSettings } from './types'

const FACE_MIX_TAU = 0.25
/** Far enough behind the field that the push term is exactly zero while no wave travels. */
const IDLE_FRONT = -1000

type StorageVec3 = StorageBufferNode<'vec3'>
type StorageVec4 = StorageBufferNode<'vec4'>

interface Field {
  count: number
  positions: StorageVec3
  velocities: StorageVec3
  targets: StorageVec3
  seeds: StorageVec4
  slots: StorageVec3
  update: ComputeNode
  material: SpriteNodeMaterial
  sprite: Sprite
}

/**
 * The GPU stage. Every particle lives in storage buffers and is advanced by one TSL compute dispatch
 * per frame: force-field kicks, the breathing drift, then the closed-form spring toward its
 * (spun, possibly face-blended) target. Rendering is one instanced sprite draw.
 */
export class GpuParticleSim extends StageBase {
  readonly mode: StageMode = 'gpu'
  readonly counts: CountRange = GPU_COUNTS
  private readonly gpu: WebGPURenderer
  // The scene renders crisp, then its bright parts are blurred into a halo on top: dots and glow both.
  private pipeline: RenderPipeline | null = null
  private bloomNode: ReturnType<typeof bloom> | null = null
  private field: Field | null = null
  private faceMix = 0
  private readonly scratch: Vec3 = { x: 0, y: 0, z: 0 }

  // One uniform set, written once per frame from SimInputs and the settings.
  private readonly u = {
    dt: uniform(0),
    time: uniform(0),
    spring: uniform(new Vector4()),
    breath: uniform(0),
    bokehGain: uniform(BOKEH_GAIN),
    exposure: uniform(1),
    rotation: uniform(new Matrix3()),
    faceMix: uniform(0),
    color: uniform(new Color('#7cc7ff')),
    accent: uniform(new Color('#7cc7ff')),
    iridescent: uniform(1),
    iriA: uniform(new Color('#7cc7ff')),
    iriB: uniform(new Color('#7cc7ff')),
    iriC: uniform(new Color('#7cc7ff')),
    gateAttract: uniform(0),
    gateQi: uniform(0),
    gateSpiral: uniform(0),
    gateClouds: uniform(0),
    gatePush: uniform(0),
    attractHand: uniform(new Vector3()),
    spiralHand: uniform(new Vector3()),
    midpoint: uniform(new Vector3()),
    drift: uniform(new Vector3()),
    pushFront: uniform(IDLE_FRONT),
    spriteSize: uniform(0.03),
    spriteOpacity: uniform(0.9),
    focusDepth: uniform(8.7),
  }
  // The uniform array keeps this very array; writing into it is how landmarks reach the shader.
  private readonly faceLandmarkValues = Array.from({ length: FACE_LANDMARK_COUNT }, () => new Vector3())
  private readonly faceLandmarkUniform = uniformArray(this.faceLandmarkValues, 'vec3')

  private constructor(host: HTMLElement, settings: ParticleSettings) {
    super(host, { ...settings, particleCount: clampCount(settings.particleCount, GPU_COUNTS) })
    this.gpu = new WebGPURenderer({ canvas: this.canvas, antialias: false })
    this.gpu.setClearColor(new Color(BACKGROUND))
  }

  /** WebGPU initialises asynchronously; a stage is only handed out once it has. */
  static async create(host: HTMLElement, settings: ParticleSettings): Promise<GpuParticleSim> {
    const stage = new GpuParticleSim(host, settings)
    await stage.gpu.init()
    stage.attachRenderer(stage.gpu)
    const scenePass = pass(stage.scene, stage.camera)
    const halo = bloom(scenePass, BLOOM.strength, BLOOM.radius, BLOOM.threshold)
    stage.bloomNode = halo
    stage.pipeline = new RenderPipeline(stage.gpu, scenePass.add(halo))
    stage.applyColor(stage.settings.baseColor)
    stage.field = stage.createField(stage.settings)
    stage.scene.add(stage.field.sprite)
    return stage
  }

  protected rebuild(settings: ParticleSettings): void {
    if (this.field) {
      this.scene.remove(this.field.sprite)
      this.disposeField(this.field)
    }
    this.field = this.createField({ ...settings, particleCount: clampCount(settings.particleCount, GPU_COUNTS) })
    this.scene.add(this.field.sprite)
  }

  protected applyFormation(settings: ParticleSettings): void {
    if (!this.field) return
    // Three pads vec3 storage data to vec4 on upload and, on every update, re-pads from the first
    // count × 3 floats of the array, so the packed formation is written there unchanged.
    const shape = this.shapeFor(settings, this.field.count)
    const attribute = this.field.targets.value
    attribute.array.set(shape.positions)
    attribute.needsUpdate = true
    const seeds = this.field.seeds.value
    for (let i = 0; i < this.field.count; i++) {
      seeds.array[i * 4 + 2] = shape.tones[i]
      seeds.array[i * 4 + 3] = shape.spins[i]
    }
    seeds.needsUpdate = true
    this.applyColor(settings.baseColor)
  }

  protected applyLook(): void {
    if (this.field) this.styleMaterial(this.field.material)
  }

  private styleMaterial(material: SpriteNodeMaterial): void {
    const crisp = this.settings.look === 'crisp'
    material.transparent = !crisp
    material.depthWrite = crisp
    material.blending = crisp ? NormalBlending : AdditiveBlending
    material.alphaTest = crisp ? CRISP_ALPHA_TEST : 0
    material.needsUpdate = true
  }

  protected applyColor(hex: string): void {
    this.u.color.value.set(hex)
    this.u.accent.value.copy(accentFor(hex, FORMATION_ACCENT[this.settings.formation]))
    const [a, b, c] = iridescentColors(hex)
    this.u.iriA.value.copy(a)
    this.u.iriB.value.copy(b)
    this.u.iriC.value.copy(c)
    this.u.iridescent.value = this.settings.palette === 'iridescent' ? 1 : 0
  }

  protected update(dt: number): void {
    const field = this.field
    if (!field) return
    const u = this.u
    const simDt = dt * this.settings.baseSpeed
    const { pp, pv, vp, vv } = springCoefficients(simDt)
    u.dt.value = simDt
    u.time.value += simDt
    u.spring.value.set(pp, pv, vp, vv)
    u.rotation.value.copy(this.rotation)

    const inputs = this.inputs
    u.gateAttract.value = inputs.gates.attract
    u.gateQi.value = inputs.gates.qiBall
    u.gateSpiral.value = inputs.gates.spiral
    u.gateClouds.value = inputs.gates.clouds
    u.gatePush.value = inputs.gates.push
    u.attractHand.value.set(inputs.attractHand.x, inputs.attractHand.y, inputs.attractHand.z)
    u.spiralHand.value.set(inputs.spiralHand.x, inputs.spiralHand.y, inputs.spiralHand.z)
    u.midpoint.value.set(inputs.midpoint.x, inputs.midpoint.y, inputs.midpoint.z)
    u.drift.value.set(inputs.drift.x, inputs.drift.y, inputs.drift.z)
    u.pushFront.value = inputs.pushFront ?? IDLE_FRONT

    const look = this.spriteLook(field.count)
    u.spriteSize.value = look.size
    const crisp = this.settings.look === 'crisp'
    // Crisp: every dot opaque, glow brightens its colour instead; glow: glow scales the light each dot adds.
    u.spriteOpacity.value = crisp ? 1 : Math.min(1, look.opacity * this.settings.glow)
    u.exposure.value = crisp ? (this.settings.glow / 1.6) * BLOOM.crispLift : 1
    u.bokehGain.value = crisp ? 0 : BOKEH_GAIN
    u.breath.value = look.drift
    u.focusDepth.value = this.focusDistance

    const liveFace = this.settings.formation === 'face' && this.faceLandmarks !== null
    this.faceMix += ((liveFace ? 1 : 0) - this.faceMix) * (1 - Math.exp(-dt / FACE_MIX_TAU))
    u.faceMix.value = this.faceMix
    if (liveFace && this.faceLandmarks) {
      const viewport = this.viewport
      for (let i = 0; i < FACE_LANDMARK_COUNT; i++) {
        const point = faceLandmarkToStage(this.faceLandmarks[i], viewport, this.scratch)
        this.faceLandmarkValues[i].set(point.x, point.y, point.z)
      }
    }

    this.gpu.compute(field.update)
    if (this.pipeline && this.bloomNode) {
      this.bloomNode.strength.value = this.settings.look === 'crisp' ? BLOOM.strength : BLOOM.glowStrength
      this.pipeline.render()
    } else {
      this.gpu.render(this.scene, this.camera)
    }
  }

  protected disposeParticles(): void {
    this.pipeline?.dispose()
    this.pipeline = null
    if (this.field) this.disposeField(this.field)
    this.field = null
  }

  private disposeField(field: Field): void {
    field.material.dispose()
    field.update.dispose()
    // The field's own quad carries its storage buffers, so this frees them too.
    field.sprite.geometry.dispose()
  }

  private createField(settings: ParticleSettings): Field {
    const count = settings.particleCount
    const u = this.u
    const positions = instancedArray(scatter(count), 'vec3')
    const velocities = instancedArray(count, 'vec3')
    const shape = this.shapeFor(settings, count)
    const targets = instancedArray(shape.positions, 'vec3')
    const seeds = instancedArray(seedBuffer(count, shape), 'vec4')
    const slots = instancedArray(assignFaceSlots(count), 'vec3')
    const faceLandmarks = this.faceLandmarkUniform

    // 1 up close, 0 beyond `range`; the same expression as forces.ts.
    const falloff = (distance: Node<'float'>, range: number) => float(1).sub(smoothstep(0.5, range, distance))

    const update = Fn(() => {
      const p = positions.element(instanceIndex)
      const v = velocities.element(instanceIndex)
      const seed = seeds.element(instanceIndex)
      const slot = slots.element(instanceIndex)

      // The target: the formation's own point, or the live face through this particle's slot, spun.
      // The typings do not know a uniform-array element is a node; the shader does.
      const landmark = (index: Node) => faceLandmarks.element(index) as unknown as Node<'vec3'>
      const faceTarget = mix(landmark(slot.x.toInt()), landmark(slot.y.toInt()), slot.z)
      const shaped = mix(vec3(targets.element(instanceIndex)), faceTarget, u.faceMix)
      // Pinned particles (seed.w = 0) sit still while the rest of the formation turns.
      const target = mix(shaped, u.rotation.mul(shaped), seed.w)

      // Breathing drift, a small velocity nudge the spring damps out again.
      const phase = seed.y
      const kick = u.breath.mul(u.dt)
      const drift = vec3(
        sin(u.time.mul(1.3).add(phase)),
        sin(u.time.mul(1.7).add(phase.mul(2.1))),
        cos(u.time.mul(1.1).add(phase.mul(0.7))),
      ).mul(kick)

      // Force fields, mirroring forces.ts step for step.
      const acc = vec3(0).toVar()

      const toAttract = u.attractHand.sub(p)
      const attractDist = max(length(toAttract), NEAR)
      acc.addAssign(toAttract.mul(u.gateAttract.mul(ATTRACT_STRENGTH).mul(falloff(attractDist, ATTRACT_RANGE)).div(attractDist)))

      const toMid = u.midpoint.sub(p)
      const midDist = max(length(toMid), NEAR)
      const pull = u.gateQi.mul(QI_STRENGTH).div(midDist)
      const midRxy = max(length(toMid.xy), NEAR)
      const swirl = u.gateQi.mul(QI_SWIRL).mul(falloff(midDist, QI_RANGE)).div(midRxy)
      acc.addAssign(vec3(toMid.x.mul(pull).add(toMid.y.mul(swirl)), toMid.y.mul(pull).sub(toMid.x.mul(swirl)), toMid.z.mul(pull)))

      const r = p.sub(u.spiralHand)
      const rxy = max(length(r.xy), NEAR)
      const spiralFall = falloff(rxy, SPIRAL_RANGE).mul(u.gateSpiral).div(rxy)
      acc.addAssign(
        vec3(
          r.y.negate().mul(SPIRAL_STRENGTH).sub(r.x.mul(SPIRAL_PULL)).mul(spiralFall),
          r.x.mul(SPIRAL_STRENGTH).sub(r.y.mul(SPIRAL_PULL)).mul(spiralFall),
          0,
        ),
      )

      acc.addAssign(u.drift.mul(u.gateClouds.mul(CLOUDS_GAIN)))

      const dz = p.z.sub(u.pushFront).div(PUSH_THICKNESS)
      const near = exp(dz.mul(dz).negate()).mul(u.gatePush.mul(PUSH_STRENGTH))
      acc.addAssign(vec3(p.x.mul(0.3).mul(near), p.y.mul(0.3).mul(near), near))

      // Kick, then the exact spring step; u.spring holds pp, pv, vp, vv.
      const kicked = v.add(acc.mul(u.dt)).add(drift)
      const d = p.sub(target)
      positions.element(instanceIndex).assign(target.add(d.mul(u.spring.x)).add(kicked.mul(u.spring.y)))
      velocities.element(instanceIndex).assign(d.mul(u.spring.z).add(kicked.mul(u.spring.w)))
    })().compute(count)

    const material = new SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending })
    const centre = positions.toAttribute()
    material.positionNode = centre
    // Depth of field: sharp at the stage plane, wider and dimmer away from it in either direction,
    // with the ink conserved so defocus reads as softness rather than haze.
    const viewDepth = modelViewMatrix.mul(vec4(centre, 1)).z.negate()
    const defocus = saturate(abs(viewDepth.sub(u.focusDepth)).div(FOCUS_RANGE))
    const bokeh = varying(defocus.mul(u.bokehGain).add(1))
    material.scaleNode = u.spriteSize.mul(bokeh)
    const seed = seeds.toAttribute()
    // The formation's two tones, or one colour field flowing across the whole shape (palette.ts mirrors it).
    const toned = mix(u.color, u.accent, seed.z)
    const [ax, ay, az, at] = IRIDESCENT.a
    const [bx, by, bz, bt, bp] = IRIDESCENT.b
    const g1 = sin(centre.x.mul(ax).add(centre.y.mul(ay)).add(centre.z.mul(az)).add(u.time.mul(at))).mul(0.5).add(0.5)
    const g2 = smoothstep(IRIDESCENT.accentFrom, IRIDESCENT.accentTo, sin(centre.x.mul(bx).add(centre.y.mul(by)).add(centre.z.mul(bz)).add(u.time.mul(bt)).add(bp)).mul(0.5).add(0.5))
    const flowing = mix(mix(u.iriA, u.iriB, g1), u.iriC, g2)
    material.colorNode = mix(toned, flowing, u.iridescent).mul(seed.x).mul(u.exposure)
    const radial = length(uv().sub(0.5))
    // A solid core with a thin anti-aliased edge: a dot, not a smudge.
    material.opacityNode = float(1).sub(smoothstep(SPRITE_CORE, 0.5, radial)).mul(u.spriteOpacity).div(bokeh.mul(bokeh))

    // Sprites share one static geometry, so give the field its own quad and park the storage
    // buffers on it: disposing a geometry is how the renderer frees the buffers it carries.
    this.styleMaterial(material)
    const sprite = new Sprite(material)
    sprite.geometry = quadGeometry()
    sprite.geometry.setAttribute('particlePosition', positions.value)
    sprite.geometry.setAttribute('particleVelocity', velocities.value)
    sprite.geometry.setAttribute('particleTarget', targets.value)
    sprite.geometry.setAttribute('particleSeed', seeds.value)
    sprite.geometry.setAttribute('particleSlot', slots.value)
    sprite.count = count
    sprite.frustumCulled = false

    return { count, positions, velocities, targets, seeds, slots, update, material, sprite }
  }
}

/** The unit quad a Sprite expects, built here so each field owns one. */
function quadGeometry(): BufferGeometry {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3))
  geometry.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2))
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  return geometry
}

/** Per particle: brightness, drift phase, the formation's tone and whether it turns with the formation. */
function seedBuffer(count: number, shape: Shape): Float32Array {
  const levels = brightness(count)
  const phase = phases(count)
  const out = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    out[i * 4] = levels[i]
    out[i * 4 + 1] = phase[i]
    out[i * 4 + 2] = shape.tones[i]
    out[i * 4 + 3] = shape.spins[i]
  }
  return out
}
