import * as T from 'three'
import { exitLight, ExitBeam } from './exit-light'
import type { Passage } from '../world/outside/destinations'
import exitShader from './shaders/exits.glsl?raw'
import { PassageMap, PassageLight, passageUniforms } from './passages'
import apertureShader from './shaders/passages.glsl?raw'
import phone from './shaders/phone.glsl?raw'
import hunter from './shaders/hunter.glsl?raw'
import motor from './shaders/motor.glsl?raw'
import crt from './shaders/crt.glsl?raw'
import environment from './shaders/environment.glsl?raw'
import { shadowUniforms, casterLayer } from './fixture-shadows'
import fixtureShadows from './shaders/fixture-shadows.glsl?raw'
import { buildMovements } from './installation'
import { SlidingDoors } from './sliding'
import { stockPanel, frontPanel } from './stock-panel'
import { sleepingWaves } from './traces'
import { sectors } from './props'
import { Rubble } from './rubble'
import { Meadow } from './meadow'
import { sky } from './sky'
import { TapeDeck } from './deck'
import { Weather } from './weather'
import type { Room, Rect } from '../world/room'
import { STYLE } from '../world/surfaces'
import { SIZE, worldObstacles, type Obstacle } from '../world/room'
import { Q, linear, type V, unit, smooth } from '../world/math'
import { structure, Batch, debris, shadowBatch, poolGroups } from './geometry'
import { lightMap, needles, waterField } from './textures'
import type { Signs } from './signs'
import { uniforms } from './optics'
import { stock, swingMap, swings } from '../world/stockroom'
import roomVertex from './shaders/room.vert?raw'
import { radiance } from './radiance'
import roomFragment from './shaders/room.frag?raw'
import ceramic from './shaders/ceramic.glsl?raw'
import dial from './shaders/dial.glsl?raw'
import interior from './shaders/interior.glsl?raw'
import water from './shaders/water.glsl?raw'
import fluorescent from './shaders/fluorescent.glsl?raw'
import relief from './shaders/relief.glsl?raw'
import visibility from './shaders/visibility.glsl?raw'
import luminaires from './shaders/luminaires.glsl?raw'
import panels from './shaders/panels.glsl?raw'
import skylight from './shaders/skylight.glsl?raw'
import penumbra from './shaders/penumbra.glsl?raw'
import transport from './shaders/transport.glsl?raw'
import probes from './shaders/probes.glsl?raw'
import hinge from './shaders/hinge.glsl?raw'
import type { Preset } from './quality'
export const lighting = hinge
  .replaceAll('HINGE_BLOCK', swingMap.block + '.0')
  .replaceAll('HINGE_COUNT', 1 + 2 * swingMap.step + '.0')
  .replaceAll('HINGE_HEADER', swingMap.header + '.0')
  .replaceAll('HINGE_COLUMNS', swingMap.columns + '.0')
const vertexShader = roomVertex.replace('#include <hinge>', lighting).replace('#include <probes>', probes)
const fragmentShader =
  radiance +
  roomFragment
    .replace('#include <hinge>', lighting)
    .replace('#include <skylight>', skylight)
    .replace('#include <penumbra>', penumbra)
    .replace('#include <transport>', transport)
    .replace('#include <passages>', apertureShader)
    .replace('#include <exits>', exitShader)
    .replace('#include <relief>', relief)
    .replace('#include <fluorescent>', fluorescent)
    .replace('#include <interior>', interior)
    .replace('#include <dial>', dial)
    .replace('#include <ceramic>', ceramic)
    .replace('#include <water>', water)
    .replace('#include <environment>', environment)
    .replace('#include <crt>', crt)
    .replace('#include <motor>', motor)
    .replace('#include <phone>', phone)
    .replace('#include <hunter>', hunter)
    .replace('#include <visibility>', visibility)
    .replace('#include <luminaires>', luminaires)
    .replace('#include <panels>', panels)
    .replace('#include <fixtureShadows>', fixtureShadows)
export interface Maps {
  hdr: boolean
  albedo: T.DataArrayTexture
  normal: T.DataArrayTexture
  signs: Signs
}
export type Placement = {
  key: string
  x: number
  z: number
  turn: number
  seed: number
  room: Room
  links?: Room
  solids?: Obstacle[]
  door?: Passage
}
export const vector = (p: V) => new T.Vector3(...p)
export const shadowMaterial = new T.ShaderMaterial({
  glslVersion: T.GLSL3,
  vertexShader: `
    in vec3 uvAlpha;
    out vec3 local;
    void main(){local=uvAlpha;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `
    in vec3 local;out vec4 result;
    void main(){
      float d=dot(local.xy,local.xy);
      result=vec4(.012,.009,.004,local.z*(1.-smoothstep(0.,1.,d))*exp(-1.78*d));
    }`,
  transparent: true,
  side: T.DoubleSide,
  depthWrite: false,
  forceSinglePass: true,
  polygonOffset: true,
  polygonOffsetFactor: -1,
})
export type Template = Awaited<ReturnType<typeof buildTemplate>>
export async function buildTemplate(r: Room, signs: Signs, compact = false, seed = 0) {
  const trees = r.models.some((m) => m.kind === 'pine' || m.kind === 'spruce' || m.kind === 'firline')
  const baked = Promise.all([
    lightMap(r.id, compact),
    trees ? needles() : null,
    buildMovements(r, signs, compact, seed),
  ])
  const { shell, trim, panes } = structure(r, signs)
  const passage = r.ports.length ? new PassageMap(r.id) : undefined
  let grouped: T.BufferGeometry | undefined
  const shade = shadowBatch(r),
    grit = debris(r, signs)
  const [map, sprig, movements] = await baked
  // All active and cached placements of this room share a single uniform.
  // A late response from a previous slider position cannot replace it.
  const lighting = { value: map }
  let disposed = false,
    version = 0
  // Optional. A slow or missing patch map must never hold up the start.
  const swing: { texture?: typeof map } = {}
  if (swings(r.id))
    void lightMap('hinge/' + r.id)
      .then((tex) => {
        if (disposed) {
          tex.image.close?.()
          tex.dispose()
        } else swing.texture = tex
      })
      .catch(() => {})
  const spec = r.spec
  // Three regular programs cover the whole world. Keep the samplers
  // for wet floor reflections on every type of floor. Only the rooms
  // with a water surface need refraction, wave transport and caustics.
  const aquatic =
    !!spec.exterior ||
    spec.zone === 'pool' ||
    spec.depth !== undefined ||
    spec.glass !== undefined ||
    r.rects.some(({ m }) => m.style === STYLE.water || m.style === STYLE.ocean)
  const hasWet = r.rects.some((f) => f.m.wet > 0.24) || spec.water !== undefined
  return {
    room: r,
    sprig,
    passage,
    movements,
    shell,
    trim,
    panes,
    shade,
    grit,
    lighting,
    get map() {
      return lighting.value
    },
    get poolSurfaces() {
      return (grouped ??= poolGroups(shell))
    },
    get compactLighting() {
      return compact
    },
    async changeLighting(small: boolean, current: () => boolean) {
      const ticket = ++version
      if (small === compact || disposed) return
      const next = await lightMap(r.id, small)
      let old = next
      if (ticket === version && !disposed && current()) {
        old = lighting.value
        lighting.value = next
        compact = small
      }
      old.dispose()
      old.image.close?.()
    },
    swing,
    aquatic,
    hasWet,
    reflective:
      hasWet ||
      spec.zone === 'store' ||
      r.models.length > 0 ||
      r.rects.some((f) => f.m.metal > 0.4 || f.m.rough < 0.38),
    dispose() {
      passage?.dispose()
      grouped?.dispose()
      for (const g of [shell, trim, panes, shade, grit, ...movements]) g.dispose()
      disposed = true
      swing.texture?.dispose()
      swing.texture?.image.close?.()
      lighting.value.dispose()
      lighting.value.image.close?.()
    },
  }
}
// A fixture keeps its original index in the transport mask while the active
// subset follows the camera. Axis widths are measured in metres.
function packFixtures(room: Room) {
  const axis = (v: V) => new T.Vector4(...unit(v), Math.hypot(...v) * 0.5)
  return room.lamps.map(({ p, u, v, color, power }, index) => ({
    p,
    bit: Math.min(31, index),
    u: axis(u),
    v: axis(v),
    energy: vector(linear(color)).multiplyScalar(power),
    // Prefer fixtures that actually reach the detailed furniture. Compute
    // once since a furnished plate can have hundreds of individual props.
    furnishing: room.models.reduce((best, { p: [x, , z] }) => {
      const horizontal = (x - p[0]) ** 2 + (z - p[2]) ** 2
      return Math.max(best, 1 / (1 + horizontal / (1.62 + 0.18 * p[1] * p[1])))
    }, 0),
    rank: 0,
  }))
}
export class Plate {
  readonly byteLighting: boolean
  readonly passage?: PassageLight
  private exitField?: T.DataTexture
  readonly exitBeam?: ExitBeam
  private phone = false
  private programs = new Set<T.ShaderMaterial>()
  // Moving props and the static room use the same program variant. Some
  // are installed after the first render or retained while changing rooms.
  register(material: T.ShaderMaterial) {
    this.programs.add(material)
    this.configure(material)
    material.addEventListener('dispose', () => this.programs.delete(material))
    return material
  }
  private configure(material: T.ShaderMaterial) {
    const flags = material.defines
    if (this.byteLighting) flags.BYTE_LIGHT = 1
    delete flags.PHONE
    delete flags.BUILDING
    delete flags.WINDOWLESS
    delete flags.AQUATIC
    if (this.phone) flags.PHONE = 1
    else if (this.data.aquatic) flags.AQUATIC = 1
    else {
      flags.BUILDING = 1
      if (!this.room.spec.daylight) flags.WINDOWLESS = 1
    }
  }
  private programFor(phone: boolean) {
    if (this.phone === phone) return
    this.phone = phone
    for (const material of this.programs) {
      this.configure(material)
      material.needsUpdate = true
    }
  }
  doors?: SlidingDoors
  panel?: ReturnType<typeof stockPanel>
  front?: ReturnType<typeof frontPanel>
  blockers: Obstacle[]
  scene = new T.Scene()
  inv = new T.Matrix4()
  near: T.Mesh
  grit: T.Mesh
  rubble?: Rubble
  meadow?: Meadow
  private grass?: Rect
  shade: T.Mesh
  details: T.Mesh[] = []
  props: T.Mesh[]
  base: T.Mesh
  glazing?: T.ShaderMaterial
  shader: T.ShaderMaterial
  sun: T.Vector3
  sunPane = new T.Matrix4().multiplyScalar(0)
  day: T.Vector3
  haze: T.Vector3
  sunMatrix = new T.Matrix4()
  sky?: ReturnType<typeof sky>
  deck?: TapeDeck
  weather?: Weather
  sunJoined = 0
  sunTarget?: T.WebGLRenderTarget
  cube?: T.WebGLCubeRenderTarget
  waterReady?: Promise<void>
  skyReady?: Promise<void>
  secondCube?: T.WebGLCubeRenderTarget
  secondProbe = new T.Vector3()
  distance = 0
  probe = new T.Vector3()
  area = uniforms(shadowUniforms())
  readonly sources: ReturnType<typeof packFixtures>
  lamps = Array.from({ length: 8 }, () => new T.Vector4(0, 0, 0, -1))
  private readonly emitterU = Array.from({ length: 8 }, () => new T.Vector4())
  private readonly emitterV = Array.from({ length: 8 }, () => new T.Vector4())
  private readonly energy = Array.from({ length: 8 }, () => new T.Vector3())
  localCamera = new T.Vector3()
  get room() {
    return this.place.room
  }
  constructor(
    public place: Placement,
    public data: Template,
    maps: Maps,
    assets: T.BufferGeometry,
    public compact = false,
  ) {
    this.byteLighting = !maps.hdr
    const { x, z, turn, seed, room } = place
    if (data.passage && place.links?.ports.length) this.passage = new PassageLight(place)
    this.sources = packFixtures(room)
    if (room.tapeLight) this.deck = new TapeDeck(room, room.tapeLight)
    this.blockers = (place.solids ?? worldObstacles(room, place.links, x, z, turn * Q)).filter(
      (b) => !b.step && b.top - b.bottom > 0.68 && Math.max(b.sx, b.sz) > 0.185,
    )
    const { spec } = room
    this.scene.position.set(x * SIZE, 0, z * SIZE)
    this.scene.rotation.y = turn * Q
    this.scene.updateMatrixWorld(true)
    this.inv.copy(this.scene.matrixWorld).invert()
    const sun = vector(unit(spec.sun || [0, 1, 0]))
    this.sun = sun.clone().transformDirection(this.scene.matrixWorld)
    if (spec.glass) {
      // Project any world point along the local direction of sunlight.
      // The third component is the distance below the plane of the glass.
      const [cx, cz, r, h] = spec.glass
      const ax = sun.x / sun.y,
        az = sun.z / sun.y
      this.sunPane
        .set(
          1 / r,
          -ax / r,
          0,
          (ax * h - cx) / r,
          0,
          -az / r,
          1 / r,
          (az * h - cz) / r,
          0,
          -1,
          0,
          h,
          0,
          0,
          0,
          1,
        )
        .multiply(this.inv)
    }
    this.day = vector(spec.daylight || [0, 0, 0])
    this.haze = vector(linear(spec.tint)).multiplyScalar(spec.exterior ? 0.96 : 0.142)
    if (spec.exterior) {
      this.sky = sky(spec.exterior, this.sun, this.day)
      if (this.byteLighting) this.sky.material.defines.BYTE_LIGHT = 1
      this.scene.add(this.sky)
    }
    const drips = Array.from(
      { length: 8 },
      (_, i) => new T.Vector2(room.leaks[i]?.x ?? 0, room.leaks[i]?.z ?? 0),
    )
    const daylight = exitLight(place, !data.sprig && !swings(room.id))
    this.exitField = daylight.texture
    const { uExitRay, uExitPower } = daylight.uniforms
    if (place.door && uExitRay.z < -0.001)
      this.exitBeam = new ExitBeam(place.door, uExitRay, uExitPower, this.exitField)
    const u = uniforms({
      ...daylight.uniforms,
      uBreaker: new T.Vector4(0, 0, 0, 0),
      uHaunting: 0,
      uWakes: sleepingWaves(),
      uDrips: drips,
      uRipples: null,
      uWetField: false,
      uDripCount: Math.min(8, room.leaks.length),
      uPlayback: null,
      uTube: this.deck?.source ?? new T.Vector4(0, 0, 0, -1),
      uTubePlane: this.deck?.plane ?? new T.Vector4(),
      uFilm: this.deck?.frame ?? new T.Vector4(-1, 0, 0, 0),
      uEmission: this.deck?.delta ?? new T.Vector3(),
      ...passageUniforms(this.passage),
      uReach: null,
      uAlbedo: maps.albedo,
      uNormal: maps.normal,
      uSigns: maps.signs.tex,
      uBake: data.map,
      // Stay within sixteen texture units. The opening's depth map
      // shares this sampler with the hinge and foliage. A furnished room
      // that needs the needle cutout uses the center ray for solar reach.
      uSwing: data.sprig ?? this.exitField ?? null,
      uDoorFrame: -1,
      uFirstHall: room.id === 'threshold',
      uFire: spec.exterior === 'camp',
      uRadius: spec.exterior ? 36 : 12,
      uHeight: room.h,
      uBounce: 1,
      uGain: 0.98,
      uPass: 0,
      uSeed: (seed % 533) * 0.211,
      uFlicker: 1,
      uTime: 0,
      uLevel: 2,
      uFog: spec.fog,
      uViewFog: spec.fog,
      uViewHaze: this.haze,
      uRange: 36,
      uHaze: this.haze,
      uWorldRoom: this.inv,
      // Keep the pile and seams attached to the floor when the origin moves.
      uRoll: new T.Vector2(x - 16 * Math.round(x / 16), z - 16 * Math.round(z / 16)).multiplyScalar(SIZE),
      uLocalSun: sun,
      uSun: this.sun,
      uDay: this.day,
      uGlass: new T.Vector4(...(spec.glass || [0, 0, 0, 0])),
      uLamps: this.lamps,
      uLampU: this.emitterU,
      uLampV: this.emitterV,
      uLampEnergy: this.energy,
      uMobileProp: false,
      uWorn: Number(room.worn),
      uDepthPool: spec.depth ?? 0,
      uWaterLine: spec.water ?? 0,
      uPool: Number(spec.zone === 'pool'),
      uSunMatrix: this.sunMatrix,
      uSunDepth: null,
      uSunRadius: 0.0047,
      uSunMap: 0,
      uMotionMatrix: new T.Matrix4(),
      uMotionBounds: new T.Vector4(-1, -1, 1, 1),
      uMotionDepth: null,
      uMotionMap: 0,
      uTorchDepth: null,
      uTorchMatrix: new T.Matrix4(),
      uTorchOrigin: new T.Vector3(),
      uBounceGrid: null,
      uGridOrigin: new T.Vector3(),
      uTorchGI: 0,
      uFlash: 0,
      uMirrorMatrix: new T.Matrix4(),
      uMirror: null,
      uMirrorLine: 0,
      uMirrorPower: 0,
      uCube: null,
      uProbe: this.probe,
      uCubePower: 0,
      uProbeRange: 32,
      uCube2: null,
      uProbe2: this.secondProbe,
      uSecond: 0,
    })
    Object.assign(u, this.area)
    u.uBake = data.lighting
    this.shader = new T.ShaderMaterial({
      glslVersion: T.GLSL3,
      uniforms: u,
      vertexShader,
      fragmentShader,
      side: T.DoubleSide,
    })
    this.register(this.shader)
    if (spec.exterior) this.weather = new Weather(this)
    const mesh = (g: T.BufferGeometry, mat = this.shader) => {
      const m = new T.Mesh(g, mat)
      m.matrixAutoUpdate = false
      if (g.index?.count) this.scene.add(m)
      return m
    }
    if (room.id === 'store' || room.id === 'threshold') this.panel = stockPanel(this, maps.signs)
    if (room.id === 'store') this.front = frontPanel(this, maps.signs)
    if (room.lifts.length) this.doors = new SlidingDoors(this)
    this.base = mesh(data.shell)
    this.near = mesh(data.trim)
    this.props = sectors(assets).map((g) => mesh(g))
    for (const m of this.props) m.layers.enable(casterLayer)
    if (data.panes.index?.count) {
      this.glazing = new T.ShaderMaterial({
        glslVersion: T.GLSL3,
        uniforms: u,
        vertexShader,
        fragmentShader,
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
        forceSinglePass: true,
      })
      this.register(this.glazing)
      const panes = mesh(data.panes, this.glazing)
      panes.layers.set(1)
      panes.renderOrder = 3
    }
    if (place.links) {
      const batch = new Batch()
      for (const rect of place.links.rects) batch.rect(rect, maps.signs, 1)
      const extra = mesh(batch.finish())
      const shadow = mesh(shadowBatch(place.links), shadowMaterial)
      shadow.layers.set(1)
      shadow.renderOrder = 1
      this.details.push(extra, shadow)
    }
    if (room.id === 'dry-hall' || room.id === 'basin') this.rubble = new Rubble(room, this.scene, this.shader)
    if (this.rubble) this.register(this.rubble.mat)
    if (spec.exterior)
      this.grass = room.rects.find(
        (f) => f.map && (f.m.style === STYLE.meadow || f.m.style === STYLE.infield),
      )
    this.grit = mesh(data.grit)
    this.grit.layers.set(1)
    this.shade = mesh(data.shade, shadowMaterial)
    this.shade.layers.set(1)
    this.shade.renderOrder = 1
    this.refreshFields()
  }
  private refreshFields() {
    const compact = this.compact
    this.skyReady = this.sky?.stream(compact)
    if (this.room.waterSurfaces.length) {
      // Optional wave transport streams independently of the room. The
      // analytical surface remains playable through a slow or failed fetch.
      this.waterReady = waterField(compact)
        .then((field) => {
          if (this.compact === compact) this.set({ uRipples: field, uWetField: true })
        })
        .catch(() => {})
    }
  }
  swapProps(assets: T.BufferGeometry, compact: boolean) {
    for (const old of this.props) {
      old.removeFromParent()
      old.geometry.dispose()
    }
    this.props = sectors(assets).map((g) => {
      const m = new T.Mesh(g, this.shader)
      m.layers.enable(casterLayer)
      m.matrixAutoUpdate = false
      if (g.index?.count) this.scene.add(m)
      return m
    })
    this.compact = compact
    this.refreshFields()
    if (this.room.models.length) this.dropGPU()
  }
  hinge(angle: number) {
    if (!this.panel) return
    this.panel.rotation.y = -angle
    const { texture } = this.data.swing
    const u = this.shader.uniforms
    u.uSwing.value = texture ?? null
    u.uDoorFrame.value = texture && angle !== 0 ? swingMap.step * (1 + angle / stock.swing) : -1
  }
  set(data: Record<string, unknown>) {
    if (this.sky) {
      if ('uTime' in data) {
        this.sky.material.uniforms.time.value = data.uTime
        this.weather?.tick(data.uTime as number)
      }
      if ('uLevel' in data) {
        this.sky.material.uniforms.level.value = data.uLevel
        this.weather?.quality(data.uLevel as number)
      }
    }
    const u = this.shader.uniforms
    for (const key in data) u[key].value = data[key]
    if (this.deck) u.uPlayback.value = this.deck.texture ?? null
  }
  update(camera: T.PerspectiveCamera, f: Preset, height: number) {
    const p = this.localCamera.copy(camera.position).applyMatrix4(this.inv)
    const d = this.room.spec.exterior
      ? 0
      : Math.hypot(Math.max(0, Math.abs(p.x) - 12), Math.max(0, Math.abs(p.z) - 12))
    this.programFor(f.probes === 0)
    this.area.uAreaCount.value = 0
    this.area.uAreaMap.value = null
    this.distance = d
    // Fog may conceal the streaming frontier but should never erase the
    // far corner of the current 24 m square, or the shop's street outside.
    const local = 42 - 18 * smooth((d - 12) / 13)
    const range = this.room.spec.exterior
      ? 164
      : this.room.id === 'store'
        ? 69
        : this.room.landmark !== undefined
          ? f.distance * 1.68
          : Math.max(f.distance, local)
    this.shader.uniforms.uRange.value = range
    this.scene.visible = d < f.distance * (this.room.landmark === undefined ? 1 : 1.68)
    this.near.visible = d < Math.min(f.distance * 0.61, 21)
    for (const props of this.props)
      props.visible =
        d < (this.room.landmark === undefined ? Math.min(f.distance * 0.81, 27) : f.distance * 1.13)
    this.grit.visible = d < 12
    this.rubble?.update(camera, p, f, height, d < 9)
    if (this.grass && !this.meadow && f.grit >= 0.5) {
      this.meadow = new Meadow(this.room, this.grass, this.scene, this.shader)
      this.register(this.meadow.mat)
    }
    this.meadow?.update(camera, p, f)
    this.shade.visible = d < 17
    const g = this.data.grit
    if (g.index) g.setDrawRange(0, Math.floor((g.index.count * f.grit) / 6) * 6)
    if (!this.scene.visible) return
    if (this.sources.length > 8) {
      for (const light of this.sources) {
        const q = light.p
        light.rank = (q[0] - p.x) ** 2 + (q[2] - p.z) ** 2 + 0.35 * (q[1] - p.y) ** 2
      }
      this.sources.sort((a, b) => a.rank - b.rank)
    }
    const cut = this.sources[8]?.rank
    for (let i = 0; i < Math.min(8, this.sources.length); i++) {
      const light = this.sources[i]
      const fade = cut === undefined ? 1 : Math.min(1, (cut - light.rank) / Math.max(1, 0.17 * cut))
      this.lamps[i].set(...light.p, light.bit)
      this.emitterU[i].copy(light.u)
      this.emitterV[i].copy(light.v)
      this.energy[i].copy(light.energy)
      if (light.bit === this.deck?.source.w) this.energy[i].add(this.deck.delta)
      this.energy[i].multiplyScalar(fade)
    }
  }
  private poolPrograms?: T.ShaderMaterial[]
  poolPass(active: boolean) {
    if (!active) {
      this.base.material = this.shader
      this.base.geometry = this.data.shell
      return
    }
    const specialized = (style: number) =>
      this.register(
        new T.ShaderMaterial({
          glslVersion: T.GLSL3,
          side: T.DoubleSide,
          uniforms: this.shader.uniforms,
          defines: { POOL_MATERIAL: style },
          vertexShader,
          fragmentShader,
        }),
      )
    this.poolPrograms ??= [this.shader, specialized(STYLE.tile), specialized(STYLE.water)]
    this.base.material = this.poolPrograms
    this.base.geometry = this.data.poolSurfaces
  }
  private reflected?: T.ShaderMaterial
  // A dedicated mirrored program lets the compiler remove ray marching,
  // secondary reflections and highlight searches. Share every uniform.
  mirrorPass(active: boolean) {
    if (active && !this.reflected)
      this.reflected = new T.ShaderMaterial({
        glslVersion: T.GLSL3,
        side: T.DoubleSide,
        uniforms: this.shader.uniforms,
        defines: this.byteLighting ? { REFLECTED: 1, BYTE_LIGHT: 1 } : { REFLECTED: 1 },
        vertexShader,
        fragmentShader,
      })
    const shader = active ? this.reflected! : this.shader
    this.base.material = this.near.material = this.grit.material = shader
    for (const prop of this.props) prop.material = shader
  }
  dropGPU() {
    this.sunTarget?.dispose()
    this.sunTarget = undefined
    this.cube?.dispose()
    this.cube = undefined
    this.secondCube?.dispose()
    this.secondCube = undefined
    this.set({ uSunMap: 0, uSunDepth: null, uCube: null, uCubePower: 0, uCube2: null, uSecond: 0 })
  }
  dispose() {
    this.doors?.dispose()
    this.exitField?.dispose()
    this.front?.material.dispose()
    this.front?.geometry.dispose()
    this.panel?.material.dispose()
    this.panel?.geometry.dispose()
    this.rubble?.dispose()
    this.meadow?.dispose()
    this.weather?.dispose()
    this.deck?.dispose()
    this.sky?.release()
    this.dropGPU()
    this.shader.dispose()
    if (this.poolPrograms)
      for (const material of this.poolPrograms) if (material !== this.shader) material.dispose()
    this.reflected?.dispose()
    this.glazing?.dispose()
    this.scene.removeFromParent()
    for (const prop of this.props) prop.geometry.dispose()
    for (const detail of this.details) detail.geometry.dispose()
  }
}
