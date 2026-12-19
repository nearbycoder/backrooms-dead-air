import { timing } from './calibration'
import { Air } from './air'
import { linearRange } from './radiance'
import { FixtureShadows } from './fixture-shadows'
import { DrawOrigin } from './origin'
import { Traces, sleepingWaves } from './traces'
import { BeamBlockers } from './occlusion'
import { ExtendedDisplay } from './display'
import { Dust } from './dust'
import { Monitors } from './monitors'
import { Projector } from './projector'
import { furniture } from './props'
import * as T from 'three'
import { emptyBeam } from './exit-light'
import { Optics, FullPass, target, colorTarget, uniforms, type FrameFX } from './optics'
import { type Placement, shadowMaterial, Plate, buildTemplate, type Template, type Maps } from './plate'
import { Signs } from './signs'
import { surfaces } from './textures'
import {
  presets,
  coverageSamples,
  qualitySize,
  initialLevel,
  startingTier,
  stageSurfaces,
  Adaptive,
} from './quality'
import bounce from './shaders/bounce.frag?raw'

import { clamp, smooth } from '../world/math'
const matrix = (cam: T.Camera, mat = new T.Matrix4()) =>
  mat.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
const foliageMask = `
  uniform sampler2D branch;
  in vec3 needle;
  void cutBough(){
    // Styles 41 and 42 use the cutout. Higher style indices include
    // solid lamp housings, vehicles and the cloth on moving creatures.
    if(needle.z>.5&&needle.z<2.5){
      vec2 coverage=texture(branch,needle.xy).rg;
      if(max(coverage.r,coverage.g*step(1.5,needle.z))<.344)discard;
    }
  }`
// Resolve solid faces before the expensive PBR material. Filled pools shade
// their own refracted view of the basin. In the main view the water surface
// hides the floor. Skip it when reflecting, and leave drained basins with
// cutouts below ground level to the color pass.
const shellDepth = new T.ShaderMaterial({
  glslVersion: T.GLSL3,
  side: T.DoubleSide,
  colorWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: 1,
  polygonOffsetUnits: 1,
  uniforms: uniforms({ uFilled: false }),
  vertexShader: `in vec4 response;
 uniform bool uFilled;
 out float keep;
 void main(){
   float s=response.x;
   bool filled=uFilled&&s==9.&&position.y>=0.;
   keep=float(filled||s<9.||(s>=10.&&s<18.)||s==24.||(s>=26.&&s<29.)||(s>=31.&&s<36.)||s==37.||s==43.);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
  fragmentShader: `in float keep;out vec4 color;
 void main(){if(keep<.99999)discard;color=vec4(0);}`,
})
const basicDepth = new T.ShaderMaterial({
  glslVersion: T.GLSL3,
  side: T.DoubleSide,
  colorWrite: false,
  uniforms: uniforms({ branch: null }),
  vertexShader: `in vec4 response;out vec3 needle;
    void main(){
      needle=vec3(uv,response.x-40.);
      bool glass=response.x==9.||response.x==11.||response.x==13.||response.x==23.||response.x==36.;
      gl_Position=glass?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader: foliageMask + `out vec4 color;void main(){cutBough();color=vec4(0);}`,
})
const rsm = new T.ShaderMaterial({
  glslVersion: T.GLSL3,
  uniforms: uniforms({ branch: null }),
  side: T.DoubleSide,
  vertexShader: `
  in vec3 tint;in vec4 response;
  out vec3 albedo;out vec3 needle;
  void main(){needle=vec3(uv,response.x-40.);albedo=tint*float(response.w<.1);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:
    foliageMask + `in vec3 albedo;out vec4 color;void main(){cutBough();color=vec4(albedo,1.);}`,
})
export interface RenderFX extends FrameFX {
  torch: boolean
  bounce: boolean
  flicker: number
}
// The last steps up to a threshold need a second set of rooms. Render
// the destination first and reuse the same reflection targets for the
// player after the completed doorway image has been stored.
type DoorView = { camera: T.PerspectiveCamera; scene: T.Scene; rooms: Plate[] }

export class Engine {
  gl: T.WebGLRenderer
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(69, 1, 0.045, 106)
  plates = new Map<string, Plate>()
  active?: Plate
  detached = new Set<Plate>()
  cache = new Map<string, Promise<Template>>()
  loading = new Map<string, number>()
  maps!: Maps
  private signs?: Signs
  private preparedStore?: { compact: boolean; assets: T.BufferGeometry }
  surfaceJob = 0
  surfaceRevision = 0
  compact = false
  private staged = false
  private saveData = !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
  get wantsCompact() {
    return this.level < 2 || (this.auto && (this.saveData || matchMedia('(pointer:coarse)').matches))
  }
  optics: Optics
  display: ExtendedDisplay
  projector: Projector
  monitors = new Monitors()
  dust: Dust
  traces = new Traces()
  readonly origin = new DrawOrigin()
  private worldGrid = new T.Vector3()
  private localWaves = sleepingWaves()
  private localBreaker = new T.Vector4()
  breaker = new T.Vector4(0, 0, 0, 0)
  hdr: boolean
  readonly supportsCoverage: boolean
  auto = true
  level = initialLevel()
  adaptive = new Adaptive()
  private fillTime?: number
  width = 1
  height = 1
  materials = new Set<T.ShaderMaterial>()
  torchCam = new T.PerspectiveCamera(65, 1, 0.055, 24)
  torchRT = target(512, 512, false, true)
  torchVP = new T.Matrix4()
  torchInv = new T.Matrix4()
  gridOrigin = new T.Vector3()
  blockers = new BeamBlockers()
  gi: FullPass
  grid: T.WebGLRenderTarget
  mirror: T.WebGLRenderTarget
  alternate?: T.WebGLRenderTarget
  secondVP = new T.Matrix4()
  air = new T.Vector3()
  zero = new T.Vector3()
  gaze = new T.Vector3()
  mirrorCam = new T.PerspectiveCamera()
  mirrorVP = new T.Matrix4()
  private waterPlane = new T.Vector4()
  private farCorner = new T.Vector4()
  fixtureShadows: FixtureShadows
  atmosphere = new Air()
  motion = target(768, 768, false, true)
  motionVP = new T.Matrix4()
  motionBounds = new T.Vector4()
  private caster = new T.Sphere()
  // The shadow pass has already culled by camera, layer and visibility.
  // Accumulate a conservative rectangle from exactly the submitted objects.
  private collectCaster: T.Material['onBeforeRender'] = (_, __, ___, geometry, object) => {
    const bounds = this.motionBounds
    if (!geometry.boundingSphere) geometry.computeBoundingSphere()
    this.caster.copy(geometry.boundingSphere!).applyMatrix4(object.matrixWorld)
    const v = this.caster.center.applyMatrix4(this.motionVP)
    const margin = this.caster.radius / 9 + 8 / this.motion.width
    bounds.set(
      Math.min(bounds.x, v.x - margin),
      Math.min(bounds.y, v.y - margin),
      Math.max(bounds.z, v.x + margin),
      Math.max(bounds.w, v.y + margin),
    )
  }
  private outdoorDepth = ''
  private outdoorFrame = -Infinity
  private outdoorCenter = new T.Vector3()
  lightCam = new T.OrthographicCamera(-16, 16, 16, -16, 0.05, 68)
  frame = 0
  skipAdaptive = false
  onQuality?: () => void
  get q() {
    return presets[this.level]
  }
  constructor(public canvas: HTMLCanvasElement) {
    const gl = (this.gl = new T.WebGLRenderer({
      canvas,
      powerPreference: 'high-performance',
      alpha: false,
      antialias: false,
      stencil: false,
      depth: true,
      preserveDrawingBuffer: false,
    }))
    gl.autoClear = true
    gl.info.autoReset = false
    gl.outputColorSpace = T.SRGBColorSpace
    this.hdr = gl.extensions.has('EXT_color_buffer_float') || gl.extensions.has('EXT_color_buffer_half_float')
    const context = gl.getContext() as WebGL2RenderingContext
    const supported = (format: number) =>
      Array.from(
        context.getInternalformatParameter(context.RENDERBUFFER, format, context.SAMPLES) ?? [],
      ).includes(4)
    this.supportsCoverage =
      gl.capabilities.maxSamples >= 4 &&
      supported(this.hdr ? context.RGBA16F : context.SRGB8_ALPHA8) &&
      supported(context.DEPTH_COMPONENT24)
    this.display = new ExtendedDisplay(canvas)
    this.fixtureShadows = new FixtureShadows(this.hdr)
    this.optics = new Optics(this.hdr)
    this.projector = new Projector(this.hdr)
    this.dust = new Dust(this.hdr)
    this.camera.layers.enable(1)
    this.camera.layers.enable(2)
    this.grid = colorTarget(144, 8, this.hdr)
    this.gi = new FullPass(bounce, {
      uDepth: null,
      uColor: null,
      uInverse: this.torchInv,
      uVP: this.torchVP,
      uBlockCount: 0,
      uBlockers: this.blockers.data,
      uGrid: this.gridOrigin,
      uSamples: 24,
    })
    this.mirror = colorTarget(32, 32, this.hdr, true)
    this.mirror.texture.generateMipmaps = true
    this.mirror.texture.minFilter = T.LinearMipmapLinearFilter
    this.camera.rotation.order = 'YXZ'
    this.scene.add(this.dust.points, this.traces.prints)
    this.scene.background = new T.Color(0.035, 0.028, 0.013)
  }
  async init(update: (n: number) => void = () => {}, shop?: Placement, threshold?: Placement) {
    if (this.auto && this.fillTime === undefined) {
      this.fillTime = timing(this.gl)
      this.quality(-1)
    }
    const compact = this.wantsCompact
    // Keep the requested geometry and baked illumination. Only stage
    // the large scan arrays, and only for Auto on a slow cold start.
    this.staged =
      !compact &&
      this.auto &&
      !!shop &&
      stageSurfaces(performance.getEntriesByType('resource') as PerformanceResourceTiming[])
    this.compact = compact || this.staged
    const textures = surfaces(this.compact, update)
    this.signs ??= new Signs()
    // Download the opening scene and assemble its props during surface
    // decoding. A flaky threshold transfer can be retried at the doorway.
    if (threshold) void this.template(threshold).catch(() => {})
    const [tex, assets] = await Promise.all([
      textures,
      shop ? furniture(shop.room.models, undefined, compact) : undefined,
      shop ? this.template(shop) : undefined,
    ])
    this.maps = { ...tex, signs: this.signs, hdr: this.hdr }
    if (assets) this.preparedStore = { compact, assets }
  }
  private async refreshProps(small: boolean, generation: number) {
    const present = (p: Plate) => this.detached.has(p) || this.plates.get(p.place.key) === p
    // Prioritize the active room and bound peak worker memory when changing
    // the slider in a large hall. Old meshes stay in use until replacements land.
    const plates = [...this.plates.values(), ...this.detached].filter(
      (p) => p.compact !== small || p.data.compactLighting !== small,
    )
    plates.sort((a, b) => Number(b === this.active) - Number(a === this.active) || a.distance - b.distance)
    while (plates.length && generation === this.surfaceRevision) {
      const plate = plates.shift()!
      if (!present(plate)) continue
      const { place: p } = plate
      const update = plate.data.changeLighting(small, () => this.wantsCompact === small).catch(() => {})
      try {
        if (plate.compact === small) {
          await update
          continue
        }
        const assets = await furniture(p.room.models, p.links ? p.seed : undefined, small)
        if (generation === this.surfaceRevision && present(plate)) plate.swapProps(assets, small)
        else assets.dispose()
      } catch {
        // Changing detail while offline is safe. Keep the last working mesh.
      }
      await update
    }
  }
  refreshMaterials(background = false) {
    if (!this.maps) return
    const small = this.wantsCompact,
      generation = ++this.surfaceRevision
    window.clearTimeout(this.surfaceJob)
    if (
      this.compact === small &&
      [...this.plates.values(), ...this.detached].every(
        (p) => p.compact === small && p.data.compactLighting === small,
      )
    )
      return
    // Swiping through a row of settings should only start one transfer.
    this.surfaceJob = window.setTimeout(async () => {
      void this.refreshProps(small, generation)
      if (this.compact === small) return
      let pending: Awaited<ReturnType<typeof surfaces>> | undefined
      try {
        const next = await surfaces(small, () => {}, background)
        pending = next
        // Keep the old arrays bound during both uploads. If a quality
        // change wins this race the staged textures can be discarded.
        if (background)
          for (const layer of [next.normal, next.albedo]) {
            await new Promise(requestAnimationFrame)
            if (generation !== this.surfaceRevision) break
            this.gl.initTexture(layer)
          }
        if (generation !== this.surfaceRevision) return
        this.maps.albedo.dispose()
        this.maps.normal.dispose()
        Object.assign(this.maps, next)
        pending = undefined
        this.compact = small
        for (const plate of [...this.plates.values(), ...this.detached])
          plate.set({ uAlbedo: next.albedo, uNormal: next.normal })
      } catch {
        // The previous set stays usable if the user is temporarily offline.
      } finally {
        pending?.normal.dispose()
        pending?.albedo.dispose()
      }
    }, 280)
  }
  quality(value: number) {
    const old = this.level
    this.auto = value < 0
    const start = startingTier(initialLevel(), this.fillTime ?? 0)
    this.level = this.auto ? start.level : clamp(value, 0, presets.length - 1)
    this.adaptive.clear(this.auto ? start.reductions : 0)
    this.refreshMaterials()
    if (old !== this.level) for (const p of [...this.plates.values(), ...this.detached]) p.dropGPU()
    this.resize()
  }
  resize(
    w = this.canvas.clientWidth || window.innerWidth,
    h = this.canvas.clientHeight || window.innerHeight,
  ) {
    const { width, height } = qualitySize(
      this.level,
      w,
      h,
      window.devicePixelRatio || 1,
      this.gl.capabilities.maxTextureSize,
      this.auto ? this.adaptive.scale : 1,
    )
    this.width = width
    this.height = height
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.gl.setSize(width, height, false)
    this.optics.resize(
      width,
      height,
      coverageSamples(
        this.level,
        width,
        height,
        this.supportsCoverage,
        matchMedia('(pointer:coarse)').matches,
      ),
    )
    this.torchRT.setSize(this.q.torch, this.q.torch)
    this.sizeMotion(!!this.active?.room.spec.exterior)
    this.mirror.setSize(
      Math.max(4, Math.ceil(width * this.q.mirror)),
      Math.max(4, Math.ceil(height * this.q.mirror)),
    )
    this.alternate?.setSize(this.mirror.width, this.mirror.height)
    this.onQuality?.()
  }
  async template(p: Placement) {
    const id = p.room.id
    let promise = this.cache.get(id)
    if (!promise) {
      promise = buildTemplate(p.room, this.signs!, this.wantsCompact, p.seed)
      this.cache.set(id, promise)
      promise.catch(() => this.cache.delete(id))
    } else {
      this.cache.delete(id)
      this.cache.set(id, promise)
    }
    return await promise
  }
  async prepare(p: Placement, stillNeeded: () => boolean = () => true) {
    const id = p.room.id
    this.loading.set(id, (this.loading.get(id) || 0) + 1)
    const small = this.wantsCompact
    let ready: T.BufferGeometry | undefined
    if (id === 'store' && this.preparedStore) {
      if (this.preparedStore.compact === small) ready = this.preparedStore.assets
      else this.preparedStore.assets.dispose()
      this.preparedStore = undefined
    }
    const [data, assets] = await Promise.all([
      this.template(p),
      ready ?? furniture(p.room.models, p.links ? p.seed : undefined, small),
    ]).finally(() => {
      const left = (this.loading.get(id) || 1) - 1
      if (!left) this.loading.delete(id)
      else this.loading.set(id, left)
    })
    if (!stillNeeded()) {
      assets.dispose()
      return
    }
    const plate = new Plate(p, data, this.maps, assets, small)
    this.detached.add(plate)
    if (small !== this.wantsCompact) this.refreshMaterials()
    else if (data.compactLighting !== small)
      void data.changeLighting(small, () => this.wantsCompact === small).catch(() => {})
    return plate
  }
  detach(plate: Plate) {
    if (this.active === plate) this.active = undefined
    this.plates.delete(plate.place.key)
    plate.scene.removeFromParent()
    this.detached.add(plate)
  }
  release(plate: Plate) {
    if (this.detached.delete(plate)) plate.dispose()
  }
  attach(plate: Plate) {
    this.detached.delete(plate)
    this.scene.add(plate.scene)
    this.plates.set(plate.place.key, plate)
    return plate
  }
  async insert(p: Placement, stillNeeded: () => boolean = () => true) {
    const plate = await this.prepare(p, stillNeeded)
    if (!plate) return
    if (this.plates.has(p.key) || !stillNeeded()) {
      this.release(plate)
      return
    }
    return this.attach(plate)
  }
  remove(key: string) {
    const p = this.plates.get(key)
    if (!p) return
    if (this.active === p) this.active = undefined
    p.dispose()
    this.plates.delete(key)
  }
  trimCache() {
    const keep = new Set([...this.plates.values(), ...this.detached].map((p) => p.room.id))
    for (const [id, data] of this.cache) {
      if (this.cache.size <= Math.max(keep.size, this.level < 2 ? 12 : 21)) break
      if (!keep.has(id) && !this.loading.has(id)) {
        this.cache.delete(id)
        void data.then(
          (d) => d.dispose(),
          () => {},
        )
      }
    }
  }
  clear() {
    this.traces.clear()
    this.breaker.w = 0
    this.projector.clear()
    this.monitors.dispose()
    for (const key of this.plates.keys()) this.remove(key)
    this.active = undefined
  }
  use(key: string) {
    const plate = this.plates.get(key)
    if (!plate) return
    this.active = plate
    const far = plate.room.spec.exterior ? 196 : 106
    if (this.camera.far !== far) {
      this.camera.far = far
      this.camera.updateProjectionMatrix()
    }
  }
  all(values: Record<string, unknown>, view?: DoorView) {
    if (view) {
      for (const p of view.rooms) if (p.scene.visible) p.set(values)
      return
    }
    for (const p of this.plates.values()) if (p.scene.visible) p.set(values)
    for (const mat of this.materials)
      for (const k in values) if (mat.uniforms[k]) mat.uniforms[k].value = values[k]
  }
  setupSun(p: Plate, follow = false, eye = this.camera) {
    basicDepth.uniforms.branch.value = p.data.sprig
    const cam = this.lightCam,
      center = follow ? eye.position : p.scene.position
    const size = follow ? 9 : p.room.spec.exterior ? 53 : p.room.spec.zone === 'store' ? 18 : 17
    cam.far = p.room.spec.exterior ? 202 : 68
    cam.left = cam.bottom = -size
    cam.right = cam.top = size
    if (!follow && p.room.id === 'store') {
      // The storefront sees a low sun. In the light's frame the entire
      // floor, checkout and street occupy a thin strip around the horizon.
      cam.bottom = -10.8
      cam.top = 6.7
    }
    cam.position.copy(center).addScaledVector(p.sun, p.room.spec.exterior ? 97 : 32)
    cam.lookAt(center)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    if (follow) {
      // Anchor the local light projection to the global texel lattice so the
      // shadow of a cable cannot swim on the ground after a cache refresh.
      const m = cam.matrixWorldInverse.elements,
        step = (2 * size) / this.motion.width
      const o = this.origin.offset
      const tx = m[12] - m[0] * o.x - m[8] * o.z
      const ty = m[13] - m[1] * o.x - m[9] * o.z
      const x = tx - Math.round(tx / step) * step
      const y = ty - Math.round(ty / step) * step
      cam.translateX(x)
      cam.translateY(y)
      cam.updateMatrixWorld()
    }
    cam.layers.set(follow ? 2 : 0)
    if (follow && p.room.spec.exterior) cam.layers.set(0)
    return cam
  }
  sunlight(p: Plate, neighbors: Iterable<Plate> = this.plates.values()) {
    if (!p.room.spec.sun || (p.sunTarget && p.sunJoined === p.room.context.length)) return
    const joined: Plate[] = []
    // An outdoor/elevator view has its own neighbors and coordinate frame.
    if (p.room.context.length)
      for (const other of neighbors)
        for (const context of p.room.context) {
          if (
            other.room.id === context.id &&
            other.place.x === p.place.x + context.x &&
            other.place.z === p.place.z + context.z
          )
            joined.push(other)
        }
    if (p.sunTarget && p.sunJoined === joined.length) return
    p.sunJoined = joined.length
    const cam = this.setupSun(p)
    matrix(cam, p.sunMatrix)
    // Exterior footprints are three times wider. The static map is drawn
    // only once, so even Phone gets enough texels for wire and canopy shadows.
    const size = p.room.spec.exterior
      ? Math.max(this.q.sun, 1024)
      : p.room.spec.zone === 'store'
        ? Math.max(this.q.sun, 768)
        : this.q.sun
    const rt = (p.sunTarget ??= target(size, size, false, true))
    this.gl.setRenderTarget(rt)
    const auto = this.gl.autoClear
    for (const plate of [p, ...joined]) {
      const visible = plate.scene.visible
      plate.scene.visible = true
      plate.scene.overrideMaterial = basicDepth
      this.gl.render(plate.scene, cam)
      plate.scene.overrideMaterial = null
      plate.scene.visible = visible
      this.gl.autoClear = false
    }
    this.gl.autoClear = auto
    p.set({ uSunMap: 1, uSunDepth: rt.depthTexture })
  }
  private sizeMotion(exterior: boolean) {
    // A doorway and the main view can need the same scratch depth buffer
    // in one frame. Avoid reallocating it twice per draw on the lower tiers.
    if (exterior) this.outdoorFrame = this.frame
    const size = this.frame - this.outdoorFrame <= 30 ? Math.max(this.q.torch, 768) : this.q.torch
    if (this.motion.width !== size) {
      this.motion.setSize(size, size)
      this.outdoorDepth = ''
    }
  }
  movingSun(p: Plate, eye = this.camera, scene = this.scene) {
    // Outdoors the second map is a more detailed patch of the fixed sun
    // shadow. Keep it in world space between steps. Indoors it still follows
    // floating toys and moving creatures every frame.
    this.sizeMotion(!!p.room.spec.exterior)
    if (p.room.spec.exterior) {
      const id = p.sunTarget!.texture.uuid
      if (this.outdoorDepth === id && this.outdoorCenter.distanceToSquared(eye.position) < 8.25) return
      this.outdoorDepth = id
      this.outdoorCenter.copy(eye.position)
    } else this.outdoorDepth = ''
    const cam = this.setupSun(p, true, eye)
    matrix(cam, this.motionVP)
    const before = basicDepth.onBeforeRender
    if (p.room.spec.exterior) this.motionBounds.set(-1, -1, 1, 1)
    else {
      this.motionBounds.set(1, 1, -1, -1)
      basicDepth.onBeforeRender = this.collectCaster
    }
    scene.overrideMaterial = basicDepth
    this.gl.setRenderTarget(this.motion)
    try {
      this.gl.render(scene, cam)
    } finally {
      scene.overrideMaterial = null
      basicDepth.onBeforeRender = before
    }
  }
  torch(
    bounce: boolean,
    eye = this.camera,
    scene = this.scene,
    source = this.active,
    plates: Iterable<Plate> = this.plates.values(),
  ) {
    const { torchCam: cam, torchRT: rt, gl } = this
    cam.position.copy(eye.position).add(new T.Vector3(0.105, -0.117, -0.042).applyQuaternion(eye.quaternion))
    cam.quaternion.copy(eye.quaternion)
    cam.rotateY(0.025)
    cam.rotateX(0.02)
    cam.layers.enable(2)
    cam.updateMatrixWorld()
    matrix(cam, this.torchVP)
    this.torchInv.copy(this.torchVP).invert()
    rsm.uniforms.branch.value = source?.data.sprig ?? null
    scene.overrideMaterial = rsm
    gl.setRenderTarget(rt)
    gl.render(scene, cam)
    scene.overrideMaterial = null
    if (this.q.bounce > 0 && bounce) {
      this.gridOrigin.copy(cam.position).addScaledVector(cam.getWorldDirection(new T.Vector3()), 3.46)
      const uBlockCount = this.blockers.gather(
        plates,
        this.worldGrid.copy(this.gridOrigin).add(this.origin.offset),
        this.q.bounce,
      )
      this.gi.set({ uBlockCount, uDepth: rt.depthTexture, uColor: rt.texture, uSamples: this.q.bounce })
      this.gi.draw(gl, this.grid)
    }
  }
  reflective(p: Plate) {
    return p.data.hasWet || p.room.spec.zone === 'store' || (this.level >= 2 && p.data.reflective)
  }
  capture(p: Plate, view?: DoorView, position = this.camera.position) {
    if (!this.q.probes || p.secondCube) return
    const again = !!p.cube
    if (again && (this.level < 2 || p.distance > 0.01 || p.probe.distanceTo(position) < 6.5)) return
    const rt = new T.WebGLCubeRenderTarget(this.q.probes, {
      type: this.hdr ? T.HalfFloatType : T.UnsignedByteType,
      // Do not build a mip chain for six uninitialized faces. CubeCamera
      // will build it once, just after it has drawn the last face.
      generateMipmaps: false,
      minFilter: T.LinearMipmapLinearFilter,
    })
    if (!this.hdr) rt.texture.colorSpace = T.SRGBColorSpace
    this.gl.initRenderTarget(rt)
    rt.texture.generateMipmaps = true
    const reach = p.room.spec.exterior ? 119 : 32
    const cube = new T.CubeCamera(0.06, reach, rt)
    cube.position.copy(position)
    this.all({ uPass: 2, uFlash: 0, uProbeRange: reach }, view)
    const scene = view?.scene ?? this.scene
    const background = scene.background as T.Color
    if (!this.hdr) scene.background = background.clone().multiplyScalar(1 / linearRange)
    try {
      cube.update(this.gl, scene)
    } finally {
      scene.background = background
      this.all({ uPass: 0 }, view)
      for (const room of view?.rooms ?? this.plates.values())
        if (room.scene.visible) room.set({ uProbeRange: room.room.spec.exterior ? 119 : 32 })
    }
    if (again) {
      p.secondCube = rt
      p.secondProbe.copy(cube.position)
      p.set({ uCube2: rt.texture, uSecond: 1 })
    } else {
      p.cube = rt
      p.probe.copy(cube.position)
      p.set({ uCube: rt.texture, uCubePower: 1 })
    }
  }
  private colorPass(camera = this.camera, pixels = this.width * this.height) {
    const { gl, scene } = this
    // A depth prepass helps in dense interiors at large sizes. The cost of
    // resubmitting outdoor vegetation outweighs the fragments it rejects.
    // At native 4K even a carpeted room may hide several million
    // costly fragments across a wall with a live opening.
    const dense =
      pixels >= 4_900_000 ||
      this.active?.data.hasWet ||
      this.active?.room.spec.zone === 'store' ||
      this.active?.room.landmark !== undefined
    if (!dense || this.active?.room.spec.exterior || pixels < 2_450_000) {
      gl.render(scene, camera)
      return
    }
    const mask = camera.layers.mask,
      background = scene.background
    camera.layers.set(0)
    shellDepth.uniforms.uFilled.value = camera === this.camera
    scene.overrideMaterial = shellDepth
    // A mirrored target has a mip chain. Three updates it after every
    // render, even this first render that writes depth only.
    const buffer = gl.getRenderTarget()?.texture
    const mips = buffer?.generateMipmaps
    if (buffer && mips) buffer.generateMipmaps = false
    gl.render(scene, camera)
    if (buffer && mips) buffer.generateMipmaps = true
    camera.layers.mask = mask
    scene.overrideMaterial = null
    // A color background forces a depth clear even when autoClear is false.
    scene.background = null
    gl.autoClear = false
    const pool =
      camera === this.camera && this.active?.room.waterSurfaces.some((s) => s.w * s.d > 18)
        ? this.active
        : undefined
    try {
      pool?.poolPass(true)
      gl.render(scene, camera)
    } finally {
      pool?.poolPass(false)
      gl.autoClear = true
      scene.background = background
    }
  }
  reflect(height: number, destination: T.WebGLRenderTarget, vp: T.Matrix4, view?: DoorView) {
    const eye = view?.camera ?? this.camera,
      cam = this.mirrorCam
    cam.copy(eye)
    // Start from the normal projection. The doorway's near plane faces
    // the wall. The reflected view needs a horizontal one at the water.
    if (view) cam.updateProjectionMatrix()
    cam.layers.enable(3)
    cam.position.y = height * 2 - eye.position.y
    const forward = eye.getWorldDirection(new T.Vector3())
    forward.y *= -1
    cam.up.set(0, 1, 0).applyQuaternion(eye.quaternion)
    cam.up.y *= -1
    cam.lookAt(forward.add(cam.position))
    cam.updateMatrixWorld()
    // Move the reflected camera's near plane to the water itself. This rejects
    // everything under the floor before rasterization. The oblique projection
    // changes clip depth only. Keep the normal frustum at grazing angles.
    const basis = cam.matrixWorld.elements
    const plane = this.waterPlane.set(basis[1], basis[5], basis[9], basis[13] - height - 0.006)
    const corner = this.farCorner
      .set(Math.sign(plane.x), Math.sign(plane.y), 1, 1)
      .applyMatrix4(cam.projectionMatrixInverse)
    const span = plane.dot(corner)
    if (span > 0.045) {
      plane.multiplyScalar(2 / span)
      const projection = cam.projectionMatrix.elements
      projection[2] = plane.x
      projection[6] = plane.y
      projection[10] = plane.z + 1
      projection[14] = plane.w
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    }
    matrix(cam, vp)
    this.all({ uPass: 1, uMirror: null, uMirrorLine: height, uMirrorPower: 0 }, view)
    // Three allocates on first bind and after a resize. Defer mip
    // generation until the mirrored color pass has filled the base.
    destination.texture.generateMipmaps = false
    this.gl.setRenderTarget(destination)
    destination.texture.generateMipmaps = true
    // Only the oblique frustum guarantees that the depth pass cannot
    // occlude the reflection with geometry below the water.
    if (view) this.gl.render(view.scene, cam)
    else if (span > 0.045) this.colorPass(cam, destination.width * destination.height)
    else this.gl.render(this.scene, cam)
  }
  reflections(near: Plate[], view?: DoorView) {
    const planes: { height: number; rt: T.WebGLRenderTarget; vp: T.Matrix4 }[] = []
    for (const plate of near) {
      if (!plate.data.hasWet) continue
      const height = plate.room.spec.water ?? 0
      if (
        (view?.camera ?? this.camera).position.y <= height + 0.035 ||
        planes.some((p) => Math.abs(height - p.height) < 0.029)
      )
        continue
      if (planes.length === 0) planes.push({ height, rt: this.mirror, vp: this.mirrorVP })
      else if (plate.distance < 4 && this.level >= 2) {
        if (!this.alternate) {
          const rt = (this.alternate = colorTarget(this.mirror.width, this.mirror.height, this.hdr, true))
          rt.texture.generateMipmaps = true
          rt.texture.minFilter = T.LinearMipmapLinearFilter
        }
        planes.push({ height, rt: this.alternate, vp: this.secondVP })
        break
      }
    }
    if (!planes.length) return
    const specialize = this.level >= 3 && this.mirror.width * this.mirror.height > 1760000
    if (specialize)
      for (const plate of view?.rooms ?? this.plates.values()) if (plate.scene.visible) plate.mirrorPass(true)
    try {
      for (const { height, rt, vp } of planes) this.reflect(height, rt, vp, view)
    } finally {
      if (specialize)
        for (const plate of view?.rooms ?? this.plates.values())
          if (plate.scene.visible) plate.mirrorPass(false)
    }
    for (const p of view?.rooms ?? this.plates.values()) {
      if (!p.scene.visible) continue
      const line = p.room.spec.water ?? 0
      const plane = planes.find((k) => Math.abs(line - k.height) < 0.029) ?? planes[0]
      const edge = plane === planes[0] ? 9 : 4
      const strength =
        (1 - smooth((p.distance - edge * 0.62) / (edge * 0.38))) *
        (1 - smooth((Math.abs(plane.height - line) - 0.04) * 4))
      p.set({
        uPass: 0,
        uMirror: plane.rt.texture,
        uMirrorMatrix: plane.vp,
        uMirrorLine: plane.height,
        uMirrorPower: strength,
      })
    }
  }
  // Weights depend on geometric distance, independent of which side of a
  // boundary contains the player's origin. Also used from the reflected eye.
  neighborhood(dt = 0) {
    const near: Plate[] = []
    let weight = 0,
      fog = 0
    this.air.set(0, 0, 0)
    const dir = this.camera.getWorldDirection(this.gaze)
    const detailedPassages = !this.wantsCompact
    for (const plate of this.plates.values()) {
      plate.update(this.camera, this.q, this.height)
      plate.passage?.update(plate, this.plates, dt, detailedPassages)
      const d = plate.distance
      if (d < 9) near.push(plate)
      if (d < 1.81) {
        const m = smooth(1 - d / 1.81)
        this.air.addScaledVector(plate.haze, m)
        fog += m * plate.room.spec.fog
        weight += m
      }
      if (plate.scene.visible && plate.room.spec.sun && d < 9) this.sunlight(plate)
      if (d > 11 && (plate.cube || plate.sunTarget)) plate.dropGPU()
    }
    const ahead = dir.multiplyScalar(2.1).add(this.camera.position)
    const pick = (p: Plate) => Math.max(0, p.distance - 0.45) + 0.0071 * p.scene.position.distanceTo(ahead)
    near.sort((a, b) => pick(a) - pick(b))
    this.air.divideScalar(Math.max(weight, 0.001))
    ;(this.scene.background as T.Color).setRGB(this.air.x, this.air.y, this.air.z)
    this.all({ uViewFog: fog / Math.max(weight, 0.001), uViewHaze: this.air })
    return near
  }
  render(fx: RenderFX) {
    const p = this.active
    if (!p) return
    if (this.auto && !this.skipAdaptive) {
      const scale = this.adaptive.scale
      const level = this.adaptive.update(fx.dt, this.level)
      if (level !== this.level || scale !== this.adaptive.scale) {
        this.level = level
        this.refreshMaterials()
        if (scale === this.adaptive.scale)
          for (const plate of [...this.plates.values(), ...this.detached]) plate.dropGPU()
        this.resize()
      }
    }
    this.frame++
    this.origin.draw(this.camera, this.scene, this.plates.values(), () => this.draw(p, fx))
  }
  private draw(p: Plate, fx: RenderFX) {
    const { gl, camera, q } = this
    const { x, z } = this.origin.offset
    const blackout = this.localBreaker.copy(this.breaker)
    blackout.x -= x
    blackout.y -= z
    for (let i = 0; i < this.localWaves.length; i++) {
      const drop = this.localWaves[i].copy(this.traces.waves[i])
      drop.x -= x
      drop.y -= z
    }
    gl.info.reset()
    camera.updateMatrixWorld()
    this.dust.points.visible = false
    const show = p.room.landmark === 6
    if (!show && this.projector.texture) this.projector.clear()
    const near = this.neighborhood(fx.dt)
    const suns = near.filter((p) => p.sunTarget !== undefined)
    const sun = suns[0],
      other = suns[1],
      shadow = !!sun && (this.level > 0 || !!sun.room.spec.exterior)
    if (shadow) this.movingSun(sun)
    this.fixtureShadows.render(gl, this.scene, near, camera, this.level)
    if (fx.torch) this.torch(fx.bounce)
    this.traces.update(fx.time, p.room.spec.exterior)
    p.sky?.prepare(gl, fx.time, this.level)
    this.all({
      uPass: 0,
      uBreaker: blackout,
      uWakes: this.localWaves,
      uPlayback: this.projector.texture,
      uTime: fx.time,
      uLevel: this.level,
      uFlash: 0,
      uBounce: Number(fx.bounce),
      uFlicker: fx.flicker,
      uTorchMatrix: this.torchVP,
      uTorchDepth: fx.torch ? this.torchRT.depthTexture : null,
      uTorchOrigin: this.torchCam.position,
      uBounceGrid: fx.torch && q.bounce ? this.grid.texture : null,
      uGridOrigin: this.gridOrigin,
      uTorchGI: Number(q.bounce > 0),
      uMotionBounds: this.motionBounds,
      uMotionDepth: shadow ? this.motion.depthTexture : null,
      uMotionMatrix: this.motionVP,
      uMotionMap: 0,
      uMirrorPower: 0,
    })
    if (shadow && this.motionBounds.x < this.motionBounds.z)
      for (const plate of suns)
        if (plate.sun.dot(sun.sun) > 0.995) plate.set({ uMotionMap: plate.room.spec.exterior ? 2 : 1 })
    if (q.probes) {
      const probe = near.find((plate) => plate.distance < 2.19 && !plate.cube && this.reflective(plate))
      if (probe) this.capture(probe)
      else if (this.reflective(p)) this.capture(p)
    }
    if (p.room.id === 'store') this.monitors.update(this, p, fx.time)
    else if (this.monitors.map) this.monitors.dispose()
    this.all({ uFlash: Number(fx.torch) })
    if (q.mirror > 0) this.reflections(near)
    this.dust.illuminate(this, fx.time, fx.torch, sun)
    gl.setRenderTarget(this.optics.scene)
    this.colorPass()
    if (show) this.projector.advance(gl, this.optics.scene, fx.time, this.level < 2)
    const strength = (plate?: Plate) =>
      plate ? plate.day.clone().multiplyScalar(1 - smooth((plate.distance - 5.52) / 3.48)) : this.zero
    const air = this.level >= 2 ? this.atmosphere.update(gl, p, this.plates.values(), fx.bounce) : null
    this.optics.render(gl, camera, fx, {
      ...(p.exitBeam?.at(this.origin.offset) ?? emptyBeam),
      uAir: air,
      uHasAir: !!air,
      uVolumeCenter: this.atmosphere.center,
      uAirFlicker: fx.flicker,
      uBlackout: blackout,
      uPane: sun?.sunPane ?? p.sunPane,
      uPane2: other?.sunPane ?? p.sunPane,
      uHDR: this.display.ready,
      uSunReach: p.room.spec.exterior ? 45 : 12,
      uHasSun: !!sun,
      uSunMap: sun?.sunTarget?.depthTexture ?? null,
      uSunVP: sun?.sunMatrix ?? p.sunMatrix,
      uSun: sun?.sun ?? p.sun,
      uSunPower: strength(sun),
      uSunCenter: sun?.scene.position ?? this.zero,
      uHasSun2: !!other,
      uSunMap2: other?.sunTarget?.depthTexture ?? null,
      uSunVP2: other?.sunMatrix ?? p.sunMatrix,
      uSun2: other?.sun ?? p.sun,
      uSunPower2: strength(other),
      uSunCenter2: other?.scene.position ?? this.zero,
      uFlash: Number(fx.torch),
      uTorchMap: fx.torch ? this.torchRT.depthTexture : null,
      uTorchVP: this.torchVP,
      uAO: q.ao,
      uSteps: q.volume,
    })
    if (this.display.ready) this.display.present()
    if (this.staged) {
      this.staged = false
      this.refreshMaterials(true)
    }
  }
  dispose() {
    this.atmosphere.dispose()
    this.surfaceRevision++
    window.clearTimeout(this.surfaceJob)
    this.clear()
    for (const plate of this.detached) this.release(plate)
    for (const value of this.cache.values())
      void value.then(
        (d) => d.dispose(),
        () => {},
      )
    this.cache.clear()
    for (const rt of [this.grid, this.mirror, this.torchRT, this.motion]) rt.dispose()
    this.alternate?.dispose()
    this.preparedStore?.assets.dispose()
    this.maps?.normal.dispose()
    this.maps?.albedo.dispose()
    this.signs?.tex.dispose()
    basicDepth.dispose()
    shellDepth.dispose()
    rsm.dispose()
    shadowMaterial.dispose()
    this.fixtureShadows.dispose()
    this.display.stop()
    this.traces.dispose()
    this.dust.dispose()
    this.projector.dispose()
    this.monitors.dispose()
    this.optics.dispose()
    this.gi.dispose()
    this.gl.dispose()
  }
}
