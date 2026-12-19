import * as T from 'three'
import { layout, MAP_W, type Rect, type Room } from '../world/room'
import { STYLE } from '../world/surfaces'
import { linear } from '../world/math'
import type { Preset } from './quality'
import vertexShader from './shaders/meadow.vert?raw'

// Rasterize the actual walking surfaces and ground-level buildings. The mask
// stays aligned if a path or building moves in the generator. Only the
// blade vertex program samples the texture.
const density = 8
const side = 72
const dim = side * density
function coverage(room: Room, base: Rect) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = dim
  const ctx = canvas.getContext('2d')!
  ctx.translate(dim / 2, dim / 2)
  ctx.scale(density, density)
  ctx.fillStyle = '#fff'
  ctx.fillRect(base.p[0] - base.u[0] / 2, base.p[2] + base.v[2] / 2, base.u[0], -base.v[2])
  ctx.fillStyle = '#000'
  for (const r of room.rects) {
    if (r.p[1] <= 0 || r.p[1] > 0.22 || r.u[1] || r.v[1]) continue
    // Each upward-facing ground rectangle, including rotated markings.
    const [x, , z] = r.p,
      [u, , v] = r.u,
      [s, , t] = r.v
    if (v * s <= u * t) continue
    ctx.save()
    ctx.transform(u, v, s, t, x, z)
    ctx.fillRect(-0.5, -0.5, 1, 1)
    ctx.restore()
  }
  for (const b of room.solids) {
    if (b.bottom > 0.15 || b.top <= 0) continue
    ctx.save()
    ctx.translate(b.x, b.z)
    ctx.rotate(-b.a)
    ctx.fillRect(-b.sx, -b.sz, b.sx * 2, b.sz * 2)
    ctx.restore()
  }
  const img = ctx.getImageData(0, 0, dim, dim).data
  const data = new Uint8Array(dim * dim)
  for (let i = 0; i < data.length; i++) data[i] = Math.min(img[4 * i], img[4 * i + 3])
  const mask = new T.DataTexture(data, dim, dim, T.RedFormat)
  mask.magFilter = mask.minFilter = T.LinearFilter
  mask.wrapS = mask.wrapT = T.ClampToEdgeWrapping
  mask.needsUpdate = true
  return mask
}

// One clump of four tapered ribbons. There are three nested populations.
// A far patch keeps the first population as the others shrink out of view.
const populations = [9, 23, 64]
function group(count: number, mat: T.ShaderMaterial) {
  const geo = new T.InstancedBufferGeometry()
  const patch = new T.InstancedBufferAttribute(new Float32Array(4 * 1536), 4, false, count)
  patch.setUsage(T.DynamicDrawUsage)
  geo.setAttribute('patchCell', patch)
  const points: number[] = [],
    indices: number[] = []
  for (let i = 0; i < 4; i++) {
    const a = i * 5
    points.push(-1, 0, i, 1, 0, i, -0.61, 0.59, i, 0.61, 0.59, i, 0, 1, i)
    indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3, a + 2, a + 3, a + 4)
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setIndex(indices)
  geo.instanceCount = 0
  const mesh = new T.Mesh(geo, mat)
  mesh.frustumCulled = false
  mesh.matrixAutoUpdate = false
  mesh.layers.set(1)
  mesh.visible = false
  return { mesh, patch, count, geo, used: 0 }
}
export class Meadow {
  private readonly mask: T.DataTexture
  readonly mat: T.ShaderMaterial
  private readonly groups: ReturnType<typeof group>[]
  private readonly sphere = new T.Sphere(new T.Vector3(), 0.99)
  private readonly matrix = new T.Matrix4()
  private readonly frustum = new T.Frustum()
  blades = 0
  constructor(
    room: Room,
    base: Rect,
    private scene: T.Object3D,
    shader: T.ShaderMaterial,
  ) {
    const { height, rects } = layout(room)
    const { x, y, w, h } = rects.find((r) => r.f === base)!
    const sx = w / (base.u[0] * MAP_W),
      sz = h / (base.v[2] * height * 2)
    const ox = (x + w / 2) / MAP_W - base.p[0] * sx,
      oz = (y + h / 2) / (height * 2) - base.p[2] * sz
    this.mask = coverage(room, base)
    const turf = base.m.style === STYLE.infield
    this.mat = new T.ShaderMaterial({
      glslVersion: T.GLSL3,
      side: T.DoubleSide,
      defines: { MEADOW: 1 },
      uniforms: {
        ...shader.uniforms,
        uCover: { value: this.mask },
        uSoil: { value: new T.Vector4(sx, sz, ox, oz) },
        uGrass: {
          value: new T.Vector4(
            ...linear(base.m.color),
            turf ? 0.047 : room.id === 'farrow' ? 0.226 : room.id === 'camp' ? 0.144 : 0.116,
          ),
        },
      },
      vertexShader,
      fragmentShader: shader.fragmentShader,
    })
    this.groups = populations.map((n) => group(n, this.mat))
    for (const g of this.groups) scene.add(g.mesh)
  }
  update(camera: T.PerspectiveCamera, local: T.Vector3, q: Preset) {
    this.blades = 0
    for (const g of this.groups) {
      g.mesh.visible = false
      g.used = 0
    }
    if (q.grit < 0.5 || Math.abs(local.y) > 14) return
    const r = 15 * q.grit
    this.matrix
      .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .multiply(this.scene.matrixWorld)
    this.frustum.setFromProjectionMatrix(this.matrix)
    const data = this.mask.image.data as Uint8Array
    const x0 = Math.max(-36, Math.floor(local.x - r)),
      x1 = Math.min(36, Math.ceil(local.x + r))
    const z0 = Math.max(-36, Math.floor(local.z - r)),
      z1 = Math.min(36, Math.ceil(local.z + r))
    for (let z = z0; z < z1; z++)
      for (let x = x0; x < x1; x++) {
        const d = (x + 0.5 - local.x) ** 2 + (z + 0.5 - local.z) ** 2 + local.y ** 2
        if (d > (r + 0.81) ** 2) continue
        this.sphere.center.set(x + 0.5, 0.081, z + 0.5)
        if (!this.frustum.intersectsSphere(this.sphere)) continue
        // Reject wholly paved cells before instancing. The vertex shader
        // clips individual roots on either side of a road or building edge.
        let clear = false
        const first = ((z + 36) * dim + (x + 36)) * density
        for (let j = 0; j < density && !clear; j++) {
          const i = first + j * dim
          for (let k = 0; k < density; k++)
            if (data[i + k]) {
              clear = true
              break
            }
        }
        if (!clear) continue
        for (let i = 0; i < this.groups.length; i++) {
          const g = this.groups[i]
          const radius = r * (i === 0 ? 1 : i === 1 ? 0.588 : 0.314)
          if (d > (radius + 0.81) ** 2) break
          g.patch.setXYZW(g.used++, x, z, radius, g.count)
        }
      }
    for (const g of this.groups)
      if (g.used) {
        g.mesh.visible = true
        g.patch.clearUpdateRanges()
        g.patch.addUpdateRange(0, 4 * g.used)
        g.patch.needsUpdate = true
        g.geo.instanceCount = g.used * g.count
        this.blades += 4 * g.geo.instanceCount
      }
  }
  dispose() {
    this.mat.dispose()
    this.mask.dispose()
    for (const g of this.groups) g.geo.dispose()
  }
}
