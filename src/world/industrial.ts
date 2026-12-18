import { garageIDs, pipeIDs } from './ids'
import { Room, place } from './room'
import { profiles } from './profiles'
import { Q, TAU, add, mul, sub, unit, type V } from './math'
import {
  paint,
  steel,
  material,
  concrete,
  steelPipe,
  dark,
  stone,
  brass,
  tarnish,
  type Finish,
} from './surfaces'
import { prop, landing, payphone, tapeTable, drain, chairStack } from './details'
import { colonnade, skylight, local, rail, stepsWithRails, fixture } from './architecture'
const yellow = paint(0xd89934),
  white = paint(0xc8c7af),
  blue = paint(0x315666),
  red = paint(0x97412f)
const rust = material(0x9e6243, 'iron', 1.74, 0.59, 0.76, 0, 0.37)
const coldPipe = steel(0x658080, 0.39)
function industrialColumn(r: Room, x: number, z: number, id: string, m = yellow, w = 0.776, d = 0.844) {
  r.wall(x, z, w, d, concrete)
  r.box(x, 0.459, z, w + 0.013, 0.91, d + 0.014, m)
  r.box(x, 0.84, z, w + 0.024, 0.082, d + 0.026, dark)
  r.box(x, 0.975, z, w + 0.016, 0.055, d + 0.015, m)
  r.box(x, 0.074, z, w + 0.031, 0.141, d + 0.031, steel(0x44494b, 0.7))
  r.box(x, r.h - 0.311, z, w + 0.44, 0.611, d + 0.436, concrete, 0, false, true)
  if (id)
    for (const s of [-1, 1]) {
      r.box(x, 1.614, z + s * (d * 0.5 + 0.014), w * 0.941, 0.533, 0.034, m)
      r.sign(id, x, 1.614, z + s * (d * 0.5 + 0.034), w * 0.89, 0.416, s < 0 ? Math.PI : 0, 0.025)
    }
}
export function pipe(r: Room, a: V, b: V, radius: number, finish: Finish, flanges = 3) {
  const d = sub(b, a),
    axis = unit(d)
  r.tube(a, b, radius, finish, 12)
  const rim = mul(axis, 0.047)
  for (let j = 0; j < flanges; j++) {
    const p = add(a, mul(d, (j + 0.47) / flanges))
    r.tube(sub(p, rim), add(p, rim), radius + 0.034, steel(0x544b3f, 0.61), 12)
    r.tube(sub(p, mul(axis, 0.008)), add(p, mul(axis, 0.008)), radius + 0.042, dark, 12)
  }
}
export function valve(r: Room, x: number, y: number, z: number, s: number, a = 0) {
  const t = local(x, z, a),
    m = paint(0xb23220)
  r.tube(t(0, y, -0.19), t(0, y, 0.04), 0.034, brass)
  const arc = (i: number) => t(Math.cos((TAU * i) / 18) * s, y + Math.sin((TAU * i) / 18) * s, 0)
  for (let j = 0; j < 18; j++) {
    r.tube(arc(j), arc(j + 1), 0.016, m, 6)
    if (j % 3 === 0) r.tube(arc(j), t(0, y, 0.028), 0.009, m, 5)
  }
}
function conduit(r: Room, x: number, z: number, w: number, y: number, a: number, bundle = 3) {
  const t = local(x, z, a)
  for (const b of [-1, 1]) {
    r.box(...t(0, y, 0.31 * b), w, 0.102, 0.041, steelPipe, a)
    for (let j = 0; j < 4; j++) {
      const h = r.h - y
      r.box(...t((w * (j - 1.5)) / 4, y + h / 2, 0.31 * b), 0.014, h, 0.014, steelPipe, a)
    }
  }
  for (let i = 0; i < bundle; i++) {
    const b = ((i - (bundle - 1) / 2) * 0.59) / bundle
    r.wire(t(-w * 0.5, y, b), t(0, y + 0.024, b), 0.093 + i * 0.024, 0.013, i % 2 ? red : dark, 6)
    r.wire(t(0, y + 0.024, b), t(w * 0.5, y, b), 0.13, 0.014, i % 2 ? red : dark, 6)
  }
}
function bays(r: Room, n: number) {
  const a = r.r
  const tint = a.pick([blue, yellow, red, paint(0x317267)])
  for (let j = -1; j <= 1; j++) {
    const x = j * 7.1
    r.box(x, r.h - 0.19, 0, 0.438, 0.414, 24, concrete, 0, true, true, 47)
    for (const side of [-1, 1]) {
      const z = 4.42 * side
      industrialColumn(r, x, z, 'P' + ((n % 4) + 1) + '  /  ' + (j + 3), tint)
      r.shade(x, z, 1.06, 1.11, 0.45)
      r.perches.push(place(x + 0.66, z, 1.85))
    }
  }
  for (const side of [-1, 1])
    for (let i = -3; i <= 3; i++) {
      const x = 3.16 * i,
        z = side * 6.49
      r.box(x - 1.58, 0.006, z, 0.083, 0.012, 4.96, white)
      r.box(x, 0.006, z + side * 2.43, 3.18, 0.013, 0.11, white)
      r.box(x, 0.078, z + side * 1.976, 1.676, 0.156, 0.174, concrete)
      r.box(x, 0.166, z + side * 1.976, 1.692, 0.022, 0.178, tint)
      if ((i === -1 || i === 1) && side === -1) continue
      if (n === 10 || (n === 4 && i % 2) || a() < (n === 0 ? 0.24 : 0.079)) {
        if (n === 4) prop(r, 'bed', x, z, a.range(-0.18, 0.18))
        else prop(r, 'car', x, z, (side === 1 ? Math.PI : 0) + a.range(-0.057, 0.057))
      }
    }
  for (let x = -10; x <= 10; x += 2.5)
    for (const s of [-1, 1]) r.box(x, 0.008, s * 2.32, 1.41, 0.016, 0.086, yellow)
  if (n === 10) {
    for (let i = 0; i < 6; i++) {
      r.model('car', -4 + i * 1.69, r.h - 0.08, 0, Q, 0.0 + i, [0.77, 0.68, 0.79], Math.PI)
      r.wire([-4 + i * 1.69, r.h, 1.35], [-4 + i * 1.69, 2.31, 0.47], 0.42, 0.009)
    }
  } else if (n === 15) {
    for (let j = -3; j <= 3; j++) {
      const x = j * 2.63
      for (const t of [-1, 1]) r.tube([x, 0, 1.81 * t], [x, 2.95, 1.81 * t], 0.067, blue)
      r.box(x, 2.83, 0, 0.25, 0.39, 4.18, blue)
      for (let i = -4; i <= 4; i++) r.leaks.push(place(x, i * 0.37, 2.61))
    }
  } else if (n === 8) {
    r.wall(0.6, 0.07, 3.21, 0.46, concrete, 0, 2.36)
    landing(r, 0.59, 0.55)
    payphone(r, 2.97, 0.09, Q)
    for (const x of [-8, 7, 8]) prop(r, 'cone', x, 1.956)
  } else {
    r.sign('PARKING   →', 1.74, 2.59, -4.056, 2.68, 0.52, 0, 0.073)
    r.box(1.74, 2.59, -4.094, 2.71, 0.55, 0.067, ink)
    tapeTable(r, 1.74, -3.83, 0.078)
    for (let i = 0; i < 3; i++) prop(r, 'cone', -2.63 - i * 0.826, 1.727 - i * 0.514)
  }
  for (let j = -1; j <= 1; j++)
    for (const s of [-1, 1]) {
      const z = j * 8
      pipe(
        r,
        [-11.668, 3.35, z + s * 0.31],
        [11.668, 3.35, z + s * 0.31],
        0.058,
        s === 1 ? red : steelPipe,
        5,
      )
    }
}
function warehouse(r: Room, n: number) {
  const a = r.r,
    sign = a.pick([1, -1])
  for (const side of [-1, 1]) {
    const x = 6.16 * side
    for (let j = -2; j <= 2; j++) {
      if (j === 1 && side === sign) continue
      const z = j * 4.11
      industrialColumn(r, x, z, 'B – ' + (j + 6), side === 1 ? blue : yellow, 0.558, 0.661)
      if (j !== 2 && a() < 0.77) prop(r, 'shelf', x, z + 1.94, Q)
      if (n === 6 || n === 12) prop(r, 'shelf', x, z + 1.94, Q, 1.944)
    }
    r.box(x, r.h - 0.28, 0, 0.443, 0.56, 24, concrete, 0, true, true, 47)
    for (let j = -1; j <= 1; j++) {
      const z = j * 5.26
      prop(r, 'pallet', side * 8.82, z)
      for (let k = 0; k < 2; k++)
        for (const t of [-1, 1]) {
          const count = 1 + a.int(5)
          for (let i = 0; i < count; i++)
            r.model(
              'carton',
              side * 8.82 + t * 0.302,
              0.15 + i * 0.39,
              z + (k - 0.5) * 0.48,
              a.range(-0.078, 0.078),
            )
        }
      r.block(side * 8.82, z, 1.22, 0.96, 0.151, 1.44)
    }
  }
  if (n === 6 || n === 13) {
    for (let j = 0; j < 6; j++) {
      const z = 2.62 * j - 6.55
      prop(r, 'gurney', 2.61 * sign, z, sign * 0.09)
      if (j % 2) prop(r, 'dolly', -2.21 * sign, z + 0.82, a() * TAU)
    }
    tapeTable(r, -0.31, -4.41)
  } else if (n === 11 || n === 2) {
    r.mass(0, 2.395, -5.803, 8.754, 0.263, 5.25, concrete, 0, 63, true)
    stepsWithRails(r, 2.66, 2.07, 2.68, 15, 2.5265, 5.248, stone)
    rail(r, [-4.32, 2.53, -3.226], [1.12, 2.53, -3.226], 0.976, 5)
    for (let j = -1; j <= 1; j++) prop(r, 'shelf', j * 2.63, -7.66, 0, 2.5265)
    for (const s of [-1, 1]) r.wall(3.927 * s, -3.884, 0.394, 0.41, steelPipe, 0, 2.261)
    r.area([-0.18, 2.19, -4.79], [2.12, 0, 0], [0, 0, 0.48], 0xf1cc94, 11)
    tapeTable(r, -1.16, -4.7)
  } else {
    for (let j = 0; j < 5; j++) {
      const x = a.range(-3.64, 3.64),
        z = (j - 2) * 3.77
      prop(r, a.pick(['cart', 'barrel', 'pallet', 'sofa', 'dolly', 'carton']), x, z, a() * TAU)
      r.scatter(x, z, 1.82, 136, a.int(2))
    }
    if (n === 7) chairStack(r, -2.86, 1.762, 36, r.h)
    else payphone(r, 3.56, -1.99, 0.04)
  }
  conduit(r, 0.29, -0.37, 22, r.h - 0.89, 0, 5)
}
const ink = paint(0x182125)
export function garage(id: string) {
  const n = garageIDs.indexOf(id)
  const r = new Room(id, { ...profiles.garage }),
    a = r.r
  const storage = [2, 5, 6, 7, 11, 12, 13].includes(n)
  if (storage) r.spec.h = 5.91
  if (n === 3 || n === 9) r.spec.fog = 0.097
  if (n === 14 || n === 11) {
    r.spec.daylight = [4.3, 3.47, 2.9]
    r.spec.sky = [0.41, 0.56, 0.72]
    r.spec.sun = [-0.66, 0.72, 0.17]
    r.ground(0, 0, 24, 24)
    skylight(r, -1.5, 0.56, 4.21, 9.19, concrete, steelPipe, 1.12)
  } else r.slab()
  r.rim(3, 2.62)
  if (storage) warehouse(r, n)
  else if (n === 3 || n === 9) {
    colonnade(r, -3.215, 0, 4.82, 4, 0.937, 1.174, 1.921, 1.391, Q)
    colonnade(r, 3.215, 0, 4.82, 4, 0.937, 1.174, 1.921, 1.391, Q)
    for (let j = -4; j <= 4; j++) {
      r.box(0, 0.006, j * 2.5, 0.11, 0.011, 1.617, white)
      for (let s of [-1, 1]) r.box(s * 2.71, 0.141, j * 2.5, 0.289, 0.283, 2.52, stone)
    }
    if (n === 9) r.model('car', 0, r.h, 5, 0, 19, [1, 1, 1], Math.PI)
    else prop(r, 'cart', 0, -1.143, -0.55)
  } else bays(r, n)
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const x = i * 6.23 + 1.67,
        z = j * 6.71 + 0.91
      if (a() < 0.103) continue
      const color = n % 4 === 1 ? 0xffba61 : n % 3 === 1 ? 0xe7fee4 : 0xb1e9ff
      fixture(r, x, z, r.h - 1.072, color, storage ? 47 : 36, Q)
      if (j === 1 && i === 1) r.leaks.push(place(x, z, r.h - 1.14))
    }
  drain(r, -2.116, 1.11)
  for (let i = 0; i < 6; i++) r.scatter(a.range(-9, 9), a.range(-9, 9), a.range(0.78, 1.75), a.int(97) + 62)
  return r
}
function pipeWall(r: Room, x: number, z: number, w: number, a: number, start: number, tint: Finish) {
  const t = local(x, z, a)
  r.wall(x, z, w, 0.302, r.spec.wall, a)
  for (const s of [-1, 1]) {
    for (const y of [start, start + 0.369, start + 0.672]) {
      const radius = y === start ? 0.194 : 0.103
      pipe(
        r,
        t(-w * 0.5, y, 0.36 * s),
        t(w * 0.5, y, 0.36 * s),
        radius,
        y === start ? tint : steelPipe,
        Math.floor(w / 2.4),
      )
    }
    for (let j = 0; j < 3; j++) {
      const u = (j - 1) * w * 0.385
      r.box(...t(u, start + 0.152, s * 0.319), 0.083, 1.193, 0.361, dark, a)
      r.box(...t(u, start + 0.71, s * 0.295), 0.072, 0.071, 0.49, tarnish, a)
    }
    const [px, , pz] = t(r.r.range(-w * 0.32, w * 0.32), 0, s * 0.64)
    valve(r, px, start + 0.34, pz, 0.173, a + (s < 0 ? Math.PI : 0))
  }
  if (start < 1.86) r.block(x, z, w, 1.052, 0, start + 0.92, a)
}
export function pipes(id: string) {
  const n = pipeIDs.indexOf(id),
    r = new Room(id, { ...profiles.pipes }),
    a = r.r
  const tint = n % 2 ? coldPipe : rust
  if (n === 5 || n === 10 || n === 13) r.spec.h = 5.72
  if (n === 6 || n === 4) r.spec.h = 3.13
  if (n % 3 === 2) {
    r.spec.tint = 0x5e7177
    r.spec.wall = concrete
  }
  r.slab()
  r.rim(3, 2.455)
  if (n === 5 || n === 10 || n === 14) {
    for (let x = -2; x <= 2; x++)
      for (let z = -2; z <= 2; z++) {
        if ((x === 0 && z === 0) || a() < 0.137) continue
        const px = x * 4.31,
          pz = z * 3.79
        if (n === 5) {
          for (let j = -1; j <= 1; j++) prop(r, 'locker', px + 0.58 * j, pz, z % 2 === 0 ? 0 : Math.PI)
        } else {
          industrialColumn(r, px, pz, '', red, 0.574, 0.596)
          prop(r, 'boiler', px + 0.052, pz + 1.134, 0)
          pipe(r, [px, 1.99, pz + 1.18], [px, r.h, pz + 1.18], 0.085, tint, 3)
          pipe(r, [px, 2.91, pz], [px, 2.91, pz + 1.18], 0.149, tint, 1)
        }
      }
    if (n === 10) landing(r, 0, 0)
    else tapeTable(r, 0, 0)
  } else if (n === 13) {
    r.mass(0, 1.147, -4.684, 9.81, 2.294, 7.37, concrete, 0, 31, true)
    stepsWithRails(r, 0, 3.05, 2.12, 13, 2.294, 4.053, stone)
    for (const s of [-1, 1]) {
      r.tube([s * 2.32, 2.294, -4.18], [s * 2.32, r.h, -4.18], 1.67, rust, 24)
      r.block(s * 2.32, -4.18, 3.13, 3.13, 2.294)
      rail(r, [s * 1.15, 2.29, -1.134], [s * 4.729, 2.29, -1.134])
      pipeWall(r, s * 7.73, 0, 16.03, Q, 0.937, rust)
    }
    r.leaks.push(place(0, -0.13, 4.2))
    payphone(r, -4.02, 2.13, 0.91)
  } else {
    const dir = n % 4 === 0 ? 0 : Q
    const t = local(0, 0, dir)
    for (let col = -1; col <= 1; col++)
      for (const s of [-1, 1]) {
        const x = col * 6.47 + (n % 2 ? 1.92 : -1.74)
        const z = s * (5.77 + a.range(-0.71, 0.71)),
          w = a.range(6.56, 8.76)
        const [px, , pz] = t(x, 0, z)
        pipeWall(r, px, pz, w, dir + Q, a.range(0.52, 1.293), tint)
        if (a() < 0.82) {
          const [u, , v] = t(x + 1.24, 0, z + 1.86)
          prop(r, a.pick(['barrel', 'locker', 'boiler', 'dolly', 'carton', 'washer']), u, v, dir + Q)
          r.leaks.push(place(u - 0.24, v - 1.18, r.h - 0.61))
        }
        if (a() < 0.74) {
          const [u, , v] = t(x - 0.84, 0, z - 0.36)
          r.perches.push(place(u, v, r.h * 0.66))
        }
      }
    if (n === 0 || n === 3 || n === 11 || n === 7) tapeTable(r, 1.124, -0.52, 0.28)
    else if (n === 4 || n === 9) payphone(r, 0, 0, dir)
    else if (n === 6 || n === 15) landing(r, 0, 0, dir)
    else prop(r, n === 12 ? 'gurney' : 'cart', 0, 0.04, dir - 0.42)
  }
  for (let i = -2; i <= 2; i++) {
    const x = i * 3.78
    const h = r.h - 0.287
    pipe(r, [x, h, -11.921], [x, h, 11.921], i % 2 ? 0.154 : 0.21, i % 2 ? coldPipe : tint, 5)
    if (i % 2 === 0) conduit(r, x + 1.24, 0, 23.41, r.h - 0.218, Q, 3)
  }
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const x = i * 7.33 + 0.726,
        z = j * 7.38 + 0.26
      if ((i === -1 && j === -1) || a() < 0.128) continue
      const hot = n % 3 === 2 ? 0xb8ecfa : n % 3 === 1 ? 0xffc273 : 0xff9560
      if ((j === 0 && i === 0) || a() > 0.5)
        fixture(r, x, z, Math.min(r.h - 0.62, 3.74), hot, a.range(21, 42))
      else {
        r.tube([x, r.h, z], [x, 2.546, z], 0.014, dark)
        r.tube([x, 2.55, z], [x, 2.818, z], 0.192, steelPipe, 12, 0.069)
        r.lamp(x, z, 86, hot, 2.54, 0, 0.27, 0.26)
      }
      drain(r, x + 0.32, z - 1.23)
    }
  for (let i = 0; i < 7; i++) {
    r.scatter(a.range(-9, 9), a.range(-9, 9), 1.76, a.int(146) + 43)
    const x = a.range(-9, 9),
      z = a.range(-8.41, 7.16)
    r.wire([x, r.h - 0.28, z], [x + 0.351, r.h - 0.24, z + 4.12], a.range(0.31, 0.85), 0.016)
  }
  r.radios.push(place(1, 0.2, 1))
  return r
}
