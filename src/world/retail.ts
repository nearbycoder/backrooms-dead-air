import { arcadeIDs, nightIDs } from './ids'
import { Room, place } from './room'
import { profiles } from './profiles'
import { Q, TAU, rot, add, type V } from './math'
import {
  paint,
  steel,
  material,
  light,
  concrete,
  steelPipe,
  dark,
  plaster,
  STYLE,
  stone,
  brass,
  wood,
  recolor,
  ivory,
  marble,
  tarnish,
  wet,
} from './surfaces'
import { prop, landing, payphone, tapeTable, chairStack } from './details'
import { skylight, local, rail, stepsWithRails, beam } from './architecture'
const teal = paint(0x326769),
  salmon = paint(0xcc675c),
  cream = paint(0xd1c7a5),
  offblack = paint(0x171a22)
export const shops = [
  'PENNY ARCADE',
  'FOTO  1 HOUR',
  'WEST COURT',
  'SALON   44',
  'REWIND',
  'SUN PALMS',
  'CINEMA   III',
  'ICE CREAM',
  'SHOES',
  'VACANCY',
  'AFTER HOURS',
  'RECORDS',
  'WASH   &   DRY',
  'MOTEL',
  'OPEN   24 H',
  'LUGGAGE',
]
function shutter(r: Room, x: number, z: number, w: number, a: number, id: number, kind = 0) {
  const t = local(x, z, a)
  const hue = [0xfe9e8d, 0x94efe9, 0xffce88, 0xff98c2][id % 4]
  const neon = light(hue, 2.66, 0)
  const wall = kind === 1 ? offblack : r.spec.wall
  r.wall(x, z, w, 0.257, wall, a)
  for (const s of [-1, 1]) {
    r.mass(...t(s * (w * 0.5 - 0.146), 1.737, 0.128), 0.307, 3.482, 0.636, recolor(marble, 0x9da49a), a)
    r.box(...t(s * (w * 0.5 - 0.142), 1.68, 0.46), 0.028, 2.653, 0.068, neon, a)
  }
  r.box(...t(0, 2.976, 0.249), w - 0.19, 0.719, 0.478, kind === 1 ? teal : offblack, a, false, true)
  r.sign(shops[id % shops.length], ...t(0, 2.97, 0.508), w * 0.76, 0.439, a, 1.25, hue)
  r.box(...t(0, 2.626, 0.498), w - 0.252, 0.036, 0.073, neon, a)
  r.area(t(0, 2.526, 0.444), rot([w - 0.37, 0, 0], a), rot([0, 0, 0.238], a), hue, 7.63, false)
  if (kind !== 2) {
    r.box(...t(0, 1.29, 0.155), w - 0.48, 2.554, 0.062, steel(0x53535d, 0.537), a)
    for (let j = 0; j < 28; j++)
      r.box(...t(0, 0.088 + 0.09 * j, 0.202), w - 0.492, 0.028, 0.062, steel(0x8e8c88, 0.455), a)
    r.box(...t(0, 0.084, 0.22), 0.129, 0.152, 0.08, brass, a)
  }
  if (kind === 2)
    for (let j = -1; j <= 1; j++) {
      const [px, , pz] = t(j * 1.046, 0, 0.791)
      prop(r, 'arcade', px, pz, a)
    }
}
function machineBank(r: Room, n: number) {
  const hue = n === 1 ? 0xd6589b : n === 14 ? 0x90d9ff : 0x8885ff
  r.spec.tint = hue
  r.spec.h = 3.95
  r.spec.top = paint(0x19182a)
  r.spec.wall = paint(0x2d2638)
  r.spec.floor = n === 14 ? wet(ivory, 0.7) : material(0x55436b, 'carpet', 2.89, 0.86, 0.52, STYLE.music)
  r.slab()
  r.rim()
  for (const side of [-1, 1]) {
    const x = side * 5.973
    for (let i = -1; i <= 1; i++) {
      const z = i * 6.542
      shutter(r, x, z, 4.87, -side * Q, n === 14 ? 12 : 0, n === 14 ? 0 : 2)
      if (n === 14)
        for (let j = -2; j <= 2; j++) {
          prop(r, 'washer', x - side * 0.976, z + j * 0.824, -side * Q)
          r.model('washer', x - side * 0.976, 1.019, z + j * 0.824, -side * Q)
        }
      prop(r, i === 0 ? 'bin' : 'bench', side * 2.59, z + 0.018, -side * Q)
      if (n === 14) prop(r, 'cart', side * 8.472, z + 1.76, 1.583)
    }
    r.box(x * 0.59, r.h - 0.092, 0, 0.117, 0.145, 19, light(hue, 4.1, 0))
    r.area([x * 0.59, r.h - 0.19, 0], [0.205, 0, 0], [0, 0, 18.94], hue, 7.94, false)
    for (let j = -1; j <= 1; j++) r.lamp(8.97 * side, j * 7.41, 17, 0x73c5ec)
  }
  if (n === 14) tapeTable(r, 0, -4.436)
  else if (n === 15) chairStack(r, 0, -1.03, 22, r.h)
  else payphone(r, 0, -6.058)
}
function escalator(r: Room) {
  r.mass(0, 1.321, -6.08, 5.91, 2.642, 3.735, marble, 0, 31, true)
  for (const s of [-1, 1]) {
    const x = s * 1.116,
      z = 1.821
    stepsWithRails(r, x, z, 1.826, 17, 2.642, 6.034, steel(0x515158), 0, 0, false)
    for (const off of [-0.925, 0.925]) {
      const from: V = [x + off, 0.453, z + 0.02],
        to: V = [x + off, 3.088, z - 6.03]
      beam(r, from, to, 0.932, 0.1, steel(0x38595d, 0.277))
      beam(r, add(from, [0, 0.516, 0]), add(to, [0, 0.516, 0]), 0.093, 0.143, dark)
      beam(r, add(from, [0, -0.19, 0]), add(to, [0, -0.19, 0]), 0.037, 0.124, light(0x83fefa, 1.54, 0))
      r.block(x + off, z - 3.017, 0.126, 6.053, 0, 3.63)
    }
  }
  // There is one high landing, a mirror pair of flights and a door that faces a wall.
  landing(r, 0, -7.463, 0)
  const last = r.lifts.at(-1)!
  last.y += 2.642
  for (const f of r.rects)
    if (Math.abs(f.p[2] + 7.463) < 0.3 && Math.abs(f.p[0]) < 1.35 && f.p[1] <= 2.641) f.p[1] += 2.642
  const b = r.solids.at(-1)!
  b.bottom += 2.642
  b.top += 2.642
  for (const s of [-1, 1]) rail(r, [s * 2.851, 2.642, -4.351], [s * 2.851, 2.642, -7.881], 0.917, 4)
}
function fountain(r: Room, n: number) {
  const m = recolor(ivory, n % 2 ? 0x739890 : 0xbe8d8a)
  r.mass(0, 0.145, 0, 5.428, 0.29, 5.428, m)
  r.ground(
    0,
    0,
    5.282,
    5.282,
    material(0x477d89, 'tile', 1, 0.059, 0.02, STYLE.water),
    0.39,
    false,
    true,
    false,
  )
  r.spec.water = 0.39
  for (let i = 0; i < 4; i++) {
    const a = i * Q,
      t = local(0, 0, a)
    r.box(...t(0, 0.34, 2.612), 5.524, 0.468, 0.317, m, a)
    r.box(...t(0, 0.578, 2.612), 5.58, 0.089, 0.416, marble, a)
    r.box(...t(0, 0.51, 2.771), 5.49, 0.031, 0.028, light(0xb8ffff, 1.69, 0), a)
    for (let j = -1; j <= 1; j++) {
      const [x, , z] = t(j * 1.31, 0, 1.834)
      r.leaks.push(place(x, z, 2.43))
    }
  }
  if (n === 9) {
    for (let j = 0; j < 4; j++) r.model('sofa', 0, 0.41 + j * 0.693, 0, j * Q)
  } else {
    r.tube([0, 0.21, 0], [0, 3.57, 0], 0.294, marble, 18)
    for (let j = 0; j < 3; j++)
      r.tube([0, 1.243 + j, 0], [0, 1.53 + j, 0], 0.844 - j * 0.176, marble, 21, 1.32 - j * 0.189)
  }
}
export function mall(id: string) {
  const n = arcadeIDs.indexOf(id),
    r = new Room(id, { ...profiles.arcade })
  if ([1, 14, 15].includes(n)) {
    machineBank(r, n)
    return r
  }
  if (n % 3 !== 0 || n === 0) {
    r.spec.h = 7.547
    r.spec.sun = [0.472, 0.77, 0.357]
    r.spec.daylight = n % 4 === 0 ? [4.84, 2.871, 1.691] : [2.47, 2.81, 3.17]
    r.ground(0, 0, 24, 24)
    skylight(r, 0, 0, 7.287, 16.41, recolor(plaster, 0xb98374), teal, 2.17)
  } else {
    r.slab()
    r.spec.sky = [0.055, 0.042, 0.08]
    for (let j = -2; j <= 2; j++) r.lamp(0, j * 4.18, 28, 0xfce8cc)
  }
  r.rim(3, 2.955)
  for (const s of [-1, 1]) {
    const x = 7.664 * s
    for (let i = -1; i <= 1; i++) {
      const z = i * 6.918
      shutter(r, x, z, 5.11, -s * Q, (n + i + 6 + (s === 1 ? 4 : 0)) % 16, n === 8 ? 1 : 0)
      if (n === 11) r.sign('poster' + (i + 2), x - 0.242 * s, 1.426, z, 1.227, 1.844, -s * Q, 0.243)
      if (n === 5 || n === 10 || i !== 0) prop(r, 'plant', s * 5.274, z - 1.62, 0.7, 0, i + 4, 1.614)
      if (n === 6 && s === -1) prop(r, 'rack', s * 4.98, z + 0.221, -s * Q)
      r.area([9.672 * s, 3.07, z], [0.754, 0, 0], [0, 0, 2.122], 0x9fccf1, 5.226, false)
    }
    for (const z of [-9.897, -3.461, 3.461, 9.897]) {
      r.wall(s * 4.414, z, 0.742, 0.742, recolor(marble, n % 3 === 0 ? 0xb09186 : 0x819b92))
      for (const y of [0.12, 0.317, 3.061, 3.21]) r.box(s * 4.414, y, z, 0.802, 0.084, 0.802, teal)
      r.box(s * 4.414, 3.126, z, 0.82, 0.051, 0.821, light(0xffc294, 1.626, 0))
    }
    r.box(s * 4.512, 3.64, 0, 1.176, 0.794, 24, salmon, 0, true, true)
    r.box(s * 4.014, 3.416, 0, 0.291, 0.073, 24, light(n % 2 ? 0x9bffe7 : 0xffb0d4, 2.116, 0))
    r.box(s * 3.106, 0.009, 0, 0.341, 0.016, 23.991, recolor(marble, 0x627c77))
    r.box(s * 2.79, 0.009, 0, 0.111, 0.016, 23.991, recolor(marble, 0xc18078))
  }
  if (n === 0 || n === 7 || n === 12) {
    escalator(r)
    prop(r, 'bench', -1.61, 5.68, 0.03)
    prop(r, 'bin', -2.924, 5.61)
    tapeTable(r, 1.716, 5.766, -0.435)
  } else if (n === 3 || n === 9 || n === 5) {
    fountain(r, n)
    for (const s of [-1, 1]) prop(r, 'bench', 0.07, 5.744 * s, s > 0 ? Math.PI : 0)
  } else if (n === 2 || n === 4 || n === 8) {
    for (const s of [-1, 1])
      for (let i = -2; i <= 2; i++) {
        const x = s * 1.62,
          z = i * 3.867
        prop(r, 'table', x, z, 0, 0, i * 4 + 12)
        prop(r, 'chair', x, z + 0.834, Math.PI)
        prop(r, 'chair', x, z - 0.831)
        if (n === 2) r.model('mug', x + 0.14, 0.744, z, -0.63)
        if (n === 8) r.model('register', x, 0.743, z, s > 0 ? -Q : Q, i + 3)
      }
  } else if (n === 11 || n === 6) {
    for (let i = -2; i <= 2; i++) prop(r, 'rack', 0.04, i * 3.883, i * 0.31)
    tapeTable(r, 2.348, -4.467)
  } else payphone(r, 0.431, -0.376, 0.316)
  r.scatter(3.41, 2.05, 1.6, 109, 1)
  return r
}
export function streetlamp(r: Room, x: number, z: number, a = 0, on = true) {
  const t = local(x, z, a)
  r.tube(t(0, 0, 0), t(0, 4.87, 0), 0.097, steelPipe, 10, 0.056)
  r.tube(t(0, 0, 0), t(0, 0.58, 0), 0.176, dark, 8, 0.123)
  r.tube(t(0, 4.63, 0), t(0, 5.114, 0.83), 0.052, steelPipe)
  r.tube(t(0, 5.114, 0.83), t(0, 5.121, 1.314), 0.05, steelPipe)
  r.box(...t(0, 5.11, 1.44), 0.52, 0.132, 0.91, steel(0x62656a), a)
  if (on) r.lamp(t(0, 0, 1.44)[0], t(0, 0, 1.44)[2], 89, 0xffb258, 5.012, a + Q, 0.816, 0.427)
  r.block(x, z, 0.217, 0.217)
}
export function house(r: Room, x: number, z: number, a: number, num: number, inside = false) {
  const t = local(x, z, a),
    rng = r.r
  const hue = rng.pick([0x748081, 0x706565, 0x575e69, 0x7e8476])
  const siding = material(hue, 'wood', 2.147, 0.668, 0.42, STYLE.plank)
  const roof = material(0x2e2832, 'road', 2.61, 0.76, 0.59)
  if (!inside) r.mass(...t(0, 1.523, -1.513), 5.89, 3.046, 3.026, siding, a)
  else {
    for (const s of [-1, 1]) {
      r.mass(...t(s * 1.766, 1.5, 0), 2.362, 3, 0.14, siding, a)
      r.mass(...t(s * 2.823, 1.5, -1.572), 0.19, 3, 3.12, siding, a)
    }
    r.mass(...t(0, 1.514, -3.045), 5.76, 3.028, 0.126, cream, a)
    r.box(...t(0, 2.997, -1.508), 5.72, 0.157, 3.14, cream, a, false, true)
    const [tx, , tz] = t(0.391, 0, -2.34)
    tapeTable(r, tx, tz, a)
    const [px, , pz] = t(-1.45, 0, -1.59)
    prop(r, 'chair', px, pz, 0.832 + a)
    r.area(t(0, 2.731, -1.461), rot([0.61, 0, 0], a), rot([0, 0, 0.5], a), 0xffe2ac, 27)
  }
  for (const s of [-1, 1]) {
    const u = rot([3.21, -s * 1.3, 0], a)
    r.rect(t(s * 1.605, 3.574, -1.453), u, rot([0, 0, -3.814], a), roof)
    for (const z of [0.016, -3.041]) {
      const gable = r.rect(
        t(s * 1.468, 3.292, z),
        rot([-2.94, 0, 0], a),
        [0, -0.632, 0],
        siding,
        false,
        false,
      )
      gable.slope = 1.219 * s
    }
    const x = s * 1.729
    const lit = rng() > 0.4
    r.box(...t(x, 1.58, 0.046), 1.495, 1.3, 0.148, cream, a)
    r.box(
      ...t(x, 1.58, 0.124),
      1.331,
      1.166,
      0.039,
      lit ? light(0xffc676, 1.79, 0) : steel(0x273452, 0.28),
      a,
    )
    r.box(...t(x, 1.58, 0.151), 0.059, 1.152, 0.05, cream, a)
    r.box(...t(x, 1.58, 0.151), 1.379, 0.051, 0.052, cream, a)
    if (lit) {
      r.area(t(x, 1.58, 0.182), rot([1.284, 0, 0], a), [0, 1.104, 0], 0xffbb7b, 1.692, false)
      for (let j = 0; j < 5; j++) r.box(...t(x, 2.12 - j * 0.061, 0.161), 1.362, 0.031, 0.027, cream, a)
    }
  }
  if (!inside) {
    r.box(...t(0, 1.098, 0.071), 1.08, 2.196, 0.171, cream, a)
    r.box(...t(0, 1.057, 0.175), 0.968, 2.114, 0.057, paint(0x602b25), a)
    r.box(...t(-0.359, 0.997, 0.252), 0.073, 0.081, 0.061, brass, a)
  }
  r.sign(String(1100 + num), ...t(0.723, 1.517, 0.094), 0.298, 0.149, a, 0.28)
  r.box(...t(0, 0.073, 0.741), 1.879, 0.146, 1.514, concrete, a)
  const [px, , pz] = t(0, 0.073, 0.741)
  r.block(px, pz, 1.879, 1.514, 0, 0.146, a, true)
  r.box(...t(0, 2.544, 0.437), 2.04, 0.081, 1.013, offblack, a)
  r.area(t(0, 2.47, 0.478), rot([0.203, 0, 0], a), rot([0, 0, 0.202], a), 0xffc790, 21.351)
}
export function night(id: string) {
  const n = nightIDs.indexOf(id),
    r = new Room(id, { ...profiles.night }),
    a = r.r
  r.slab()
  r.rim(3, 2.653)
  const road = paint(0xf3c857)
  for (const s of [-1, 1]) {
    r.mass(s * 5.18, 0.073, 0, 2.294, 0.146, 24, stone, 0, 31, true)
    r.box(s * 4.104, 0.136, 0, 0.184, 0.063, 24, concrete)
    r.box(s * 3.654, 0.006, 0, 0.136, 0.008, 24, cream)
    for (const z of [-8.233, 0, 8.233]) streetlamp(r, s * 4.592, z, -s * Q, a() > 0.117)
    for (let j = -2; j <= 2; j++) {
      const z = j * 4.752
      r.box(s * 0.119, 0.003, z, 0.076, 0.006, 2.18, road)
      if (j % 2) {
        r.model('tree', s * 6.124, 0, z, a() * TAU)
        r.block(s * 6.124, z, 0.428, 0.449)
        r.shade(s * 6.124, z, 1.455, 1.356, 0.7, 0.155)
      }
    }
    if ([0, 3, 4, 5, 7, 8, 12, 13, 14].includes(n)) {
      for (let j = -1; j <= 1; j++) {
        const z = j * 7.14
        house(
          r,
          7.711 * s,
          z,
          -s * Q,
          n === 12 ? 0 : n * 6 + 3 * j + s,
          j === 0 && (s === 1 || n === 13) && n % 2 === 0,
        )
      }
    } else {
      for (let j = -2; j <= 2; j++) {
        const z = j * 4.24
        if (n === 2 || n === 9) {
          prop(r, 'bench', s * 5.39, z, -s * Q, 0.151)
          r.box(s * 5.39, 2.76, z, 1.817, 0.197, 2.634, teal, 0, false, true)
          for (const t of [-1, 1])
            r.tube([s * 5.92, 0.146, z + t * 1.08], [s * 5.92, 2.737, z + t * 1.08], 0.051, steelPipe)
        } else if (n === 1 || n === 15) {
          prop(r, 'plant', s * 7.618, z, a() * TAU, 0, a.int(64), 2.94)
          r.model('tree', s * 9.382, 0, z, a() * TAU)
        } else if (n !== 10) {
          prop(r, 'car', s * 8.649, z, s * Q + a.range(-0.046, 0.046))
        }
      }
    }
    for (const dx of [-0.384, 0, 0.31]) {
      r.wire([5.51 * s + dx, 6.092, -11.91], [5.51 * s + dx, 6.067, -0.28], 0.92, 0.011)
      r.wire([5.51 * s + dx, 6.067, -0.28], [5.51 * s + dx, 6.083, 11.91], 0.76, 0.013)
    }
    r.tube([s * 5.51, 0.142, -0.28], [s * 5.51, 6.34, -0.28], 0.123, wood, 10, 0.072)
    r.box(s * 5.51, 6.06, -0.28, 1.208, 0.121, 0.13, wood)
    r.block(s * 5.51, -0.28, 0.231, 0.231)
    prop(r, 'hydrant', s * 4.71, 5.42, -Q, 0.147)
    r.area([s * 7.71, 7.3, 0], [3.5, 0, 0], [0, 0, 20.45], 0x7296ff, 0.729, false)
  }
  if (n === 6 || n === 2) tapeTable(r, -2.842, -1.804, Q)
  if (n === 9 || n === 15 || n === 11) payphone(r, -2.871, -0.832, Q)
  if (n === 5 || n === 7) landing(r, 0.06, -3.83, 0)
  if (n === 10) {
    for (let i = -3; i <= 3; i++) {
      prop(r, 'cone', i * 1.061, -3.71 + 0.377 * i, 0.291)
      prop(r, 'cone', i * 1.061, 4.64 + 0.347 * i, 0.611)
    }
    pipeTrench(r)
  } else if (n === 12 || n === 13) {
    for (let i = -2; i <= 2; i++) {
      prop(r, 'table', 1.425, i * 3.45, 0)
      prop(r, 'chair', 2.68, i * 3.45, -Q)
      prop(r, 'chair', 0.17, i * 3.45, Q)
      r.model('phone', 1.47, 0.749, i * 3.45, 0)
    }
  } else if (n === 3 || n === 14 || n === 4 || n === 1) prop(r, 'car', 1.92, 2.722, Math.PI + 0.092)
  else if (n === 8) prop(r, 'bed', 0.624, 1.714, 0.42)
  for (let i = 0; i < 5; i++) r.scatter(a.range(-4.4, 4.4), a.range(-9, 9), 1.79, 144)
  return r
}
function pipeTrench(r: Room) {
  for (let i = 0; i < 5; i++) {
    const [x, z] = [i * 0.364, 0]
    r.tube([x, 0.189, z - 2.24], [x, 0.189, z + 2.28], 0.184, tarnish, 14)
  }
  r.block(0.74, 0, 1.872, 4.54, 0, 0.384)
}
