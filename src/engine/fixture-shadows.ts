import * as T from 'three'
import type { Plate } from './plate'
import type { V } from '../world/math'
import { clamp } from '../world/math'

// A depth atlas for detail omitted from the baked proxy geometry and for
// moving actors. Store linear depth moments and coverage in separate channels
// so a mipmapped texel spanning a chair leg and open air retains both.
export const casterLayer = 4
export const shadowSlots = 4
export function shadowUniforms() {
  return {
    uAreaCount: 0,
    uAreaMap: null as T.Texture | null,
    uAreaLight: Array.from({ length: shadowSlots }, () => new T.Vector4()),
    uAreaShape: Array.from({ length: shadowSlots }, () => new T.Vector4()),
    uAreaFlux: Array.from({ length: shadowSlots }, () => new T.Vector3()),
  }
}

const captureMaterial = (hdr: boolean) =>
  new T.ShaderMaterial({
    uniforms: { extent: { value: 1 } },
    glslVersion: T.GLSL3,
    side: T.DoubleSide,
    vertexShader: `out float z;
    void main(){
      vec4 view=modelViewMatrix*vec4(position,1.);
      z=-view.z;
      gl_Position=projectionMatrix*view;
    }`,
    // The byte version splits normalized depth into two digits and uses
    // the full fourth channel to encode a quadratic. All four values can
    // be interpolated and mipmapped before recovering either moment.
    fragmentShader: hdr
      ? `in float z;out vec4 moments;
    void main(){moments=vec4(1.,z,z*z,1.);}`
      : `
    uniform float extent;
    in float z;out vec4 moments;
    void main(){
      float d=clamp(z/extent,0.,1.);
      moments=vec4(1.,floor(255.*d)/255.,4.*d*(1.-d),fract(255.*d));
    }`,
  })
const focalScale = 0.25
const fov = (2 * Math.atan(0.5 / focalScale) * 180) / Math.PI

export interface Fixture {
  p: V
  bit: number
  u: T.Vector4
  v: T.Vector4
  energy: T.Vector3
  furnishing: number
  rank: number
}
interface Selection {
  light: Fixture
  plate: Plate
  priority: number
  moving: boolean
  actor: boolean
}
type Cached = { light: Fixture; geometry?: number; moving: boolean }
const order = (a: Selection, b: Selection) => b.priority - a.priority
const sizes = [0, 0, 256, 384, 512, 768]
const budgets = [0, 0, 1, 2, 4, 4]
const EPS = 0.002
export class FixtureShadows {
  private camera = new T.PerspectiveCamera(fov, 1, 0.067, 18)
  private point = new T.Vector3()
  private local = new T.Vector3()
  private gaze = new T.Vector3()
  private clearColor = new T.Color()
  private cache: (Cached | undefined)[] = []
  private list: Selection[] = []
  map?: T.WebGLRenderTarget
  draws = 0
  enabled = true
  private capture: T.ShaderMaterial
  constructor(private hdr: boolean) {
    this.capture = captureMaterial(hdr)
    this.camera.layers.set(casterLayer)
  }
  private select(near: Plate[], eyeCamera: T.Camera, actor?: T.Object3D) {
    const sorted = this.list
    sorted.length = 0
    for (const plate of near) {
      const r = plate.room
      if (r.spec.exterior || !plate.scene.visible) continue
      const anchor = r.installation?.mark,
        eye = plate.localCamera
      const enemy = actor ? this.local.copy(actor.position).applyMatrix4(plate.inv) : null
      const facing = eyeCamera.getWorldDirection(this.gaze).transformDirection(plate.inv)
      const inside = enemy && Math.max(Math.abs(enemy.x), Math.abs(enemy.z)) < 14.2
      if (!anchor && !inside && !r.models.length && !r.floats.length) continue
      for (const light of plate.sources) {
        const [x, y, z] = light.p
        if (
          y < 1.22 ||
          Math.abs(light.u.y) + Math.abs(light.v.y) > 0.01 ||
          light.u.x * light.v.z - light.u.z * light.v.x < 0.97
        )
          continue
        const dx = x - eye.x,
          dz = z - eye.z,
          range = dx * dx + dz * dz
        if (range >= 237) continue
        const reach = (x: number, z: number) =>
          1 / (1 + ((x - light.p[0]) ** 2 + (z - light.p[2]) ** 2) / (1.62 + 0.18 * y * y))
        const live = inside ? reach(enemy.x, enemy.z) : 0
        const stage = anchor ? reach(anchor.x, anchor.z) : 0
        // Invalidate a cached quadrant over the entire projected footprint of
        // a moving mesh, including its limbs outside the center of the cone.
        const cone = (y + 0.9) * 2
        const cast = !!inside && Math.max(Math.abs(x - enemy.x), Math.abs(z - enemy.z)) < cone + 1.84
        const moving =
          cast ||
          r.floats.length > 0 ||
          (!!anchor && Math.max(Math.abs(x - anchor.x), Math.abs(z - anchor.z)) < cone + 4.9)
        if (!moving && light.furnishing < 0.033) continue
        const flux = 4 * light.u.w * light.v.w * light.energy.length()
        const view = 1 + (0.375 * (dx * facing.x + dz * facing.z)) / Math.sqrt(8 + range)
        const relevance = view * (0.38 + 2.6 * light.furnishing + 12 * stage + 15 * live)
        const priority =
          (flux * relevance * (1 - clamp(range / 237)) ** 2) / (1 + 0.11 * range + 0.05 * y * y)
        if (priority > EPS) sorted.push({ light, plate, priority, moving, actor: cast })
      }
    }
    sorted.sort(order)
    return sorted
  }
  private allocate(size: number) {
    if (this.map?.width !== size * 2) {
      this.map?.dispose()
      this.map = new T.WebGLRenderTarget(2 * size, 2 * size, {
        type: this.hdr ? T.HalfFloatType : T.UnsignedByteType,
        generateMipmaps: false,
        minFilter: T.LinearMipmapLinearFilter,
        magFilter: T.LinearFilter,
        depthBuffer: true,
        stencilBuffer: false,
      })
      this.map.texture.name = 'Fluorescent shadow moments'
      this.cache = []
    }
    return this.map
  }
  render(gl: T.WebGLRenderer, world: T.Scene, near: Plate[], eye: T.Camera, level: number) {
    this.draws = 0
    if (!this.enabled || level < 2) {
      this.list.length = 0
      if (level < 2 && this.map) this.release()
      return
    }
    // Reflected apparitions live on another layer and never cast a shadow
    // into the room. A physical creature may walk right through the doorway.
    const actor = world.children.find(
      (c) => c.visible && c.userData.hunter && c.layers.isEnabled(casterLayer),
    )
    const list = this.select(near, eye, actor)
    const count = Math.min(budgets[level], list.length)
    if (!count) return
    const cutoff = list[count]?.priority ?? 0
    const size = sizes[level],
      map = this.allocate(size)
    const dirty: { slot: number; pick: Selection }[] = []
    const chosen = list.slice(0, count)
    const slots = chosen.map(({ light }) => this.cache.findIndex((c) => c?.light === light))
    for (let i = 0; i < count; i++) {
      const pick = chosen[i],
        { plate, light, priority, moving } = pick
      let slot = slots[i]
      if (slot < 0) {
        slot = 0
        while (slots.includes(slot)) slot++
        slots[i] = slot
      }
      const stored = this.cache[slot],
        geometry = plate.props[0]?.geometry.id
      if (!stored || stored.light !== light || moving || stored.moving || stored.geometry !== geometry) {
        this.cache[slot] = { light, geometry, moving }
        dirty.push({ slot, pick })
      }
      const u = plate.area,
        k = u.uAreaCount.value++,
        a = light.u,
        b = light.v
      // The high bits select the real-time occlusion value for this
      // specular light. The low five bits address the baked light mask.
      const spec = plate.sources.indexOf(light)
      if (spec >= 0 && spec < 8) plate.lamps[spec].w = light.bit + 32 * (k + 1)
      u.uAreaMap.value = map.texture
      u.uAreaLight.value[k].set(...light.p, light.bit)
      const weight =
        clamp((priority - cutoff) / Math.max(EPS, 0.216 * priority)) * clamp((priority - EPS) * 26)
      u.uAreaShape.value[k].set(
        Math.abs(a.x) * a.w + Math.abs(b.x) * b.w,
        Math.abs(a.z) * a.w + Math.abs(b.z) * b.w,
        slot,
        weight,
      )
      u.uAreaFlux.value[k].copy(light.energy).multiplyScalar(4 * a.w * b.w)
    }
    if (!dirty.length) return
    const camera = this.camera,
      old = gl.getRenderTarget()
    const bg = world.background,
      override = world.overrideMaterial
    const alpha = gl.getClearAlpha(),
      auto = gl.autoClear
    gl.getClearColor(this.clearColor)
    world.background = null
    world.overrideMaterial = this.capture
    gl.autoClear = true
    gl.setClearColor(0, 0)
    // A lamp's transport mask is local to one plate. Do not capture an
    // adjacent plate's props through its walls, or cache them after eviction.
    const visible = world.children.filter((c) => c.visible && c instanceof T.Scene)
    try {
      if (!map.texture.generateMipmaps) {
        gl.setRenderTarget(map)
        gl.clear()
        map.scissorTest = true
        map.texture.generateMipmaps = true
      }
      for (const child of visible) child.visible = false
      for (const [
        index,
        {
          slot,
          pick: { plate, light, actor: cast },
        },
      ] of dirty.entries()) {
        if (actor) actor.visible = cast
        plate.scene.visible = true
        camera.position.set(...light.p).applyMatrix4(plate.scene.matrixWorld)
        camera.up.set(0, 0, -1).applyQuaternion(plate.scene.quaternion)
        const target = this.point.copy(camera.position)
        target.y -= 1
        camera.lookAt(target)
        camera.far = light.p[1] + 0.89
        this.capture.uniforms.extent.value = camera.far
        camera.updateProjectionMatrix()
        camera.updateMatrixWorld()
        map.viewport.set((slot & 1) * size, (slot >> 1) * size, size, size)
        map.scissor.copy(map.viewport)
        // Regenerate the mip chain only after the last changed quadrant.
        map.texture.mipmapsAutoUpdate = index === dirty.length - 1
        gl.setRenderTarget(map)
        gl.render(world, camera)
        plate.scene.visible = false
        this.draws++
      }
    } finally {
      for (const child of visible) child.visible = true
      if (actor) actor.visible = true
      gl.setRenderTarget(old)
      gl.setClearColor(this.clearColor, alpha)
      gl.autoClear = auto
      world.background = bg
      world.overrideMaterial = override
    }
  }
  private release() {
    this.map?.dispose()
    this.map = undefined
    this.list.length = this.cache.length = 0
  }
  dispose() {
    this.release()
    this.capture.dispose()
  }
}
