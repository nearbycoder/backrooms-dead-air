import * as T from 'three'
import { gap, CAR } from '../world/lift'
import { type Passage, width, height, relative, throughDoor, sill } from '../world/outside/destinations'
import { target, uniforms } from './optics'
import type { Engine, RenderFX } from './renderer'
import type { Plate } from './plate'
import { Decorations } from './objects'
import { turn } from '../world/math'

// Use a small off-axis view from across the room. Near the frame, project
// a matching camera view through the opening. A flat texture stretched over
// a wide field can otherwise collapse to a handful of pixels at the sill.
const portalInset = sill - 0.103
const yAxis = new T.Vector3(0, 1, 0)
export class Doorway {
  target = target(8, 8, true, true)
  camera = new T.PerspectiveCamera()
  shader = new T.ShaderMaterial({
    glslVersion: T.GLSL3,
    uniforms: uniforms({ image: this.target.texture, ready: 0, time: 0, projected: 0 }),
    vertexShader: `out vec2 q; out vec4 clip;
    void main(){
      q=uv;
      clip=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_Position=clip;
    }`,
    fragmentShader: `
    uniform sampler2D image;uniform float ready;uniform float time;
    uniform bool projected; in vec2 q;in vec4 clip;out vec4 color;
    void main(){
      float grain=fract(sin(dot(floor(q*vec2(177,267)),vec2(12.76,81.93))+floor(time*24.))*1381.573);
      float line=sin(q.y*313.+time*18.)*.5+.5;
      float edge=smoothstep(0.,.018,min(min(q.x,1.-q.x),min(q.y,1.-q.y)));
      vec3 actual=texture(image,projected?.5+.5*clip.xy/clip.w:q).rgb;
      vec3 waiting=vec3(.091,.103,.087)*(.36+.41*grain+.231*line);
      color=vec4(mix(waiting,actual,ready)*(.54+.46*edge),1.);
    }`,
  })
  pane = new T.Mesh(new T.PlaneGeometry(width, height), this.shader)
  disposed = false
  dest?: Plate
  link?: Passage
  private scene = new T.Scene()
  private haze = new T.Color()
  private quiet = new T.Vector4()
  private light = target(1, 1, true)
  private inverse = new T.Matrix4()
  private pixel = new T.Vector2()
  private frustum = new T.Frustum()
  private screen = new T.Matrix4()
  private bounds = new T.Box3()
  private axis = new T.Vector4()
  private corner = new T.Vector4()
  layers = new Map<Plate, Decorations>()
  frames = 0
  private inset = portalInset
  private w = width
  private h = height
  constructor(
    public engine: Engine,
    public door: Passage,
  ) {
    if (!engine.hdr) {
      this.light.texture.type = this.target.texture.type = T.UnsignedByteType
      this.light.texture.colorSpace = this.target.texture.colorSpace = T.SRGBColorSpace
    }
    this.camera.layers.enable(1)
    this.camera.layers.enable(2)
    if (door.id === CAR) {
      this.inset = 0.028
      this.w = gap
      this.h = 2.276
      this.pane.scale.set(this.w / width, this.h / height, 1)
    }
    const [dx, dz] = turn(0, this.inset, door.a)
    this.pane.position.set(door.x + dx, door.y + this.h * 0.5 + 0.021, door.z + dz)
    this.pane.rotation.y = door.a
    this.pane.layers.set(1)
    this.pane.renderOrder = 4
    engine.scene.add(this.pane)
    this.bounds.setFromObject(this.pane)
  }
  join(
    plate: Plate,
    have: ReadonlySet<string>,
    masters: ReadonlySet<string> = new Set(),
    live?: Decorations,
  ) {
    this.dest ??= plate
    this.scene.add(plate.scene)
    this.layers.set(plate, live ?? new Decorations(plate, have, masters))
  }
  // A passenger may see an outside door through the open elevator. The
  // outdoor view stays owned by Crossings and travels with the landing.
  private nested?: Doorway
  showThrough(child: Doorway) {
    this.nested = child
    this.scene.add(child.pane)
  }
  render(fx: RenderFX, source = this.engine.camera) {
    const { engine: e, camera: c, door, dest: p, link: to } = this
    const u = this.shader.uniforms
    u.time.value = fx.time
    if (!p || !to || this.disposed) return
    const { inset, w: width, h: height } = this
    const eye = source.position
    const [x, z] = relative(door, eye.x, eye.z),
      y = eye.y - door.y
    if (z <= inset || z > 24 || Math.abs(x) > 12.4) return
    source.updateMatrixWorld()
    this.screen.multiplyMatrices(source.projectionMatrix, source.matrixWorldInverse)
    this.frustum.setFromProjectionMatrix(this.screen)
    if (!this.frustum.intersectsBox(this.bounds)) return
    const divisor = e.level === 0 ? 5 : e.level < 2 ? 3 : e.level < 4 ? 2 : 1
    if (this.frames && z > 3.1 && e.frame % divisor) return
    const mapped = throughDoor(door, to, eye.x, eye.z)
    c.position.set(mapped.x, y + to.y, mapped.z)
    const close = source === e.camera && z < 1.84 && Math.abs(x) < 2.8
    u.projected.value = Number(close)
    if (close) {
      const ratio = Math.min(1, Math.sqrt(3_100_000 / (e.width * e.height)))
      this.target.setSize(Math.round(e.width * ratio), Math.round(e.height * ratio))
      c.quaternion.setFromAxisAngle(yAxis, mapped.angle).multiply(e.camera.quaternion)
      c.near = e.camera.near
      c.far = p.room.spec.exterior ? 196 : 106
      c.aspect = e.camera.aspect
      c.fov = e.camera.fov
      c.updateProjectionMatrix()
      c.updateMatrixWorld()
      // Oblique near clipping removes the back of the destination frame
      // without changing the screen-space position of a distant feature.
      const basis = c.matrixWorld.elements
      const u = Math.sin(to.a),
        v = Math.cos(to.a)
      const plane = this.axis.set(
        basis[0] * u + basis[2] * v,
        basis[4] * u + basis[6] * v,
        basis[8] * u + basis[10] * v,
        inset - z - 0.002,
      )
      const q = this.corner
        .set(Math.sign(plane.x), Math.sign(plane.y), 1, 1)
        .applyMatrix4(c.projectionMatrixInverse)
      const span = plane.dot(q)
      if (span > 0.02) {
        plane.multiplyScalar(2 / span)
        const m = c.projectionMatrix.elements
        m[2] = plane.x
        m[6] = plane.y
        m[10] = plane.z + 1
        m[14] = plane.w
      }
    } else {
      const limit = [185, 257, 349, 496, 616, 928][e.level]
      const resolution = z > 8.9 ? Math.floor(limit * 0.51) : limit
      this.target.setSize(Math.ceil((resolution * width) / height), resolution)
      c.rotation.set(0, to.a + Math.PI, 0, 'YXZ')
      const near = z - inset + 0.002,
        scale = near / (z - inset)
      c.near = near
      c.far = 161
      c.projectionMatrix.makePerspective(
        (-0.5 * width - x) * scale,
        (0.5 * width - x) * scale,
        (height + 0.021 - y) * scale,
        (0.021 - y) * scale,
        near,
        c.far,
      )
      c.updateMatrixWorld()
    }
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
    this.nested?.render(fx, c)
    e.origin.draw(c, this.scene, this.layers.keys(), () => this.draw(fx, close, p))
  }
  private draw(fx: RenderFX, close: boolean, p: Plate) {
    const { engine: e, camera: c } = this
    const u = this.shader.uniforms
    const flashlight = fx.torch && close
    if (flashlight) e.torch(fx.bounce, c, this.scene, p, this.layers.keys())
    // Keep adjacent passages visible through the frame. Move their meshes
    // and pickups directly into the playable world on the crossing frame.
    for (const [part, props] of this.layers) {
      part.update(c, e.q, this.target.height)
      if (part === p) part.scene.visible = true
      if (!part.scene.visible) continue
      props.update(fx.time, false, e.level < 2)
      if (part === p || e.level >= 2) e.sunlight(part, this.layers.keys())
      part.sky?.prepare(e.gl, fx.time, e.level)
      part.set({
        uTime: fx.time,
        uLevel: close ? e.level : Math.min(2, e.level),
        uBounce: Number(fx.bounce),
        uViewHaze: p.haze,
        uViewFog: p.room.spec.fog,
        uPass: 0,
        uMirror: null,
        uMirrorPower: 0,
        uFlash: Number(flashlight),
        uTorchMatrix: e.torchVP,
        uTorchDepth: flashlight ? e.torchRT.depthTexture : null,
        uTorchOrigin: e.torchCam.position,
        uBounceGrid: flashlight && e.q.bounce ? e.grid.texture : null,
        uGridOrigin: e.gridOrigin,
        uTorchGI: Number(e.q.bounce > 0),
        uFlicker: fx.flicker,
        uMotionMap: 0,
        uAreaCount: 0,
        uBreaker: this.quiet,
      })
    }
    this.scene.background = this.haze.setRGB(p.haze.x, p.haze.y, p.haze.z)
    e.gl.setRenderTarget(this.target)
    e.gl.render(this.scene, c)
    if ((p.sunTarget || flashlight || close) && e.level > 0) {
      this.light.setSize(this.target.width, this.target.height)
      const pass = e.optics.passage
      pass.set({
        uScene: this.target.texture,
        uDepth: this.target.depthTexture,
        uInvVP: this.inverse.multiplyMatrices(c.matrixWorld, c.projectionMatrixInverse),
        uInvP: c.projectionMatrixInverse,
        uCamera: c.position,
        uSunReach: p.room.spec.exterior ? 45 : 12,
        uHasSun: !!p.sunTarget,
        uSunMap: p.sunTarget?.depthTexture ?? null,
        uSunVP: p.sunMatrix,
        uPane: p.sunPane,
        uSun: p.sun,
        uSunPower: p.day,
        uSunCenter: p.scene.position,
        uFlash: Number(flashlight),
        uTorchMap: flashlight ? e.torchRT.depthTexture : null,
        uTorchVP: e.torchVP,
        uTime: fx.time,
        uPixel: this.pixel.set(1 / this.target.width, 1 / this.target.height),
        uAO: close ? Math.min(6, e.q.ao) : 0,
        uSteps: e.q.volume,
      })
      pass.draw(e.gl, this.light)
      u.image.value = this.light.texture
    } else u.image.value = this.target.texture
    this.frames++
    u.ready.value = 1
  }
  detach() {
    const layers = this.layers
    this.dest = undefined
    this.layers = new Map()
    return layers
  }
  dispose() {
    this.disposed = true
    if (this.nested?.pane.parent === this.scene) this.engine.scene.add(this.nested.pane)
    this.nested = undefined
    for (const [plate, props] of this.detach()) {
      props.dispose()
      this.engine.release(plate)
    }
    this.pane.removeFromParent()
    this.pane.geometry.dispose()
    this.shader.dispose()
    this.target.dispose()
    this.light.dispose()
  }
}
