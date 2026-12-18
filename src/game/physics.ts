import { Atlas, type Section, cell } from '../world/atlas'
import type { Obstacle } from '../world/room'
import { clamp, type V } from '../world/math'
export type Body = { x: number; z: number; y: number }
export const RADIUS = 0.244,
  STEP = 0.26
const epsilon = 0.00005
export function inBox(b: Obstacle, x: number, z: number, pad = 0) {
  const dx = x - b.x,
    dz = z - b.z
  return Math.abs(dx * b.c - dz * b.s) < b.sx + pad && Math.abs(dx * b.s + dz * b.c) < b.sz + pad
}
export function intersects(b: Obstacle, x: number, z: number, r: number) {
  const px = x - b.x,
    pz = z - b.z
  const dx = Math.max(Math.abs(px * b.c - pz * b.s) - b.sx, 0)
  const dz = Math.max(Math.abs(px * b.s + pz * b.c) - b.sz, 0)
  return dx * dx + dz * dz < r * r
}
// Project a walking disc onto the nearest point outside a rotated rectangle.
export function resolve(body: Body, b: Obstacle, r: number) {
  const dx = body.x - b.x,
    dz = body.z - b.z
  if (Math.abs(dx) > b.sx + b.sz + r || Math.abs(dz) > b.sx + b.sz + r) return false
  const x = dx * b.c - dz * b.s,
    z = dx * b.s + dz * b.c
  let tx = x - clamp(x, -b.sx, b.sx),
    tz = z - clamp(z, -b.sz, b.sz)
  const dist = tx * tx + tz * tz
  if (dist >= r * r) return false
  if (dist < 1e-12) {
    const px = b.sx + r - Math.abs(x),
      pz = b.sz + r - Math.abs(z)
    tx = px < pz ? Math.sign(x || 1) * (px + epsilon) : 0
    tz = px < pz ? 0 : Math.sign(z || 1) * (pz + epsilon)
  } else {
    const scale = (r + epsilon) / Math.sqrt(dist) - 1
    tx *= scale
    tz *= scale
  }
  body.x += tx * b.c + tz * b.s
  body.z += -tx * b.s + tz * b.c
  return true
}
export function rayBox(b: Obstacle, origin: V, dir: V, far: number, pad = 0) {
  const x = origin[0] - b.x,
    z = origin[2] - b.z
  const ax = x * b.c - z * b.s,
    az = x * b.s + z * b.c
  const vx = dir[0] * b.c - dir[2] * b.s,
    vz = dir[0] * b.s + dir[2] * b.c
  const sx = b.sx + pad,
    sz = b.sz + pad
  let near = 0.001
  if (Math.abs(vx) < 1e-8) {
    if (ax < -sx || ax > sx) return Infinity
  } else {
    const a = (-sx - ax) / vx,
      d = (sx - ax) / vx
    near = Math.max(near, Math.min(a, d))
    far = Math.min(far, Math.max(a, d))
    if (near > far) return Infinity
  }
  if (Math.abs(vz) < 1e-8) {
    if (az < -sz || az > sz) return Infinity
  } else {
    const a = (-sz - az) / vz,
      d = (sz - az) / vz
    near = Math.max(near, Math.min(a, d))
    far = Math.min(far, Math.max(a, d))
    if (near > far) return Infinity
  }
  if (Math.abs(dir[1]) < 1e-8) {
    if (origin[1] < b.bottom || origin[1] > b.top) return Infinity
  } else {
    const a = (b.bottom - origin[1]) / dir[1],
      d = (b.top - origin[1]) / dir[1]
    near = Math.max(near, Math.min(a, d))
    far = Math.min(far, Math.max(a, d))
  }
  return near <= far ? near : Infinity
}
export class Physics {
  inStore = true
  entrance?: { shop: Section; hall: Section }
  outside?: Section
  car?: Section
  constructor(public atlas: Atlas) {}
  section(x: number, z: number) {
    if (this.car) return this.car
    if (this.outside) return this.outside
    if (this.inStore && this.entrance) return z >= 12 ? this.entrance.shop : this.entrance.hall
    return this.inStore ? this.atlas.store : this.atlas.at(cell(x), cell(z))
  }
  around(x: number, z: number, pad: number) {
    if (this.car) return [this.car]
    if (this.outside) return [this.outside]
    if (this.inStore && this.entrance) {
      const { shop, hall } = this.entrance
      return z - pad > 12 ? [shop] : z + pad < 12 ? [hall] : [shop, hall]
    }
    if (this.inStore) return [this.atlas.store]
    const areas: Section[] = []
    for (let i = cell(x - pad); i <= cell(x + pad); i++)
      for (let j = cell(z - pad); j <= cell(z + pad); j++) areas.push(this.atlas.at(i, j))
    return areas
  }
  inWater(body: Body) {
    const s = this.section(body.x, body.z)
    if (!s.room.waterSurfaces.length) return false
    const angle = (s.turn * Math.PI) / 2,
      dx = body.x - s.x * 24,
      dz = body.z - s.z * 24
    const x = dx * Math.cos(angle) - dz * Math.sin(angle),
      z = dx * Math.sin(angle) + dz * Math.cos(angle)
    return s.room.waterSurfaces.some(
      (w) => Math.abs(x - w.x) < w.w * 0.5 && Math.abs(z - w.z) < w.d * 0.5 && body.y < w.y - 0.002,
    )
  }
  floor(x: number, z: number, y: number, r = RADIUS) {
    let h = 0
    const s = this.section(x, z)
    if (s.room.pits.length) {
      const angle = (s.turn * Math.PI) / 2,
        dx = x - s.x * 24,
        dz = z - s.z * 24
      const px = dx * Math.cos(angle) - dz * Math.sin(angle),
        pz = dx * Math.sin(angle) + dz * Math.cos(angle)
      for (const pit of s.room.pits)
        if (Math.abs(px - pit.x) < pit.w / 2 && Math.abs(pz - pit.z) < pit.d / 2) h = pit.y
    }
    for (const sec of this.around(x, z, r + 0.12))
      for (const b of sec.solids)
        if (b.step && b.top <= y + STEP && b.top > h && intersects(b, x, z, r * 0.68)) h = b.top
    return h
  }
  free(x: number, z: number, y = 0, r = RADIUS, height = 1.7) {
    for (const sec of this.around(x, z, r + 0.12))
      for (const b of sec.solids)
        if (b.bottom < y + height && b.top > y + (b.step ? STEP : 0.012) && intersects(b, x, z, r))
          return false
    return true
  }
  move(body: Body, dx: number, dz: number, height = 1.74, r = RADIUS) {
    const x = body.x,
      z = body.z
    const count = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.115))
    for (let j = 0; j < count; j++) {
      body.x += dx / count
      body.z += dz / count
      if (this.outside) {
        body.x = clamp(body.x, -34.8, 34.8)
        body.z = clamp(body.z, -34.8, 34.8)
      }
      const areas = this.around(body.x, body.z, r + 0.09)
      let floor = this.floor(body.x, body.z, body.y, r)
      for (let i = 0; i < 3; i++) {
        let hit = false
        for (const sec of areas)
          for (const b of sec.solids) {
            if (b.top <= floor + 0.009 || b.bottom >= floor + height || (b.step && b.top <= body.y + STEP))
              continue
            if (resolve(body, b, r)) hit = true
          }
        if (!hit) break
      }
      floor = this.floor(body.x, body.z, body.y, r)
      body.y = floor
    }
    return Math.hypot(body.x - x, body.z - z)
  }
  ray(from: V, to: V, pad = 0) {
    const dx = to[0] - from[0],
      dy = to[1] - from[1],
      dz = to[2] - from[2]
    const len = Math.hypot(dx, dy, dz)
    if (len < 0.002) return Infinity
    const dir: V = [dx / len, dy / len, dz / len]
    let distance = Infinity
    const areas = this.around(
      (from[0] + to[0]) * 0.5,
      (from[2] + to[2]) * 0.5,
      Math.max(Math.abs(dx), Math.abs(dz)) * 0.5 + pad + 0.1,
    )
    for (const sec of areas)
      for (const b of sec.solids) {
        const t = rayBox(b, from, dir, Math.min(len - 0.001, distance), pad)
        if (t < distance) distance = t
      }
    return distance
  }
  clear(a: Body, b: Body, h = 1.2, pad = 0) {
    return !Number.isFinite(this.ray([a.x, a.y + h, a.z], [b.x, b.y + h, b.z], pad))
  }
}
