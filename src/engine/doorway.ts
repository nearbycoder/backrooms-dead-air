import * as T from 'three'
import { type Passage, width, height, relative } from '../world/outside/destinations'
import { target, uniforms } from './optics'
import type { Engine, RenderFX } from './renderer'
import type { Plate } from './plate'
import { Decorations } from './objects'
import { turn } from '../world/math'

// One extra off-axis camera, cropped to the doorway. The near plane sits at
// the far side of the jamb. The rest of the source scene is never rendered
// recursively, and a phone can update the small view at a lower frequency.
export class Doorway {
  target = target(8, 8, true, true)
  camera = new T.PerspectiveCamera()
  shader = new T.ShaderMaterial({
    glslVersion: T.GLSL3,
    uniforms: uniforms({ image: this.target.texture, ready: 0, time: 0 }),
    vertexShader: `out vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
    uniform sampler2D image;uniform float ready;uniform float time;
    in vec2 q;out vec4 color;
    void main(){
      float grain=fract(sin(dot(floor(q*vec2(177,267)),vec2(12.76,81.93))+floor(time*24.))*1381.573);
      float line=sin(q.y*313.+time*18.)*.5+.5;
      float edge=smoothstep(0.,.018,min(min(q.x,1.-q.x),min(q.y,1.-q.y)));
      vec3 actual=texture(image,q).rgb;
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
  private direction = new T.Vector3()
  layers = new Map<Plate, Decorations>()
  frames = 0
  constructor(
    public engine: Engine,
    public door: Passage,
  ) {
    if (!engine.hdr) this.target.texture.type = T.UnsignedByteType
    this.camera.layers.enable(1)
    this.camera.layers.enable(2)
    this.pane.position.set(door.x, door.y + height * 0.5 + 0.021, door.z)
    this.pane.rotation.y = door.a
    this.pane.layers.set(1)
    this.pane.renderOrder = 4
    engine.scene.add(this.pane)
  }
  join(plate: Plate, have: ReadonlySet<string>, masters: ReadonlySet<string> = new Set()) {
    this.dest ??= plate
    this.scene.add(plate.scene)
    this.layers.set(plate, new Decorations(plate, have, masters))
  }
  render(fx: RenderFX) {
    const { engine: e, camera: c, door, dest: p, link: to } = this
    const u = this.shader.uniforms
    u.time.value = fx.time
    if (!p || !to || this.disposed) return
    const eye = e.camera.position
    const [x, z] = relative(door, eye.x, eye.z),
      y = eye.y - door.y
    if (z <= 0.014 || z > 24 || Math.abs(x) > 12.4) return
    const ahead = e.camera.getWorldDirection(this.direction)
    if ((door.x - eye.x) * ahead.x + (door.z - eye.z) * ahead.z < -1.29) return
    const divisor = e.level === 0 ? 5 : e.level < 2 ? 3 : e.level < 4 ? 2 : 1
    if (this.frames && z > 3.1 && e.frame % divisor) return
    const limit = [185, 257, 349, 496, 616, 928][e.level]
    const resolution = z > 8.9 ? Math.floor(limit * 0.51) : limit
    this.target.setSize(Math.ceil((resolution * width) / height), resolution)
    const yaw = to.a + Math.PI
    const [dx, dz] = turn(x, z, yaw)
    c.position.set(to.x + dx, y + to.y, to.z + dz)
    c.rotation.set(0, yaw, 0, 'YXZ')
    const near = z + 0.048,
      scale = near / z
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
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
    c.updateMatrixWorld()
    // Keep adjacent passages visible through the frame. Move their meshes
    // and pickups directly into the playable world on the crossing frame.
    for (const [part, props] of this.layers) {
      part.update(c, e.q, resolution)
      if (part === p) part.scene.visible = true
      if (!part.scene.visible) continue
      props.update(fx.time, false, e.level < 2)
      if (part === p || e.level >= 2) e.sunlight(part)
      part.set({
        uTime: fx.time,
        uLevel: Math.min(2, e.level),
        uBounce: Number(fx.bounce),
        uRange: p.room.spec.exterior ? 143 : 31,
        uViewHaze: p.haze,
        uViewFog: p.room.spec.fog,
        uPass: 0,
      })
    }
    this.scene.background = this.haze.setRGB(p.haze.x, p.haze.y, p.haze.z)
    e.gl.setRenderTarget(this.target)
    e.gl.render(this.scene, c)
    u.ready.value = Math.min(1, ++this.frames * 0.24)
  }
  detach() {
    const layers = this.layers
    this.dest = undefined
    this.layers = new Map()
    return layers
  }
  dispose() {
    this.disposed = true
    for (const [plate, props] of this.detach()) {
      props.dispose()
      this.engine.release(plate)
    }
    this.pane.removeFromParent()
    this.pane.geometry.dispose()
    this.shader.dispose()
    this.target.dispose()
  }
}
