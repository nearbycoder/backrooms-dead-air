import * as T from 'three'
import { target, uniforms } from './optics'
import { lighting, type Plate } from './plate'
import fragment from './shaders/air-cache.frag?raw'

// The lattice occupies 48 x 480 RGBA8 texels for a whole neighborhood.
// In each of ten horizontal slices, each placement contributes 16 x 16
// texels. All ten quads for one room fit into a single draw.
export class Air {
  atlas = target(48, 480, false)
  center = new T.Vector2()
  private scene = new T.Scene()
  private camera = new T.Camera()
  private grid = new T.BufferGeometry()
  private readonly offset = new T.Vector2()
  private mat = new T.ShaderMaterial({
    glslVersion: T.GLSL3,
    uniforms: uniforms({
      uBake: null,
      uSwing: null,
      uDoorFrame: -1,
      local: null,
      offset: this.offset,
      height: 0,
      density: 0,
      bounce: 1,
    }),
    vertexShader: `
      uniform vec2 offset;
      void main(){gl_Position=vec4((position.xy+offset)*2.-1.,0.,1.);}
    `,
    fragmentShader: fragment.replace('#include <hinge>', lighting),
    depthTest: false,
    depthWrite: false,
  })
  private signature = ''
  draws = 0
  enabled = true
  constructor() {
    const coords: number[] = []
    for (let z = 0; z < 10; z++) {
      for (const [x, y] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [0, 1],
        [1, 0],
        [1, 1],
      ])
        coords.push(x / 3, z / 10 + y / 30, 0)
    }
    this.grid.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
    const mesh = new T.Mesh(this.grid, this.mat)
    mesh.frustumCulled = false
    this.scene.add(mesh)
  }
  update(gl: T.WebGLRenderer, active: Plate, plates: Iterable<Plate>, bounce: boolean) {
    if (!this.enabled || active.room.spec.exterior) return null
    const { x, z } = active.place
    const spots: Plate[] = []
    let key = x + ',' + z + ',' + Number(bounce)
    for (const p of plates) {
      if (p.room.spec.exterior || Math.abs(p.place.x - x) > 1 || Math.abs(p.place.z - z) > 1) continue
      if (p.data.map.image.width < 1280) continue
      spots.push(p)
      key += '/' + p.scene.id + ':' + p.data.map.id + ':' + p.shader.uniforms.uDoorFrame.value
    }
    if (!spots.length) return null
    if (key === this.signature) return this.atlas.texture
    this.center.set(active.scene.position.x, active.scene.position.z)
    const clear = gl.getClearColor(new T.Color()),
      alpha = gl.getClearAlpha()
    const previous = gl.getRenderTarget(),
      auto = gl.autoClear
    gl.setRenderTarget(this.atlas)
    gl.setClearColor(0, 0)
    gl.clear()
    gl.autoClear = false
    try {
      for (const p of spots) {
        const u = this.mat.uniforms,
          world = p.shader.uniforms
        this.offset.set((p.place.x - x + 1) / 3, (p.place.z - z + 1) / 30)
        u.uBake.value = p.data.map
        u.uSwing.value = world.uSwing.value
        u.uDoorFrame.value = world.uDoorFrame.value
        u.bounce.value = Number(bounce)
        u.local.value = p.inv
        u.height.value = p.room.h
        u.density.value = Math.min(1, p.room.spec.fog * 12)
        gl.render(this.scene, this.camera)
        this.draws++
      }
      this.signature = key
    } finally {
      gl.autoClear = auto
      gl.setClearColor(clear, alpha)
      gl.setRenderTarget(previous)
    }
    return this.atlas.texture
  }
  dispose() {
    this.atlas.dispose()
    this.mat.dispose()
    this.grid.dispose()
  }
}
