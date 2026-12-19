import {
  add,
  cross,
  turn,
  len,
  mul,
  random,
  rot,
  sub,
  textSeed,
  unit,
  Q,
  type V,
  type P,
  type Rng,
} from './math'
import { dark, light, material, steel, STYLE, trim, type Finish } from './surfaces'
import { SIZE, HALF } from './grid'
export { SIZE, HALF } from './grid'
export type Zone = 'store' | 'yellow' | 'garage' | 'pipes' | 'office' | 'hotel' | 'pool' | 'arcade' | 'night'
export type Profile = {
  zone: Zone
  name: string
  h: number
  floor: Finish
  wall: Finish
  top: Finish
  base?: Finish | null
  tint: number
  fog: number
  sun?: V
  daylight?: V
  sky?: V
  water?: number
  exterior?: string
  depth?: number
  dry?: boolean
  glass?: [number, number, number, number]
  reverb?: number
}
export interface Rect {
  p: V
  u: V
  v: V
  m: Finish
  map: boolean
  trace: boolean
  density: number
  atlas?: P
  sign?: string
  back?: boolean
  slope?: number
  taper?: number
  sky?: boolean
}
export interface Obstacle {
  x: number
  z: number
  sx: number
  sz: number
  bottom: number
  top: number
  a: number
  c: number
  s: number
  step: boolean
}
export function worldObstacles(room: Room, links: Room | undefined, x: number, z: number, a: number) {
  return room.solids.concat(links?.solids ?? []).map((b) => {
    const [px, pz] = turn(b.x, b.z, a),
      angle = b.a + a
    return { ...b, x: px + x * SIZE, z: pz + z * SIZE, a: angle, c: Math.cos(angle), s: Math.sin(angle) }
  })
}
export const channels = { snow: 0, stockroom: 1, store: 2, bars: 3, standby: 4, cabinet: 5, tape: 6 }
export interface Model {
  station?: keyof typeof channels
  kind: string
  variant: number
  p: V
  yaw: number
  pitch: number
  roll: number
  scale: V
  tint?: number
}
export interface Spot {
  x: number
  z: number
  y: number
  a: number
}
export interface Tube {
  closed?: boolean
  from: V
  to: V
  r: number
  r2: number
  m: Finish
  n: number
}
export interface Light {
  p: V
  u: V
  v: V
  color: number
  power: number
}
export interface Assembly {
  x: number
  z: number
  a: number
  kind: string
  width: number
  height: number
  depth: number
  variant: number
}
export const place = (x: number, z: number, y = 0, a = 0): Spot => ({ x, z, y, a })
export class Room {
  rects: Rect[] = []
  stairs: { x: number; z: number; y: number; a: number; length: number; rise: number }[] = []
  ports: { x: number; z: number; h: number; w: number; a: number }[] = []
  solids: Obstacle[] = []
  models: Model[] = []
  tubes: Tube[] = []
  lamps: Light[] = []
  shadows: { x: number; z: number; y: number; rx: number; rz: number; opacity: number; a: number }[] = []
  debris: { x: number; z: number; r: number; n: number; kind: number; y: number }[] = []
  installation?: import('./channel/stage').Installation
  landmark?: number
  postcard?: Spot
  context: { id: string; x: number; z: number }[] = []
  worn = false
  reels: Spot[] = []
  tapes: Spot[] = []
  tapeLight?: Light
  phones: Spot[] = []
  lifts: Spot[] = []
  radios: Spot[] = []
  surprises: Spot[] = []
  points: Spot[] = []
  leaks: Spot[] = []
  markers: Spot[] = []
  perches: Spot[] = []
  floats: Spot[] = []
  waterSurfaces: { x: number; z: number; w: number; d: number; y: number }[] = []
  pits: { x: number; z: number; w: number; d: number; y: number }[] = []
  seed: number
  r: Rng
  constructor(
    public id: string,
    public spec: Profile,
  ) {
    this.seed = textSeed(id)
    this.r = random(this.seed)
  }
  get h() {
    return this.spec.h
  }
  rect(p: V, u: V, v: V, m: Finish, map = true, trace = map, density = 1): Rect {
    const f = { p, u, v, m, map, trace, density }
    this.rects.push(f)
    return f
  }
  ground(
    x: number,
    z: number,
    w: number,
    d: number,
    m = this.spec.floor,
    y = 0,
    flip = false,
    map = true,
    trace = map,
  ) {
    if (m.style === STYLE.water) this.waterSurfaces.push({ x, z, w, d, y })
    return this.rect([x, y, z], [w, 0, 0], [0, 0, flip ? d : -d], m, map, trace)
  }
  plane(x: number, y: number, z: number, w: number, h: number, m: Finish, a = 0, map = true, trace = map) {
    return this.rect([x, y, z], rot([w, 0, 0], a), [0, h, 0], m, map, trace)
  }
  sign(
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    a = 0,
    glow = 0,
    color = 0xffffff,
  ) {
    const f = this.plane(
      x,
      y,
      z,
      w,
      h,
      material(color, 'tile', 1, 0.56, 0.01, STYLE.sign, 0, 0, glow),
      a,
      false,
      false,
    )
    f.sign = text
    return f
  }
  tag(text: string, x: number, y: number, z: number, w: number, h: number, a = 0, color = 0x392325) {
    const f = this.plane(
      x,
      y,
      z,
      w,
      h,
      material(color, 'peel', 0.941, 0.927, 0.518, STYLE.tag),
      a,
      false,
      false,
    )
    f.sign = 'ink:' + text
  }
  rust(x: number, y: number, z: number, w: number, h: number, a = 0) {
    this.plane(x, y, z, w, h, material(0x784523, 'iron', 0.67, 0.857, 0.48, STYLE.rust), a, false, false)
  }
  block(x: number, z: number, w: number, d: number, bottom = 0, top = this.h, a = 0, step = false) {
    const solid = { x, z, sx: w / 2, sz: d / 2, bottom, top, a, c: Math.cos(a), s: Math.sin(a), step }
    this.solids.push(solid)
    return solid
  }
  // Face order is front, back, right, left, top, bottom. Boxes used for trim
  // and props can share the local irradiance grid instead of taking atlas space.
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: Finish,
    a = 0,
    map = false,
    trace = map,
    mask = 63,
  ) {
    const p: V = [x, y, z],
      u = rot([w, 0, 0], a),
      v: V = [0, h, 0],
      k = rot([0, 0, d], a)
    if (mask & 1) this.rect(add(p, mul(k, 0.5)), u, v, m, map, trace)
    if (mask & 2) this.rect(sub(p, mul(k, 0.5)), mul(u, -1), v, m, map, trace)
    if (mask & 4) this.rect(add(p, mul(u, 0.5)), mul(k, -1), v, m, map, trace)
    if (mask & 8) this.rect(sub(p, mul(u, 0.5)), k, v, m, map, trace)
    if (mask & 16) this.rect(add(p, mul(v, 0.5)), u, mul(k, -1), m, map, trace)
    if (mask & 32) this.rect(sub(p, mul(v, 0.5)), u, k, m, map, trace)
  }
  mass(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: Finish,
    a = 0,
    mask = 63,
    step = false,
  ) {
    this.box(x, y, z, w, h, d, m, a, true, true, mask)
    this.block(x, z, w, d, y - h / 2, y + h / 2, a, step)
  }
  wall(
    x: number,
    z: number,
    w: number,
    d: number,
    m = this.spec.wall,
    a = 0,
    h = this.h,
    bottom = 0,
    base = this.spec.base,
  ) {
    const mask = 15 | (h + bottom < this.h - 0.01 ? 16 : 0) | (bottom > 0.01 ? 32 : 0)
    this.mass(x, bottom + h / 2, z, w, h, d, m, a, mask)
    if (base !== null && bottom < 0.01) {
      this.box(x, 0.055, z, w + 0.024, 0.11, d + 0.024, base || trim, a, false, false, 31)
      this.box(x, 0.113, z, w + 0.029, 0.009, d + 0.029, base || trim, a, false, false, 31)
    }
  }
  line(
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    thickness = 0.24,
    m = this.spec.wall,
    h = this.h,
    bottom = 0,
  ) {
    this.wall(
      (x1 + x2) / 2,
      (z1 + z2) / 2,
      Math.hypot(x2 - x1, z2 - z1),
      thickness,
      m,
      Math.atan2(z1 - z2, x2 - x1),
      h,
      bottom,
    )
  }
  tube(from: V, to: V, r: number, m: Finish, n = 10, r2 = r) {
    this.tubes.push({ from, to, r, r2, m, n })
  }
  wire(from: V, to: V, slack: number, r = 0.011, m = dark, n = 12) {
    let prev = from
    for (let i = 1; i <= n; i++) {
      const t = i / n
      const p = add(from, mul(sub(to, from), t))
      p[1] -= 4 * t * (1 - t) * slack
      this.tube(prev, p, r, m, 5)
      prev = p
    }
  }
  lamp(x: number, z: number, power = 22, color = 0xfff2c6, y = this.h - 0.038, a = 0, w = 1.16, d = 0.56) {
    this.box(x, y + 0.016, z, w + 0.052, 0.035, d + 0.052, steel(0x88867d, 0.61), a, false, false)
    const p: V = [x, y - 0.004, z],
      u = rot([w, 0, 0], a),
      v = rot([0, 0, d], a)
    this.rect(p, u, v, light(color, power, STYLE.diffuser), false, false)
    if (power > 0.1) this.lamps.push({ p, u, v, color, power })
  }
  area(p: V, u: V, v: V, color: number, power: number, visible = true) {
    if (visible) this.rect(p, u, v, light(color, power, STYLE.plain), false, false)
    this.lamps.push({ p, u, v, color, power })
  }
  model(
    kind: string,
    x: number,
    y: number,
    z: number,
    a = 0,
    variant = this.r.int(64),
    scale: V = [1, 1, 1],
    pitch = 0,
    roll = 0,
    tint?: number,
  ) {
    const prop: Model = { kind, variant, p: [x, y, z], yaw: a, pitch, roll, scale, tint }
    this.models.push(prop)
    return prop
  }
  shade(x: number, z: number, rx: number, rz: number, opacity = 0.61, y = 0.007, a = 0) {
    this.shadows.push({ x, z, y, rx, rz, opacity, a })
  }
  scatter(x: number, z: number, r = 1.3, n = 155, kind = 0, y = 0.006) {
    this.debris.push({ x, z, r, n, kind, y })
  }
  slab() {
    this.ground(0, 0, SIZE, SIZE)
    this.ground(0, 0, SIZE, SIZE, this.spec.top, this.h, true)
  }
  // Openings never depend on generation order. Plates can turn in quarter
  // turns or change ceiling height and still seal across every boundary.
  rim(ports = 3, height = Math.min(2.65, this.h), lintel = this.spec.wall, lowSide = -1, edges = 15) {
    for (let side = 0; side < 4; side++) {
      if (!(edges & (1 << side))) continue
      const a = side * Q
      const segments =
        ports === 3
          ? [
              [-12, -8.7],
              [-5.7, -2.25],
              [2.25, 5.7],
              [8.7, 12],
            ]
          : [
              [-12, -2.25],
              [2.25, 12],
            ]
      for (const [i, j] of segments) {
        const [x, , z] = rot([(i + j) / 2, 0, -11.874], a)
        this.wall(x, z, j - i, 0.248, this.spec.wall, a, side === lowSide ? height : this.h)
      }
      for (const shift of ports === 3 ? [-7.2, 0, 7.2] : [0]) {
        const [x, , z] = rot([shift, 0, -11.874], a)
        this.ports.push({ x, z, h: height, w: shift ? 3 : 4.5, a })
      }
      if (side !== lowSide && this.h - height > 0.025) {
        for (const t of ports === 3 ? [-7.2, 0, 7.2] : [0]) {
          const [x, , z] = rot([t, 0, -11.874], a)
          this.wall(x, z, t === 0 ? 4.5 : 3, 0.248, lintel, a, this.h - height, height)
        }
      }
    }
  }
}
// Split a face around an opening in a floor or roof.
export function aperture(
  r: Room,
  x: number,
  z: number,
  w: number,
  d: number,
  y: number,
  m: Finish,
  roof = true,
  bounds = HALF,
) {
  const x0 = x - w / 2,
    x1 = x + w / 2,
    z0 = z - d / 2,
    z1 = z + d / 2
  if (z0 > -bounds) r.ground(0, (z0 - bounds) / 2, 2 * bounds, z0 + bounds, m, y, roof)
  if (z1 < bounds) r.ground(0, (z1 + bounds) / 2, 2 * bounds, bounds - z1, m, y, roof)
  if (x0 > -bounds) r.ground((x0 - bounds) / 2, z, x0 + bounds, d, m, y, roof)
  if (x1 < bounds) r.ground((x1 + bounds) / 2, z, bounds - x1, d, m, y, roof)
}
// Atlas packing is deterministic and shared by the offline tracer and runtime.
export const MAP_W = 512,
  DENSITY = 6,
  PROBE_X = 16,
  PROBE_Y = 6,
  PROBE_ROWS = (PROBE_X * PROBE_X * PROBE_Y) / MAP_W
export function layout(r: Room) {
  const rects = r.rects
    .filter((f) => f.map)
    .map((f) => ({
      f,
      w: Math.min(MAP_W - 2, Math.max(2, Math.ceil(len(f.u) * DENSITY * f.density))),
      h: Math.max(2, Math.ceil(len(f.v) * DENSITY * f.density)),
      x: 0,
      y: 0,
    }))
    .sort((a, b) => b.h - a.h || b.w - a.w)
  let y = PROBE_ROWS + 1
  const rows: { x: number; y: number; h: number }[] = []
  for (const rect of rects) {
    const { w, h, f } = rect
    let row = rows.find((row) => row.x + w + 2 <= MAP_W && h + 2 <= row.h)
    if (!row) {
      row = { x: 0, y, h: h + 2 }
      rows.push(row)
      y += row.h
    }
    rect.x = row.x + 1
    rect.y = row.y + 1
    f.atlas = [rect.x, rect.y]
    row.x += w + 2
  }
  return { rects, height: y, width: MAP_W }
}
export function normal(f: Rect) {
  return unit(cross(f.u, f.v))
}
