import { officeIDs, hotelIDs } from './ids'
import { Room } from './room'
import { profiles } from './profiles'
import { Q, TAU, rot } from './math'
import {
  paint,
  steel,
  material,
  light,
  timber,
  steelPipe,
  brass,
  wood,
  recolor,
  marble,
  cloth,
  type Finish,
} from './surfaces'
import {
  prop,
  landing,
  payphone,
  tapeTable,
  chairStack,
  sockets,
  vent,
  droppedPanel,
  fluorescents,
} from './details'
import { colonnade, skylight, local, rail, windowBank, stepsWithRails, fixture } from './architecture'
const ink = paint(0x24262c),
  fabric = cloth(0x718383),
  grey = paint(0x9b9d92),
  cream = paint(0xd6d2b9)
const walnut = timber(0x502d1c),
  mahogany = timber(0x67351e),
  gilt = steel(0xb88741, 0.24)
function partition(r: Room, x: number, z: number, w: number, h: number, a: number, m: Finish) {
  const t = local(x, z, a)
  r.mass(x, h * 0.5, z, w, h, 0.082, m, a, 31)
  for (const s of [-1, 1]) r.box(...t(s * w * 0.489, h * 0.5, 0), 0.04, h, 0.098, grey, a)
  r.box(x, h + 0.016, z, w + 0.031, 0.044, 0.103, grey, a)
  r.box(x, 0.058, z, w, 0.109, 0.088, grey, a)
}
export function workstation(r: Room, x: number, z: number, a = 0) {
  const rng = r.r,
    t = local(x, z, a)
  prop(r, 'desk', x, z, a)
  if (rng() > 0.21) {
    const yaw = a + rng.range(-0.13, 0.13)
    r.model(
      'crt',
      ...t(-0.17, 0.772, -0.091),
      yaw,
      rng.pick([6, 13, 20, 34, 7, 18, 27, 1]),
      [0.91, 0.91, 0.91],
    )
    r.shade(x, z, 0.46, 0.31, 0.61, 0.778, a)
    r.box(...t(-0.131, 0.791, 0.234), 0.396, 0.037, 0.139, grey, yaw)
    for (let j = 0; j < 5; j++) r.box(...t(-0.131, 0.811, 0.19 + j * 0.021), 0.365, 0.012, 0.015, cream, a)
    r.box(...t(0.194, 0.785, 0.244), 0.054, 0.034, 0.091, grey, a - 0.14)
    r.box(...t(-0.493, 0.31, -0.047), 0.214, 0.622, 0.422, ink, a)
  } else {
    r.model('vcr', ...t(0.011, 0.777, -0.138), a)
    for (let j = 0; j < 5; j++)
      r.box(...t(-0.183, 0.777 + j * 0.005, 0.13), 0.234, 0.004, 0.28, cream, a + rng.range(-0.19, 0.19))
  }
  if (rng() < 0.67) r.model('phone', ...t(0.48, 0.773, -0.03), a - 0.15)
  if (rng() < 0.69) r.model('mug', ...t(0.339, 0.775, 0.163), a + rng() * 1.61)
  const [cx, , cz] = t(rng.range(-0.17, 0.16), 0, 0.898)
  if (rng() > 0.27) prop(r, 'officechair', cx, cz, Math.PI + a + rng.range(-0.66, 0.66))
  if (rng() > 0.56) r.scatter(cx, cz, 1.252, 54, 1)
}
export function luminousWindow(r: Room, x: number, z: number, w: number, a = 0) {
  const t = local(x, z, a)
  windowBank(r, x, z, w, 1.91, 1.746, a, Math.ceil(w / 1.5))
  for (let i = 0; i < r.r.int(10) + 7; i++)
    r.box(...t(0, 2.655 - i * 0.057, 0.172), w, 0.034, 0.083, cream, a, false, i % 3 === 0)
  r.wire(t(w * 0.5 - 0.152, 2.716, 0.26), t(w * 0.5 - 0.106, 1.56, 0.227), 0.09, 0.005, cream)
}
function conference(r: Room, n: number) {
  const t = r.r.pick([wood, walnut, timber(0xae895d)])
  r.mass(0, 0.778, 0, 2.47, 0.115, 11.23, t)
  r.block(0, 0, 2.47, 11.2, 0, 0.717)
  for (let i = -3; i <= 3; i++) {
    const z = i * 1.497
    r.box(0, 0.355, z, 0.32, 0.71, 0.42, ink)
    r.shade(0, z, 1.42, 0.92, 0.37)
    for (const side of [-1, 1]) {
      const a = -side * Q
      prop(
        r,
        n === 1 ? 'chair' : 'officechair',
        side * r.r.range(1.57, 1.93),
        z,
        a + r.r.range(-0.23, 0.23),
        0,
        r.r.int(9),
      )
      if (n === 9) r.model('phone', 0.78 * side, 0.84, z, a)
      else if (n === 1) r.model('mug', 0.57 * side, 0.846, z, a)
      else r.model('crt', 0.47 * side, 0.839, z, -a, i + 8, [1.05, 1.05, 1.05])
      r.box(side * 0.924, 0.838, z + 0.239, 0.27, 0.004, 0.211, cream, a + 0.031)
    }
  }
  for (const side of [-1, 1]) {
    r.wall(0, 8.636 * side, 10.974, 0.29)
    if (side === -1) luminousWindow(r, 0, -8.478, 9.89)
    else tapeTable(r, 0, 8.12, Math.PI)
    for (let j = -1; j <= 1; j++) {
      const x = side * 4.537,
        z = j * 5.06
      r.wall(x, z, 0.454, 2.924)
      r.model('clock', x - side * 0.253, 2.14, z, -Q * side)
      r.box(x, 1.044, z, 0.49, 0.075, 2.976, ink)
    }
  }
  for (let j = -2; j <= 2; j++) fixture(r, 0, j * 2.16, r.h - 0.388, 0xe1f3ed, 19)
}
export function office(id: string) {
  const n = officeIDs.indexOf(id),
    r = new Room(id, { ...profiles.office }),
    a = r.r
  if (n === 6 || n === 15) r.spec.h = 4.428
  if (n === 7 || n === 12) r.spec.floor = recolor(r.spec.floor, 0x566565)
  if (n === 9 || n === 1) {
    r.spec.daylight = [2.49, 2.94, 3.026]
    r.spec.sky = [0.6, 0.65, 0.81]
    r.spec.sun = [0.37, 0.85, -0.27]
    r.ground(0, 0, 24, 24)
    skylight(r, 0.127, -2.194, 3.59, 7.21, r.spec.top, cream, 1.25)
  } else r.slab()
  r.rim(3, 2.694)
  if ([1, 5, 9].includes(n)) conference(r, n)
  else if ([3, 4, 6, 15].includes(n)) {
    for (let i = -2; i <= 2; i++) {
      const x = i * 4.13
      for (const s of [-1, 1]) {
        const z = 5.2 * s
        r.wall(x, z, 0.36, 6.31)
        for (let j = -3; j <= 3; j++) {
          const kind = n === 6 ? 'shelf' : n === 3 ? 'file' : n === 15 ? 'locker' : 'bookcase'
          if (n === 6 && j % 2 !== 0) continue
          if (n === 4 && (j === -3 || j === 3 || j % 2 !== 0)) continue
          const dx = n === 4 ? 0.47 : 0.514
          prop(r, kind, x + dx, z + j * (n === 6 ? 0.868 : n === 4 ? 0.687 : 0.701), Q, 0, a.int(64))
          if (n === 15 && j % 2 === 0) r.model('locker', x + dx, 1.951, z + j * 0.701, Q)
        }
      }
    }
    if (n === 3 || n === 4) tapeTable(r, -1.39, -0.468, 0.03)
    if (n === 6) r.model('clock', -0.12, 1.79, -1.951, 0)
    if (n === 15) landing(r, -1, -0.47)
    conduitCopy(r)
  } else if (n === 7 || n === 13 || n === 14) {
    for (let j = -1; j <= 1; j++) {
      const z = 6.41 * j
      r.wall(-4.736, z, 0.416, 4.631)
      luminousWindow(r, -4.516, z, 4.151, Q)
      r.wall(5.14, z, 0.618, 4.14)
      if (n === 13) {
        prop(r, 'sofa', -3.392, z, Q)
        prop(r, 'table', -1.691, z, Q)
        prop(r, 'lamp', -3.533, z - 1.59, 0.673)
        prop(r, 'chair', 3.008, z, -Q)
        r.model('clock', 4.759, 2.124, z, -Q)
      } else {
        for (let i = -1; i <= 1; i++) {
          if (n === 7) prop(r, 'fan', -3.361 + i * 0.884, z - 0.47 * i, a() * TAU)
          else prop(r, 'vendor', 4.24, z + i * 1.16, -Q)
        }
        if (n === 14) {
          prop(r, 'table', 0.33, z)
          prop(r, 'chair', 0.33, z + 1.12, Math.PI)
        }
      }
      prop(r, j === 1 ? 'plant' : 'bin', 6.98, z, 0.08)
    }
    if (n === 14) tapeTable(r, 7.79, -2.438, -0.12)
    if (n === 13) payphone(r, 4.36, 1.07, -Q)
  } else {
    const m = a.pick([fabric, cloth(0x6c7684), cloth(0x868374), cloth(0x927469)])
    const h = a.range(1.38, 1.82)
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const x = i * 6.58,
          z = j * 6.37
        if (i === 0 && j === 0) continue
        if (a() < (n === 0 ? 0.039 : 0.148)) {
          r.wall(x, z, 0.916, 0.94)
          continue
        }
        const yaw = n === 11 || n === 2 ? (i % 2 ? Q : 0) : Q * a.int(4)
        const t = local(x, z, yaw)
        partition(r, x, z, 4.249, h, yaw, m)
        for (const s of [-1, 1]) {
          const [px, , pz] = t(0, 0, s * 1.007)
          partition(r, px, pz, 1.979, h, yaw + Q, m)
          if (n === 12) {
            for (const q of [-1, 1]) {
              const [tx, , tz] = t(q * 0.978, 0, s * 0.596)
              prop(r, 'desk', tx, tz, yaw)
              for (let k = -1; k <= 1; k++)
                r.model('phone', ...t(q * 0.978 + k * 0.415, 0.772, s * 0.676), yaw + k * 0.11)
            }
          } else if (n === 10 || n === 2) {
            const [cx, , cz] = t(s * 1.169, 0, s * 0.681)
            prop(r, n === 2 ? 'file' : 'plant', cx, cz, yaw)
          } else {
            const [dx, , dz] = t(s * 1.009, 0, s * 0.547)
            workstation(r, dx, dz, yaw + (s === 1 ? 0 : Math.PI))
            if (n === 11) {
              const [fx, , fz] = t(-s * 1.009, 0, s * 0.517)
              prop(r, 'file', fx, fz, yaw + (s === 1 ? 0 : Math.PI))
            }
          }
        }
      }
    if (n === 0 || n === 12 || n === 8) tapeTable(r, 0, -0.49)
    else if (n === 2) payphone(r, 0, 0)
    else if (n === 10) landing(r, 0, -0.64)
    else {
      chairStack(r, 0, 0, 21)
      droppedPanel(r, 0, 0.13)
    }
  }
  if (![1, 5, 9].includes(n))
    fluorescents(r, 4.8, n === 7 ? 0xb3d2e7 : 0xe0f1f8, n === 7 ? 9 : 16, 0.32, 0.19)
  else for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) r.lamp(7.43 * s, i * 4.31, 12, 0xf5eaca)
  vent(r, 1.2, -1.5)
  if (n % 3 === 0) droppedPanel(r, -2.4, 2.7)
  sockets(r)
  return r
}
function conduitCopy(r: Room) {
  for (let i = -2; i <= 2; i++) {
    const x = i * 4.189
    r.model('carton', x, 0.004, 0.252, 0.067)
    r.shade(x, 0.25, 0.493, 0.419, 0.68)
    r.block(x, 0.25, 0.53, 0.462, 0, 0.4, 0.067)
    r.scatter(x, 0.23, 1.292, 117, 1)
    r.model('carton', x, 0.394, 0.252, -0.06)
  }
}
export function chandelier(r: Room, x: number, z: number, y: number, size = 1) {
  r.tube([x, y + 0.13, z], [x, r.h, z], 0.018, brass)
  r.tube([x, y - 0.14, z], [x, y + 0.4, z], 0.09, gilt, 12, 0.048)
  for (let j = 0; j < 9; j++) {
    const a = (TAU * j) / 9,
      t = local(x, z, a)
    r.tube(t(0, y, 0), t(0, y - 0.16, 0.402 * size), 0.019, gilt, 8)
    r.tube(t(0, y - 0.16, 0.402 * size), t(0, y + 0.051, 0.612 * size), 0.019, brass, 8)
    r.tube(t(0, y + 0.025, 0.612 * size), t(0, y + 0.11, 0.612 * size), 0.093, gilt, 10, 0.047)
    r.tube(
      t(0, y + 0.11, 0.612 * size),
      t(0, y + 0.294, 0.612 * size),
      0.082,
      light(0xffc876, 7.6, 0),
      9,
      0.037,
    )
    r.tube(t(0, y - 0.16, 0.402 * size), t(0, y - 0.343, 0.402 * size), 0.027, steelPipe, 6, 0.002)
  }
  r.area([x, y - 0.227, z], [size * 1.372, 0, 0], [0, 0, size * 1.372], 0xffc17c, 15.77, false)
  r.area([x, y + 0.32, z], [size * 0.95, 0, 0], [0, 0, -0.95 * size], 0xffc077, 9.7, false)
}
function hotelWall(r: Room, x: number, z: number, w: number, a = 0) {
  r.wall(x, z, w, 0.267, r.spec.wall, a)
  const t = local(x, z, a)
  for (const [y, h, m] of [
    [0.551, 0.914, mahogany],
    [1.061, 0.126, walnut],
    [1.145, 0.026, brass],
    [r.h - 0.251, 0.35, walnut],
    [r.h - 0.445, 0.039, gilt],
  ] as [number, number, Finish][]) {
    r.box(x, y, z, w + 0.026, h, 0.295, m, a)
  }
  for (let j = -1; j <= 1; j++) r.box(...t(j * w * 0.354, 0.53, 0), 0.057, 0.906, 0.343, walnut, a)
}
export function hotelDoor(r: Room, x: number, z: number, a: number, number: number, wrong = false) {
  const t = local(x, z, a)
  r.box(...t(0, 1.22, 0), 1.257, 2.44, 0.083, walnut, a)
  r.box(...t(0, 1.17, 0.058), 1.068, 2.34, 0.082, mahogany, a)
  for (const s of [-1, 1]) {
    r.box(...t(0.591 * s, 1.248, 0.057), 0.115, 2.494, 0.131, walnut, a)
    r.box(...t(0.518 * s, 1.226, 0.115), 0.025, 2.447, 0.017, brass, a)
    for (const y of [0.631, 1.726]) {
      r.box(...t(s * 0.226, y, 0.113), 0.357, 0.749, 0.023, walnut, a)
      r.box(...t(s * 0.226, y, 0.133), 0.32, 0.718, 0.024, mahogany, a)
    }
  }
  r.box(...t(0, 2.41, 0.066), 1.267, 0.164, 0.125, walnut, a)
  r.box(...t(0, 1.72, 0.173), 0.411, 0.217, 0.057, gilt, a)
  r.sign(String(number), ...t(0, 1.72, 0.205), 0.366, 0.164, a, 0.06)
  r.box(...t(0.382, 1.091, 0.139), 0.074, 0.218, 0.067, brass, a)
  r.tube(t(0.384, 1.103, 0.153), t(0.384, 1.103, 0.244), 0.043, gilt, 10, 0.052)
  if (wrong) {
    r.box(...t(0, 0.021, 0.101), 1.011, 0.04, 0.068, light(0xfdd78d, 3.04, 0), a)
    r.area(t(0, 0.074, 0.197), rot([1, 0, 0], a), [0, 0.112, 0], 0xffd692, 8, false)
  }
}
export function sconce(r: Room, x: number, z: number, a: number) {
  const t = local(x, z, a)
  r.box(...t(0, 1.932, 0), 0.152, 0.416, 0.065, gilt, a)
  r.tube(t(0, 1.839, 0), t(0, 1.839, 0.219), 0.025, gilt)
  r.tube(t(0, 1.871, 0.203), t(0, 2.205, 0.203), 0.153, light(0xffbd68, 4.738, 0), 12, 0.091)
  r.area(t(0, 1.951, 0.259), rot([0.426, 0, 0], a), [0, 0.423, 0], 0xffb462, 9.1, false)
}
export function hotel(id: string) {
  const n = hotelIDs.indexOf(id),
    r = new Room(id, { ...profiles.hotel })
  if ([0, 2, 9].includes(n)) r.spec.h = 7.8
  if ([2, 6, 9, 10].includes(n)) r.spec.floor = material(0x975837, 'woodfloor', 2.47, 0.361, 0.27, 0, 0, 0.12)
  r.slab()
  r.rim(3, 2.768)
  if ([0, 2, 9].includes(n)) {
    for (const side of [-1, 1]) {
      const x = side * 6.812
      colonnade(r, x, 0, 4.3, 4, 0.841, 1.126, 2.041, 1.346, Q, marble, 3.56)
      r.mass(x + side * 1.611, 3.733, 0, 4.411, 0.346, 17.976, mahogany, 0, 63, true)
      rail(r, [x - side * 0.5, 3.92, -8.911], [x - side * 0.5, 3.92, 8.911], 0.917, 19, gilt)
      for (let i = -2; i <= 2; i++) {
        r.wall(x, 4.3 * i, 0.617, 0.634, marble, 0, r.h - 3.896, 3.896)
        r.box(x, 4.217, 4.3 * i, 0.789, 0.673, 0.812, gilt)
        const z = i * 4.15
        hotelWall(r, 10.37 * side, z, 3.35, Q)
        hotelDoor(r, 10.17 * side, z, -Q * side, 307 + Math.abs(i), i === 1)
      }
      for (let i = -1; i <= 1; i++) chandelier(r, side * 3.05, i * 6.45, 5.03, 1.22)
      prop(r, 'plant', side * 5.73, -6.48, 0, 0, 16, 1.9)
    }
    if (n === 2 || n === 0) {
      stepsWithRails(r, -3.87, 5.421, 2.743, 23, 3.906, 8.086, marble, 0)
      r.mass(-4.385, 3.721, -4.746, 4.1, 0.37, 4.172, marble, 0, 63, true)
      prop(r, 'piano', 2.45, 1.319, -0.871)
      prop(r, 'stool', 1.41, 2.008, -0.871)
      if (n === 0) tapeTable(r, -0.721, -4.576)
      else landing(r, 0, -8.29)
    } else {
      for (let i = 0; i < 24; i++) {
        const a = (i * TAU) / 24
        prop(r, 'chair', Math.sin(a) * 4.092, Math.cos(a) * 4.092, a + Math.PI, 0, i % 6)
      }
      chandelier(r, 0, 0, 1.34, 1.64)
    }
  } else if ([1, 4, 7, 10, 13].includes(n)) {
    for (const s of [-1, 1]) {
      for (const j of [-1, 0, 1]) {
        const z = j * 6.812
        hotelWall(r, s * 6.091, z, 4.227, Q)
        sconce(r, s * 5.913, z, -s * Q)
        if (j !== 0 || n !== 7) prop(r, j === 0 ? 'piano' : 'sofa', s * 4.994, z, -s * Q)
        else prop(r, 'gurney', s * 4.838, z, -s * Q)
        prop(r, 'lamp', s * 4.822, z + 1.68)
        prop(r, 'plant', s * 8.114, z, 0.191)
      }
    }
    r.mass(0, 0.543, -2.817, 5.8, 1.086, 0.941, mahogany)
    r.box(0, 1.145, -2.817, 6.005, 0.127, 1.03, marble, 0, true, true)
    r.box(0, 0.916, -2.817, 5.84, 0.053, 0.961, gilt)
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.608
      r.box(x, 0.502, -2.339, 0.471, 0.601, 0.053, walnut)
      r.box(x, 0.505, -2.305, 0.417, 0.541, 0.043, mahogany)
      if (n === 4 || i === 2) r.model('phone', x, 1.212, -2.671, i * 0.059)
    }
    r.sign('RECEPTION', 0, 0.549, -2.266, 1.971, 0.303, 0, 0.19)
    hotelWall(r, 0, -5.97, 6.53)
    for (let j = -2; j <= 2; j++) {
      if (n === 4) {
        for (let k = 0; k < 3; k++) r.model('clock', 1.106 * j, 1.47 + k * 0.826, -5.695, 0)
      } else r.model('clock', 1.106 * j, 2.341, -5.695, 0)
    }
    chandelier(r, 0, 0.29, 3.016, 1.14)
    chandelier(r, 0, 7.568, 3.246)
    if (n === 13 || n === 10) tapeTable(r, 0, 5.194, 0.092)
    else if (n === 1) payphone(r, 3.561, -4.322)
    else landing(r, 0, 6.871, Math.PI)
    if (n === 7) for (let j = -1; j <= 1; j++) prop(r, 'cart', j * 1.96, 3.427, -0.36)
  } else {
    const bedrooms = n === 3 || n === 5 || n === 11 || n === 12
    for (const s of [-1, 1]) {
      const x = s * (bedrooms ? 2.876 : 2.121)
      for (let j = -2; j <= 2; j++) {
        const z = j * 4.268
        hotelWall(r, x, z, 3.031, Q)
        hotelDoor(r, x - 0.19 * s, z - 0.379, -s * Q, n === 12 ? 418 : 438 + j * 2 + s, n === 12 || j === 1)
        sconce(r, x - 0.196 * s, z + 0.858, -s * Q)
        if (bedrooms) {
          prop(r, 'bed', x + s * 1.525, z, s * Q)
          if (n === 5) r.model('clock', x + s * 0.307, 1.684, z, s * Q)
          if (j % 2) prop(r, 'cabinet', x + s * 4.868, z, -s * Q)
        } else {
          prop(r, n === 8 ? 'washer' : 'bookcase', x + s * 0.73, z, s * Q)
          if (n === 8) prop(r, 'cart', x + s * 3.439, z + 0.451, 0)
        }
      }
      for (const j of [-1, 0, 1]) chandelier(r, s * 7.69, j * 7.33, 3.091, 0.68)
    }
    for (let i = -2; i <= 2; i++) chandelier(r, 0, i * 4.249, 3.244, 0.771)
    if (n === 6 || n === 3 || n === 11) tapeTable(r, -0.94, -4.764, 0.18)
    else if (n === 15) chairStack(r, 0, 0, 31, r.h)
    else prop(r, n === 8 ? 'cart' : 'stool', 0, 1.605, -0.34)
  }
  return r
}
