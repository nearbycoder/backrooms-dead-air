import { Room, place } from '../room'
import { type Destination, entry } from './destinations'
import { frame } from './frame'
import { profiles } from '../profiles'
import { Q, TAU, add, rot, mul, type V } from '../math'
import { rail, local, beam } from '../architecture'
import {
  type Finish,
  steel,
  steelPipe,
  light,
  paint,
  wood,
  concrete,
  material,
  STYLE,
  plaster,
} from '../surfaces'
import { prop } from '../details'
type Climate = { sun: V; sky: V; day: V; tint: number; fog: number }
const weather: Record<Destination['id'], Climate> = {
  'last-fill': {
    sun: [-0.71, 0.294, -0.57],
    day: [5.61, 3.732, 1.79],
    sky: [0.437, 0.568, 0.819],
    tint: 0xffdab2,
    fog: 0.012,
  },
  'hollow-point': {
    sun: [-0.64, 0.348, -0.58],
    day: [2.331, 2.03, 1.633],
    sky: [0.433, 0.567, 0.746],
    tint: 0xc3c9d2,
    fog: 0.019,
  },
  'last-train': {
    sun: [0.63, 0.376, -0.544],
    day: [4.116, 3.65, 3.296],
    sky: [0.64, 0.771, 0.942],
    tint: 0xdfeeff,
    fog: 0.019,
  },
  farrow: {
    sun: [-0.31, 0.72, 0.415],
    day: [4.516, 4.037, 3.527],
    sky: [0.577, 0.634, 0.848],
    tint: 0xd4e4e3,
    fog: 0.014,
  },
  relay: {
    sun: [-0.56, 0.533, -0.536],
    day: [0.182, 0.189, 0.316],
    sky: [0.064, 0.083, 0.157],
    tint: 0x2e334a,
    fog: 0.015,
  },
  innings: {
    sun: [0.147, 0.136, -0.89],
    day: [3.618, 1.227, 0.431],
    sky: [0.268, 0.312, 0.573],
    tint: 0xef8f72,
    fog: 0.013,
  },
  camp: {
    sun: [-0.427, 0.51, -0.68],
    day: [0.169, 0.265, 0.423],
    sky: [0.044, 0.076, 0.161],
    tint: 0x2e4970,
    fog: 0.023,
  },
  'bell-square': {
    sun: [0.54, 0.747, -0.213],
    day: [5.014, 4.613, 3.978],
    sky: [0.578, 0.762, 1.057],
    tint: 0xffedd7,
    fog: 0.011,
  },
}
export const asphalt = material(0x5e5e5b, 'road', 3.33, 0.78, 0.57)
export const grass = material(0x61723d, 'grit', 2.556, 0.856, 0.81, STYLE.meadow)
export const woodgrain = material(0x9e7443, 'wood', 2.334, 0.59, 0.386, STYLE.plank)
export const brick = material(0xa0654d, 'brick', 2.486, 0.77, 0.514, STYLE.brick)
export const limestone = material(0xceb891, 'wall', 3.622, 0.764, 0.476)
export const white = paint(0xe4ddca),
  scarlet = paint(0xc03622),
  navy = paint(0x18344a),
  ochre = paint(0xeca740),
  charcoal = paint(0x2f3134)
export function terrain(r: Room, x: number, z: number, w: number, d: number, m: Finish, y = 0.008) {
  const q = r.ground(x, z, w, d, m, y, false, true, false)
  q.density = 0.71
}
export function stripe(r: Room, x: number, z: number, w: number, d: number, m: Finish, a = 0, y = 0.023) {
  r.rect([x, y, z], rot([w, 0, 0], a), rot([0, 0, -d], a), m, false, false)
}
export function outside(site: Destination) {
  const c = weather[site.id]
  const r = new Room(site.id, {
    ...profiles.store,
    name: site.title,
    exterior: site.id,
    h: 19.5,
    base: null,
    wall: plaster,
    floor: concrete,
    sun: c.sun,
    sky: c.sky,
    daylight: c.day,
    tint: c.tint,
    fog: c.fog,
    reverb: 0.084,
  })
  return r
}
export function finish(r: Room) {
  const origin = entry(r.id)
  frame(r, origin, true)
  const t = local(origin.x, origin.z, origin.a)
  for (const sign of [-1, 1]) {
    r.box(...t(sign * 1.067, 0.064, 0.04), 0.51, 0.129, 1.422, steelPipe, origin.a)
    r.tube(t(sign * 1.067, 0.101, 0.622), t(sign * 1.067, 1.376, 0.112), 0.041, steelPipe)
  }
  r.shade(0, origin.z, 2.167, 1.13, 0.567, 0.044)
  // Uniformly scale the baking density for the larger footprint. Small
  // signage, furniture, distant scenery and cables share the light probes.
  for (const f of r.rects) if (f.map) f.density *= 0.722
  return r
}
export function card(r: Room, x: number, z: number, a = 0, y = 0) {
  const project = local(x, z, a)
  const t = (u: number, h: number, v: number) => project(u, y + h, v)
  prop(r, 'table', x, z, a, y)
  r.model('vcr', ...t(-0.28, 0.769, -0.082), a - 0.194, 4, [0.76, 0.76, 0.76])
  r.model('mug', ...t(0.41, 0.772, -0.253), a)
  for (let i = 0; i < 3; i++)
    r.box(...t(0.135, 0.763 + i * 0.008, 0.11), 0.269, 0.012, 0.207, white, a + i * 0.231)
  r.box(...t(0.132, 0.793, 0.113), 0.193, 0.011, 0.17, navy, a + 0.476)
  const [px, , pz] = t(0.14, 0, 0.125)
  r.postcard = place(px, pz, y + 1.09, a)
  r.area(t(0, 1.533, 0.046), rot([0.487, 0, 0], a), rot([0, 0, 0.641], a), 0xffd6a8, 2.77, false)
}
export function fence(r: Room, a: V, b: V, finish: Finish = wood, h = 1.233, solid = false) {
  const dx = b[0] - a[0],
    dz = b[2] - a[2],
    len = Math.hypot(dx, dz),
    ang = Math.atan2(-dz, dx)
  const n = Math.max(1, Math.ceil(len / (solid ? 0.21 : 2.87)))
  const t = local((a[0] + b[0]) * 0.5, (a[2] + b[2]) * 0.5, ang)
  for (let k = 0; k <= n; k++) {
    const u = k / n - 0.5,
      y = (a[1] + b[1]) * 0.5 + (b[1] - a[1]) * u
    const height = solid ? h + r.r.range(-0.06, 0.053) : h
    r.box(
      ...t(u * len, y + height * 0.5, 0),
      solid ? 0.198 : 0.11,
      height,
      solid ? 0.061 : 0.127,
      finish,
      ang,
      false,
      !solid || k % 3 === 0,
    )
  }
  for (const j of [0.291, 0.824])
    beam(r, add(a, [0, j * h, 0.003]), add(b, [0, j * h, 0.003]), 0.107, 0.098, finish)
  r.block(
    ...([t(0, 0, 0)[0], t(0, 0, 0)[2]] as [number, number]),
    len,
    0.192,
    Math.min(a[1], b[1]),
    Math.max(a[1], b[1]) + h,
    ang,
  )
}
export function boundary(r: Room, finish: Finish = wood, skip = -1, h = 1.141) {
  for (let i = 0; i < 4; i++) {
    if (i === skip) continue
    const t = local(0, 0, i * Q)
    fence(r, t(-34.664, 0, -34.613), t(34.664, 0, -34.613), finish, h)
  }
}

export function cabin(
  r: Room,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  a: number,
  clad: Finish,
  roof: Finish,
  opening = 2.681,
) {
  const t = local(x, z, a)
  const wall = (u: number, v: number, width: number, thick: number) => {
    const [px, , pz] = t(u, 0, v)
    r.wall(px, pz, width, thick, clad, a, h)
  }
  wall(0, -d / 2, w, 0.239)
  for (const side of [-1, 1]) {
    wall((side * w) / 2, 0, 0.242, d)
    wall(side * (w + opening) * 0.25, d / 2, (w - opening) * 0.5, 0.24)
    const u = side * (opening + 0.13) * 0.5
    r.box(...t(u, 1.26, d / 2), 0.135, 2.52, 0.32, roof, a)
    r.box(...t(side * (w * 0.5 - 0.156), 0.074, 0), 0.126, 0.143, d - 0.14, roof, a)
    r.box(...t(side * w * 0.5, h - 0.126, 0), 0.342, 0.238, d + 0.65, roof, a)
  }
  r.mass(...t(0, h * 0.5 + 1.27, d / 2), opening, h - 2.54, 0.241, clad, a)
  r.box(...t(0, 2.526, d / 2), opening + 0.293, 0.136, 0.339, roof, a)
  r.box(...t(0, h + 0.104, 0), w + 0.747, 0.232, d + 0.783, roof, a, true, true)
  r.box(...t(0, h - 0.031, 0), w - 0.231, 0.05, d - 0.211, plaster, a, true, true)
  const nx = Math.ceil(w / 4.881),
    nz = Math.ceil(d / 4.524)
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const [px, , pz] = t(w * ((i + 0.5) / nx - 0.5), 0, d * ((j + 0.5) / nz - 0.5))
      r.lamp(px, pz, 14, 0xffeccf, h - 0.136, a)
    }
  return t
}
export function gable(
  r: Room,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  rise: number,
  a: number,
  finish: Finish,
) {
  const t = local(x, z, a)
  for (const s of [-1, 1]) {
    const start = t(s * (w * 0.5 + 0.583), h - 0.18, 0),
      end = t(0, h + rise, 0)
    beam(r, start, end, 0.193, d + 1.038, finish)
    r.rect(
      add(mul(add(start, end), 0.5), [0, 0.081, 0]),
      rot([0, 0, d + 1.148], a),
      rot([-s * (w * 0.5 + 0.583), rise + 0.18, 0], a),
      finish,
      true,
      true,
    )
    for (let i = 0; i < 9; i++) {
      const u = ((i + 0.5) / 9) * w - w * 0.5
      const height = (1 - (Math.abs(u) * 2) / w) * rise + 0.157
      r.box(...t(u, h + height * 0.5, (s * d) / 2), w / 9 + 0.023, height, 0.21, finish, a, false, true)
    }
    for (let i = -3; i <= 3; i++) {
      beam(
        r,
        t(s * (w * 0.5 + 0.622), h - 0.019, (d * i) / 6),
        t(0, h + rise + 0.17, (d * i) / 6),
        0.071,
        0.039,
        steelPipe,
      )
    }
  }
}
export function ridge(r: Room, base: number, rise: number, col: number, off = 0) {
  const m = material(col, 'grit', 9.841, 0.717, 0.411)
  const n = 119
  const points: V[] = []
  for (let i = 0; i < n; i++) {
    const u = (i * TAU) / n,
      range = r.r.range(84, 96)
    const top =
      base + rise * (0.34 + 0.163 * Math.sin(u * 5.376 + off) + 0.238 * cosine(i / 16) + 0.316 * r.r())
    points.push([Math.sin(u) * range, top, Math.cos(u) * range])
  }
  for (let i = 0; i < n; i++) {
    const p = points[i],
      q = points[(i + 1) % n],
      dx = q[0] - p[0],
      dz = q[2] - p[2]
    const f = r.rect(
      [(p[0] + q[0]) / 2, (p[1] + q[1] - 16) / 4, (p[2] + q[2]) / 2],
      [dx, q[1] - p[1], dz],
      [0, (p[1] + q[1]) / 2 + 8, 0],
      m,
      false,
      false,
    )
    f.slope = -(q[1] - p[1])
  }
}
const cosine = Math.cos
// Handrails, open stringers and independent steps leave real headroom below
// a flight, so that a stair can double back over its approach.
export function flight(
  r: Room,
  x: number,
  z: number,
  y: number,
  a: number,
  w: number,
  n: number,
  height: number,
  run: number,
  m: Finish = woodgrain,
) {
  const t = local(x, z, a),
    dy = height / n,
    d = run / n
  r.stairs.push({ x, z, y, a, rise: height, length: run })
  for (let i = 0; i < n; i++) {
    const [cx, cy, cz] = t(0, y + (i + 1) * dy, -d * (i + 0.5))
    r.box(cx, cy - 0.064, cz, w, 0.128, d - 0.01, m, a, true, true)
    r.box(...t(0, cy - 0.019, -d * i - 0.017), w, 0.039, 0.034, steelPipe, a)
    r.block(cx, cz, w, d, cy - 0.165, cy, a, true)
  }
  for (const s of [-1, 1]) {
    const u = s * (w * 0.5 - 0.038)
    rail(r, t(u, y + 0.11, 0), t(u, y + height, -run), 0.96, Math.ceil(n / 3), steelPipe)
    beam(r, t(u, y - 0.137, 0.08), t(u, y + height - 0.216, -run - 0.059), 0.208, 0.113, steel(0x685b50))
  }
}
export function stand(r: Room, x: number, z: number, y: number, w: number, d: number, m: Finish = woodgrain) {
  r.mass(x, y - 0.119, z, w, 0.238, d, m, 0, 63, true)
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const u = x + a * (w * 0.5 - 0.103),
        v = z + b * (d * 0.5 - 0.103)
      r.box(u, y * 0.5, v, 0.164, y, 0.164, steelPipe, 0, false, true)
      r.block(u, v, 0.164, 0.164, 0, y)
    }
}
export function windowPane(
  r: Room,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  a = 0,
  trim: Finish = white,
  lit = false,
) {
  const t = local(x, z, a)
  r.box(x, y, z, w + 0.163, h + 0.16, 0.119, trim, a)
  r.box(...t(0, y, 0.084), w, h, 0.067, lit ? light(0xffc286, 1.688, 0) : steel(0x4c6777, 0.134), a)
  r.box(...t(0, y - h * 0.5 - 0.103, 0.049), w + 0.367, 0.111, 0.381, limestone, a)
  r.box(...t(0, y + h * 0.158, 0.128), w, 0.041, 0.046, trim, a)
  const n = Math.ceil(w / 0.75)
  for (let i = 1; i < n; i++) r.box(...t(w * (i / n - 0.5), y, 0.127), 0.042, h, 0.052, trim, a)
}
export function clump(r: Room, x: number, z: number, range: number, n: number, scale = 1, y = 0) {
  for (let j = 0; j < n; j++) {
    const a = r.r() * TAU,
      rad = range * Math.sqrt(r.r()),
      s = r.r.range(0.43, 1.233) * scale
    r.model('tuft', x + rad * Math.cos(a), y, z + rad * Math.sin(a), a, r.r.int(64), [s, s, s])
  }
}
export function boulder(
  r: Room,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color = 0x565354,
  block = false,
) {
  const a = r.r() * TAU
  const drift = r.id === 'last-train'
  r.model(drift ? 'drift' : 'rock', x, y, z, a, r.r.int(64), [w, h, d], 0, 0, color)
  if (drift && x < 0) r.shade(x, z, w * 1.47, d * 1.54, 0.356, 0.026, a)
  if (block) r.block(x, z, w * 1.414, d * 1.414, y, h + y, a, h < 0.19)
}
export function water(r: Room, y: number) {
  r.spec.water = y
  r.ground(
    0,
    0,
    420,
    420,
    material(0x185773, 'cement', 4.13, 0.081, 0.273, STYLE.ocean),
    y,
    false,
    false,
    false,
  )
}
export function pine(r: Room, x: number, z: number, s: number, snow = false, near = true, y = 0) {
  if (near) {
    r.model(snow ? 'spruce' : 'pine', x, y - 0.085, z, TAU * r.r(), r.r.int(64), [s, s, s])
    if (Math.max(Math.abs(x), Math.abs(z)) < 36) {
      r.block(x, z, 0.272 * s, 0.272 * s, y, y + 5.41 * s)
      r.shade(x, z, 1.579 * s, 1.45 * s, 0.626, y + 0.013)
    }
    return
  }
  const v = Math.abs(Math.round(x * 125.3 + z * 315.71))
  const tint = snow ? [0x799491, 0x63837c, 0x94a6a7] : [0x2a4038, 0x192f29, 0x1f3939]
  r.model('firline', x, y - 0.185, z, x + z, v % 64, [s, s, s], 0, 0, tint[v % 3])
}
