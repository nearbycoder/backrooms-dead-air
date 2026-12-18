import * as T from 'three'
import { SlidingDoors } from './sliding'
import { stockPanel, frontPanel } from './stock-panel'
import { sleepingWaves } from './traces'
import { sectors } from './props'
import { Rubble } from './rubble'
import { sky } from './sky'
import { Weather } from './weather'
import type { Room } from '../world/room'
import { SIZE, worldObstacles, type Obstacle } from '../world/room'
import { Q, linear, type V, unit } from '../world/math'
import { structure, Batch, debris, shadowBatch } from './geometry'
import { lightMap, needles } from './textures'
import type { Signs } from './signs'
import { uniforms } from './optics'
import { stock, swingMap, swings } from '../world/stockroom'
import roomVertex from './shaders/room.vert?raw'
import roomFragment from './shaders/room.frag?raw'
import hinge from './shaders/hinge.glsl?raw'
import type { Preset } from './quality'
const lighting = hinge
  .replaceAll('HINGE_BLOCK', swingMap.block + '.0')
  .replaceAll('HINGE_COUNT', 1 + 2 * swingMap.step + '.0')
  .replaceAll('HINGE_HEADER', swingMap.header + '.0')
  .replaceAll('HINGE_COLUMNS', swingMap.columns + '.0')
const vertexShader = roomVertex.replace('#include <hinge>', lighting)
const fragmentShader = roomFragment.replace('#include <hinge>', lighting)
export interface Maps {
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
export async function buildTemplate(r: Room, signs: Signs) {
  const trees = r.models.some((m) => m.kind === 'pine' || m.kind === 'spruce' || m.kind === 'firline')
  const baked = Promise.all([lightMap(r.id), trees ? needles() : null])
  const { shell, trim, panes } = structure(r, signs)
  const shade = shadowBatch(r),
    grit = debris(r, signs)
  const [map, sprig] = await baked
  let disposed = false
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
  const hasWet = r.rects.some((f) => f.m.wet > 0.24) || spec.water !== undefined
  return {
    room: r,
    sprig,
    shell,
    trim,
    panes,
    shade,
    grit,
    map,
    swing,
    hasWet,
    dispose() {
      for (const g of [shell, trim, panes, shade, grit]) g.dispose()
      disposed = true
      swing.texture?.dispose()
      swing.texture?.image.close?.()
      map.dispose()
      map.image.close?.()
    },
  }
}
export class Plate {
  doors?: SlidingDoors
  panel?: ReturnType<typeof stockPanel>
  front?: ReturnType<typeof frontPanel>
  blockers: Obstacle[]
  scene = new T.Scene()
  inv = new T.Matrix4()
  near: T.Mesh
  grit: T.Mesh
  rubble?: Rubble
  shade: T.Mesh
  details: T.Mesh[] = []
  props: T.Mesh[]
  base: T.Mesh
  glazing?: T.ShaderMaterial
  shader: T.ShaderMaterial
  sun: T.Vector3
  day: T.Vector3
  haze: T.Vector3
  sunMatrix = new T.Matrix4()
  sky?: ReturnType<typeof sky>
  weather?: Weather
  sunJoined = 0
  sunTarget?: T.WebGLRenderTarget
  cube?: T.WebGLCubeRenderTarget
  secondCube?: T.WebGLCubeRenderTarget
  secondProbe = new T.Vector3()
  distance = 0
  probe = new T.Vector3()
  lamps = Array.from({ length: 8 }, () => new T.Vector4())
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
    const { x, z, turn, seed, room } = place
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
    this.day = vector(spec.daylight || [0, 0, 0])
    this.haze = vector(linear(spec.tint)).multiplyScalar(spec.exterior ? 0.96 : 0.142)
    if (spec.exterior) {
      this.sky = sky(spec.exterior, this.sun, this.day)
      this.scene.add(this.sky)
    }
    const drips = Array.from(
      { length: 8 },
      (_, i) => new T.Vector2(room.leaks[i]?.x ?? 0, room.leaks[i]?.z ?? 0),
    )
    const u = uniforms({
      uBreaker: new T.Vector4(0, 0, 0, 0),
      uHaunting: 0,
      uWakes: sleepingWaves(),
      uDrips: drips,
      uDripCount: Math.min(8, room.leaks.length),
      uPlayback: null,
      uBough: data.sprig,
      uAlbedo: maps.albedo,
      uNormal: maps.normal,
      uSigns: maps.signs.tex,
      uBake: data.map,
      uSwing: null,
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
      uLocalSun: sun,
      uSun: this.sun,
      uDay: this.day,
      uGlass: new T.Vector4(...(spec.glass || [0, 0, 0, 0])),
      uLamps: this.lamps,
      uMobileProp: false,
      uWorn: Number(room.worn),
      uDepthPool: spec.depth ?? 0,
      uWaterLine: spec.water ?? 0,
      uPool: Number(spec.zone === 'pool'),
      uSunMatrix: this.sunMatrix,
      uSunDepth: null,
      uSunMap: 0,
      uMotionMatrix: new T.Matrix4(),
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
      uCube2: null,
      uProbe2: this.secondProbe,
      uSecond: 0,
    })
    this.shader = new T.ShaderMaterial({
      glslVersion: T.GLSL3,
      uniforms: u,
      vertexShader,
      fragmentShader,
      side: T.DoubleSide,
    })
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
    this.grit = mesh(data.grit)
    this.grit.layers.set(1)
    this.shade = mesh(data.shade, shadowMaterial)
    this.shade.layers.set(1)
    this.shade.renderOrder = 1
  }
  swapProps(assets: T.BufferGeometry, compact: boolean) {
    for (const old of this.props) {
      old.removeFromParent()
      old.geometry.dispose()
    }
    this.props = sectors(assets).map((g) => {
      const m = new T.Mesh(g, this.shader)
      m.matrixAutoUpdate = false
      if (g.index?.count) this.scene.add(m)
      return m
    })
    this.compact = compact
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
  }
  update(camera: T.PerspectiveCamera, f: Preset, height: number) {
    const p = this.localCamera.copy(camera.position).applyMatrix4(this.inv)
    const d = this.room.spec.exterior
      ? 0
      : Math.hypot(Math.max(0, Math.abs(p.x) - 12), Math.max(0, Math.abs(p.z) - 12))
    this.distance = d
    this.scene.visible = d < f.distance * (this.room.landmark === undefined ? 1 : 1.68)
    this.near.visible = d < Math.min(f.distance * 0.61, 21)
    for (const props of this.props)
      props.visible =
        d < (this.room.landmark === undefined ? Math.min(f.distance * 0.81, 27) : f.distance * 1.13)
    this.grit.visible = d < 12
    this.rubble?.update(camera, p, f, height, d < 9)
    this.shade.visible = d < 17
    const g = this.data.grit
    if (g.index) g.setDrawRange(0, Math.floor((g.index.count * f.grit) / 6) * 6)
    if (!this.scene.visible) return
    const list = this.room.lamps.slice()
    const d2 = ({ p: q }: { p: V }) => (q[0] - p.x) ** 2 + (q[2] - p.z) ** 2
    list.sort((l, k) => d2(l) - d2(k))
    this.lamps.forEach((v, i) => {
      const light = list[i]
      if (light) v.set(...light.p, light.power * 0.072)
      else v.set(0, 0, 0, 0)
    })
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
    this.front?.material.dispose()
    this.front?.geometry.dispose()
    this.panel?.material.dispose()
    this.panel?.geometry.dispose()
    this.rubble?.dispose()
    this.weather?.dispose()
    this.sky?.geometry.dispose()
    this.sky?.material.dispose()
    this.dropGPU()
    this.shader.dispose()
    this.glazing?.dispose()
    this.scene.removeFromParent()
    for (const prop of this.props) prop.geometry.dispose()
    for (const detail of this.details) detail.geometry.dispose()
  }
}
