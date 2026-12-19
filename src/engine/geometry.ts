import * as T from 'three'
import { len, unit, add, sub, mul, cross, linear, random, TAU, X, Y, type V } from '../world/math'
import { channels, normal, layout, MAP_W, type Model, type Rect, type Tube, type Room } from '../world/room'
import { paint, material, recolor, STYLE, type Finish } from '../world/surfaces'
import { type PackedMesh, finishes, decodeNormal } from './models'
import type { Signs } from './signs'
const stride = 21
const cache = new Map<number, V>()
function albedo(c: number) {
  let v = cache.get(c)
  if (v === undefined) {
    v = linear(c)
    cache.set(c, v)
  }
  return v
}
// Interleaved, indexed geometry. All structural surfaces, signage, lamps and
// furniture in a plate are drawn in a few calls with one common shader.
export class Batch {
  data: Float32Array
  ids: Uint32Array
  count = 0
  at = 0
  constructor(cap = 4096) {
    this.data = new Float32Array(cap * stride)
    this.ids = new Uint32Array(cap * 3)
  }
  write(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    u: number,
    v: number,
    lx: number,
    ly: number,
    m: Finish,
    extra = 0,
  ) {
    if (this.count * stride >= this.data.length) {
      const b = new Float32Array(this.data.length * 2)
      b.set(this.data)
      this.data = b
    }
    const c = albedo(m.color),
      a = this.data
    let j = this.count++ * stride
    a[j++] = x
    a[j++] = y
    a[j++] = z
    a[j++] = nx
    a[j++] = ny
    a[j++] = nz
    a[j++] = u
    a[j++] = v
    a[j++] = lx
    a[j++] = ly
    a[j++] = c[0]
    a[j++] = c[1]
    a[j++] = c[2]
    a[j++] = m.layer
    a[j++] = m.scale
    a[j++] = m.rough
    a[j++] = m.bump
    a[j++] = m.style
    a[j++] = m.metal
    a[j++] = m.wet
    a[j++] = m.glow + extra
  }
  reserve(n: number) {
    if (this.at + n > this.ids.length) {
      const b = new Uint32Array(Math.max(this.at + n, this.ids.length * 2))
      b.set(this.ids)
      this.ids = b
    }
  }
  quad(i: number, flip = false) {
    this.reserve(6)
    const a = this.ids
    a[this.at++] = i
    a[this.at++] = i + (flip ? 3 : 1)
    a[this.at++] = i + 2
    a[this.at++] = i
    a[this.at++] = i + 2
    a[this.at++] = i + (flip ? 1 : 3)
  }
  rect(f: Rect, signs: Signs, atlasHeight: number, w = 0, h = 0) {
    if (f.back) return
    const i = this.count,
      n = normal(f)
    const start = sub(f.p, mul(add(f.u, f.v), 0.5))
    const [ax, ay, aw, ah] = f.sign ? signs.get(f.sign) : [0, 0, 1, 1]
    for (let j = 0; j < 4; j++) {
      const u = +(j === 1 || j === 2),
        v = +(j > 1)
      const tu = u + (0.5 - u) * (f.taper ?? 0) * v
      const x = start[0] + f.u[0] * tu + f.v[0] * v,
        y = start[1] + f.u[1] * tu + f.v[1] * v + (f.slope || 0) * (u - 0.5) * (1 - v),
        z = start[2] + f.u[2] * tu + f.v[2] * v
      const s = f.atlas ? (f.atlas[0] + w * u) / MAP_W : -1
      const t = f.atlas ? (f.atlas[1] + h * v) / (atlasHeight * 2) : 0
      this.write(x, y, z, ...n, ax + u * aw, ay + v * ah, s, t, f.m)
    }
    this.quad(i)
  }
  model(model: Model, mesh: PackedMesh) {
    const { data, n, v, i, ic } = mesh
    const rot = new T.Matrix4().makeRotationFromEuler(
      new T.Euler(model.pitch, model.yaw, model.roll, 'YXZ'),
    ).elements
    const [w, h, d] = model.scale,
      [x, y, z] = model.p,
      base = this.count
    // Give the convex glass its own normalized screen coordinates. The
    // screen dimensions vary across the 64 housings and both mesh budgets.
    const tube = model.kind === 'crt' || model.kind === 'arcade'
    let minX = 1e5,
      minY = 1e5,
      maxX = -1e5,
      maxY = -1e5
    const station = channels[model.station ?? (model.kind === 'arcade' ? 'cabinet' : 'snow')]
    if (tube)
      for (let i = 0; i < n; i++) {
        const start = v + i * 9
        if (data.getUint8(start + 8) !== 31) continue
        const ax = (data.getInt16(start, true) * w) / 2048,
          ay = (data.getInt16(start + 2, true) * h) / 2048
        minX = Math.min(minX, ax)
        minY = Math.min(minY, ay)
        maxX = Math.max(maxX, ax)
        maxY = Math.max(maxY, ay)
      }
    const colors = model.tint
      ? finishes.map((m, j) =>
          j === 36 || j === 9 || j === 14 || j === 3 || j === 49 || j >= 68 ? recolor(m, model.tint!) : m,
        )
      : finishes
    for (let k = 0; k < n; k++) {
      const off = v + k * 9
      const px = (data.getInt16(off, true) * w) / 2048,
        py = (data.getInt16(off + 2, true) * h) / 2048,
        pz = (data.getInt16(off + 4, true) * d) / 2048
      const [ax, ay, az] = decodeNormal(data, off + 6),
        slot = data.getUint8(off + 8),
        m = colors[slot]
      // The inverse transpose preserves the facet slope of non-uniformly scaled models.
      const nx = ax / w,
        ny = ay / h,
        nz = az / d
      const length = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz)
      const screen = tube && slot === 31
      const conifer = slot >= 60 && slot < 72
      const stamped = slot === 84
      const pane = slot >= 72
      const u = screen
        ? (px - minX) / (maxX - minX)
        : conifer
          ? slot & 1
          : stamped
            ? 0.5 + (Math.sign(pz) * px) / (w * 0.404)
            : pane && Math.abs(ax) > 0.71
              ? pz / d
              : px / w
      const t = screen
        ? (py - minY) / (maxY - minY)
        : conifer
          ? (slot >> 1) & 1
          : stamped
            ? 0.5 + (py / h - 0.421) / 0.148
            : py / h
      this.write(
        x + px * rot[0] + py * rot[4] + pz * rot[8],
        y + px * rot[1] + py * rot[5] + pz * rot[9],
        z + px * rot[2] + py * rot[6] + pz * rot[10],
        (nx * rot[0] + ny * rot[4] + nz * rot[8]) * length,
        (nx * rot[1] + ny * rot[5] + nz * rot[9]) * length,
        (nx * rot[2] + ny * rot[6] + nz * rot[10]) * length,
        u,
        t,
        -1,
        screen ? station : pane ? model.variant : 0,
        m,
      )
    }
    this.reserve(ic)
    for (let k = 0; k < ic; k++) this.ids[this.at++] = base + data.getUint16(i + 2 * k, true)
  }
  tube(t: Tube) {
    const axis = unit(sub(t.to, t.from)),
      u = unit(cross(axis, Math.abs(axis[1]) > 0.9 ? X : Y)),
      v = cross(axis, u)
    // A frustum's surface normal tilts toward the end with the smaller radius.
    const slope = mul(axis, (t.r - t.r2) / Math.max(0.000001, len(sub(t.to, t.from))))
    for (let j = 0; j <= t.n; j++) {
      const a = (j / t.n) * TAU
      const n = add(mul(u, Math.cos(a)), mul(v, Math.sin(a)))
      const face = t.r === t.r2 ? n : unit(add(n, slope))
      this.write(...add(t.from, mul(n, t.r)), ...face, j / t.n, 0, -1, 0, t.m)
      this.write(...add(t.to, mul(n, t.r2)), ...face, j / t.n, 1, -1, 0, t.m)
      if (j) {
        const b = this.count - 4
        this.reserve(6)
        this.ids.set([b, b + 2, b + 3, b, b + 3, b + 1], this.at)
        this.at += 6
      }
    }
    if (t.closed)
      for (const sign of [-1, 1]) {
        const p = sign < 0 ? t.from : t.to,
          r = sign < 0 ? t.r : t.r2,
          face = mul(axis, sign)
        const origin = this.count
        this.write(...p, ...face, 0.5, 0.5, -1, 0, t.m)
        this.reserve(t.n * 3)
        for (let j = 0; j <= t.n; j++) {
          const a = (TAU * j * sign) / t.n,
            x = Math.cos(a),
            y = Math.sin(a)
          this.write(
            ...add(p, add(mul(u, r * x), mul(v, r * y))),
            ...face,
            0.5 + 0.5 * x,
            0.5 + 0.5 * y,
            -1,
            0,
            t.m,
          )
          if (j > 0) {
            this.ids.set([origin, origin + j, origin + j + 1], this.at)
            this.at += 3
          }
        }
      }
  }
  finish() {
    const g = new T.BufferGeometry()
    const buf = new T.InterleavedBuffer(this.data.slice(0, this.count * stride), stride)
    for (const [name, n, i] of [
      ['position', 3, 0],
      ['normal', 3, 3],
      ['uv', 2, 6],
      ['lux', 2, 8],
      ['tint', 3, 10],
      ['surface', 4, 13],
      ['response', 4, 17],
    ] as const)
      g.setAttribute(name, new T.InterleavedBufferAttribute(buf, n, i))
    g.setIndex(
      this.count > 65535
        ? new T.Uint32BufferAttribute(this.ids.subarray(0, this.at), 1)
        : new T.Uint16BufferAttribute(this.ids.subarray(0, this.at), 1),
    )
    g.computeBoundingSphere()
    return g
  }
}
export function structure(r: Room, signs: Signs) {
  const { height, rects } = layout(r)
  const charts = new Map(rects.map((k) => [k.f, k]))
  const batch = new Batch(r.rects.length * 4 + 1000)
  const trim = new Batch(),
    panes = new Batch(32)
  for (const f of r.rects) {
    const chart = charts.get(f)
    const layer =
      f.m.style === STYLE.glassPool
        ? panes
        : f.map || f.trace || f.m.glow > 0 || f.m.style === STYLE.water || len(f.u) > 0.75
          ? batch
          : trim
    layer.rect(f, signs, height, chart?.w, chart?.h)
  }
  for (const t of r.tubes) (t.r < 0.04 ? trim : batch).tube(t)
  return { shell: batch.finish(), trim: trim.finish(), panes: panes.finish() }
}
// The room stays in one batch for shadows, probes, small targets and
// mirrors. At high resolutions we can reuse its vertices and group the
// pool's tile and water indices by material. No second vertex upload.
export function poolGroups(shell: T.BufferGeometry) {
  const groups: number[][] = [[], [], []]
  const index = shell.getIndex()!
  const response = shell.getAttribute('response')
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i)
    const style = response.getX(a)
    const which = style === STYLE.tile ? 1 : style === STYLE.water ? 2 : 0
    groups[which].push(a, index.getX(i + 1), index.getX(i + 2))
  }
  const surface = new T.BufferGeometry()
  for (const [name, a] of Object.entries(shell.attributes)) surface.setAttribute(name, a)
  const indices = new (index.array instanceof Uint32Array ? Uint32Array : Uint16Array)(index.count)
  let start = 0
  for (const [material, faces] of groups.entries()) {
    if (!faces.length) continue
    indices.set(faces, start)
    surface.addGroup(start, faces.length, material)
    start += faces.length
  }
  surface.setIndex(new T.BufferAttribute(indices, 1))
  surface.boundingSphere = shell.boundingSphere
  return surface
}
export function debris(r: Room, signs: Signs) {
  const batch = new Batch()
  const rng = random(r.seed ^ 87)
  const mats = [
    paint(0xa89366),
    paint(0xcac7ae),
    paint(0x786e56),
    paint(0xd9d0ad),
    paint(0x714935),
    paint(0xe1dabe),
  ]
  const broken = r.id === 'dry-hall' || r.id === 'basin'
  const tile = [0x758379, 0xabb1a7, 0xb3b09b, 0x92aba4, 0x3c767e].map((c) =>
    material(c, 'grit', 0.287, 0.55, 0.34),
  )
  for (const site of r.debris) {
    for (let i = 0; i < site.n; i++) {
      const d = site.r * Math.sqrt(rng()),
        a = TAU * rng(),
        x = site.x + d * Math.cos(a),
        z = site.z + d * Math.sin(a)
      const th = TAU * rng()
      const paper = site.kind === 1 && rng() < 0.089
      const w = paper ? rng.range(0.13, 0.24) : rng.range(0.003, 0.067),
        h = paper ? w * 1.31 : w * rng.range(0.28, 1.69)
      const tilt = paper ? rng.range(-0.014, 0.014) : rng.range(0, w * 0.58)
      const radius = 0.5 * Math.hypot(w, h)
      if (
        r.pits.some((pit) => {
          const dx = Math.abs(x - pit.x) - pit.w * 0.5,
            dz = Math.abs(z - pit.z) - pit.d * 0.5
          // Debris scattered on a deck must never float out above its basin.
          return site.y < pit.y + 0.076 ? Math.max(dx, dz) > -radius : Math.max(dx, dz) < radius
        })
      )
        continue
      const lift = broken ? (site.y < 0 ? -1.618 : 0.002) : site.y
      const center: V = [x, lift + Math.abs(tilt) * 0.51 + rng() * (broken ? 0.002 : 0.007), z]
      const U: V = [w * Math.cos(th), tilt, w * Math.sin(th)]
      const V: V = [h * Math.sin(th), 0, -h * Math.cos(th)]
      const m = paper ? mats[5] : rng.pick(broken ? tile : mats)
      const taper = paper ? 0 : rng.range(0.04, 0.975)
      if (!paper) {
        const offset = rng.range(-0.249, 0.249)
        V[0] += U[0] * offset
        V[2] += U[2] * offset
      }
      batch.rect({ p: center, u: U, v: V, m, map: false, trace: false, density: 1, taper }, signs, 1)
    }
  }
  return batch.finish()
}
export function shadowBatch(r: Room) {
  const pos: number[] = [],
    uv: number[] = [],
    ids: number[] = []
  for (const { x, z, y, rx, rz, opacity, a } of r.shadows) {
    const s = Math.sin(a),
      c = Math.cos(a),
      k = pos.length / 3
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      pos.push(x + u * rx * c + v * rz * s, y, z - u * rx * s + v * rz * c)
      uv.push(u, v, opacity)
    }
    ids.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uvAlpha', new T.Float32BufferAttribute(uv, 3))
  g.setIndex(ids)
  return g
}
