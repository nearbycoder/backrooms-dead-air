import { Room, place } from './room'
import { sites, siteIndex } from './sites'
import { profiles } from './profiles'
import { Q, TAU, rot, type V } from './math'
import {
  type Finish,
  material,
  steel,
  steelPipe,
  concrete,
  ivory,
  marble,
  tarnish,
  light,
  paint,
  brass,
  plaster,
  wood,
  dark,
  black,
  stone,
  cloth,
  recolor,
  STYLE,
  paper,
  trim,
} from './surfaces'
import { local, stepsWithRails, fixture, beam, rail, arch, skylight } from './architecture'
import { prop, tapeTable, payphone, landing } from './details'

const white = paint(0xd4c883),
  amber = paint(0xeaa93b),
  red = paint(0xa63013),
  algae = paint(0x234945),
  tile = recolor(ivory, 0xc2d2ce)
const cable = steel(0x221b14),
  oxidized = material(0x7c4127, 'iron', 1.15, 0.56, 0.41, 0, 0.38)
type Part = { r: Room; col: number; row: number; center: boolean; edges: number; corner: boolean }
function wallEach(p: Part, fn: (t: ReturnType<typeof local>, yaw: number) => void) {
  for (let side = 0; side < 4; side++) {
    if (!(p.edges & (1 << side))) continue
    const a = side * Q
    const [x, , z] = rot([0, 0, -11.74], a)
    fn(local(x, z, a), a)
  }
}
function ceiling(r: Room) {
  r.ground(0, 0, 24, 24, r.spec.top, r.h, true)
}
function stair(r: Room, m: Finish, h = 3.32) {
  const x = -5.874
  stepsWithRails(r, x, 5.472, 2.72, 20, h, 6.744, m)
  r.mass(x, h - 0.169, -3.268, 3.012, 0.338, 4.02, m, 0, 63, true)
  for (const dx of [-1.382, 1.382]) {
    rail(r, [x + dx, h, -1.321], [x + dx, h, -5.221], 0.893, 4)
    r.wall(x + dx, -4.778, 0.187, 0.187, m, 0, h - 0.32)
  }
  rail(r, [x - 1.395, h, -5.221], [x + 1.395, h, -5.221], 0.893, 3)
  prop(r, 'chair', x, -4.212, 0.114, h)
}
function chain(r: Room, x: number, z: number, y: number) {
  for (let i = 0; i < 3; i++) {
    const k = i * 0.149 - 0.15
    r.wire([x + k, r.h, z], [x + k * 2, y, z + 0.48], 0.819 + i * 0.515, 0.016, dark)
  }
}
function inversion(p: Part) {
  const { r, col, row, center, corner } = p
  ceiling(r)
  const yellow = recolor(paper, 0xc8ae68)
  for (const s of [-1, 1]) {
    for (const j of [-1, 1]) {
      const x = s * 8.79,
        z = j * 8.79
      r.wall(x, z, 1.13, 1.13)
      for (let k = 0; k < 4; k++) r.box(x, 3.06 + k * 3.73, z, 1.34, 0.183, 1.34, trim)
      if (!center) r.lamp(x - s * 1.46, z, 36, 0xffeea5, 3.614)
    }
  }
  for (let i = -1; i <= 1; i++) {
    const a = Q * ((row + col + 2) % 2)
    const t = local(0, 0, a)
    const span = i === 0 ? 8.08 : 4.7
    const dx = i * 8.1
    r.box(...t(dx, r.h - 1.46, 0), span, 2.92, 15.7, yellow, a, true, true)
    r.box(...t(dx, r.h - 2.93, 0), span + 0.13, 0.152, 15.82, trim, a)
    for (let j = -2; j <= 2; j++) {
      const [x, , z] = t(dx, r.h, j * 3.38)
      r.lamp(x, z, 61, 0xffe8aa, r.h - 3.06, a, 2.48, 0.857)
      if (!corner && i !== 0)
        r.model('officechair', x + 0.63, r.h - 3.053, z + 0.64, r.r() * TAU, j + 4, [1.4, 1.4, 1.4], Math.PI)
    }
  }
  if (center) {
    stair(r, yellow)
    for (let i = 0; i < 5; i++) {
      const angle = (i * TAU) / 5,
        x = Math.sin(angle) * 4.17,
        z = Math.cos(angle) * 4.17
      const h = 3.14 + i * 1.48
      r.wall(x, z, 0.83, 0.91, paper, angle, h)
      r.model('desk', x, h, z, angle)
      r.model('chair', x, h + 0.8, z, angle, 4, [1, 1, 1], -0.176)
      r.wire([x + 0.36, h + 0.83, z], [x, r.h - 2.891, z - 0.12], 0.66, 0.025)
    }
    for (let i = 0; i < 42; i++) {
      const yaw = i * 0.815,
        rad = 1.28 + 0.204 * sin(i)
      const y = 4.99 + i * 0.192
      r.model('chair', rad * Math.sin(yaw), y, rad * Math.cos(yaw), yaw, i, [1, 1, 1], i * 0.42, i * 0.123)
    }
    r.lamp(0, 0, 49, 0xffefab, 4.294, 0.218, 4.32, 2.13)
    r.scatter(0, 0, 6.27, 840, 1)
  } else if (corner) {
    for (let i = -1; i <= 1; i++) {
      const x = i * 4.44,
        z = col * 1.1
      r.wall(x, z, 1.219, 8.026, yellow, 0, 3.37 + i * 0.106)
      r.model('lamp', x, 3.37 + i * 0.106, z, 0)
      r.lamp(x + 1.605, z, 36, 0xffdaa1, 2.919)
    }
    if (col !== row) tapeTable(r, 2.434, 6.918, -0.289)
  } else {
    for (let i = -2; i <= 2; i++) {
      const a = col === 0 ? Q : 0,
        t = local(0, 0, a)
      const h = 3.1 + i * 0.246
      r.wall(t(i * 3.878, 0, -3.47)[0], t(i * 3.878, 0, -3.47)[2], 1.34, 0.78, yellow, a, h)
      r.box(...t(i * 3.878, h - 0.061, -3.47), 1.38, 0.107, 0.83, trim, a)
      const [x, , z] = t(i * 3.878, h, 1.943)
      fixture(r, x, z, h + 1.013, 0xffedb2, 55, a)
    }
    prop(r, 'sofa', 2.14, 3.715, 0.36)
    if (col < 0) payphone(r, -3.28, 0.93, 0.36)
  }
  wallEach(p, (t, a) => {
    for (let i = -2; i <= 2; i++)
      for (let j = 0; j < 3; j++) {
        r.box(...t(i * 4.308, 5.96 + j * 3.44, 0.073), 3.3, 2.68, 0.161, wood, a)
        r.box(...t(i * 4.308, 5.28 + j * 3.44, 0.18), 1.22, 0.071, 0.031, light(0xffe6b2, 2.7, 0), a)
      }
  })
}
const { sin, cos } = Math
function flyover(p: Part) {
  const { r, center, col, row } = p
  ceiling(r)
  const road = material(0x4e4a45, 'road', 4.851, 0.813, 0.69)
  for (const s of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      const z = i * 4.8
      r.box(s * 7.582, 0.008, z, 5.661, 0.016, 0.106, white)
      if (!center && i < 2 && r.r() < 0.36) prop(r, 'car', s * 7.891, z + 2.4, -s * Q)
      if (i % 2 === 0) {
        r.wall(s * 4.611, z, 1.007, 1.103, concrete)
        r.box(s * 4.611, 1.167, z, 1.047, 0.457, 1.134, amber)
        r.box(s * 4.611, 1.541, z, 1.049, 0.094, 1.138, dark)
        r.lamp(s * 3.63, z, 43, 0xffb575, 4.522, Q, 2.612, 0.412)
      }
    }
    for (let i = -2; i <= 2; i++) r.box(s * 0.234, 0.011, i * 4.8, 0.111, 0.023, 2.892, amber)
  }
  for (let level = 0; level < 2; level++) {
    const h = 5.348 + level * 4.21,
      a = level * Q
    r.box(0, h, 0, 10.446, 0.834, 24, concrete, a, true, true)
    r.box(0, h + 0.43, 0, 9.68, 0.034, 24, road, a)
    for (const s of [-1, 1]) {
      r.box(...rot([s * 4.937, h + 0.801, 0], a), 0.306, 0.904, 24, concrete, a)
      r.box(...rot([s * 0.226, h + 0.47, 0], a), 0.104, 0.024, 24, amber, a)
      r.box(
        ...rot([s * 4.644, h + 0.639, 0], a),
        0.073,
        0.075,
        24,
        light(level ? 0xff2d13 : 0xffb563, 2.4, 0),
        a,
      )
      for (let i = -1; i <= 1; i++) {
        const dest = rot([s * 2.44, h + 0.47, i * 6.782 + 0.391], a)
        r.model('car', ...dest, a + (s === 1 ? Math.PI : 0))
        r.box(
          ...rot([s * 2.44, h + 1.04, i * 6.782 + 0.391 + s * 2.185], a),
          1.248,
          0.127,
          0.069,
          light(0xff1320, 2.85, 0),
          a,
        )
      }
    }
    for (let i = -2; i <= 2; i++) {
      const [x, , z] = rot([0.01, 0, i * 4.8], a)
      r.box(x, h - 0.653, z, 10.724, 0.49, 0.614, concrete, a)
      r.lamp(x, z, 32, level ? 0x61d7f9 : 0xffe4bd, h - 1.021, a, 2.118, 0.428)
    }
  }
  if (center) {
    for (let i = 0; i < 7; i++)
      r.model('car', i * 1.09 - 3.26, 3.91, -4.36, Q, i + 3, [0.75, 0.73, 0.75], Math.PI)
    for (let i = -4; i <= 4; i++) prop(r, 'cone', i * 0.783, 4.177 + 0.235 * i)
    r.area([0, 0.71, -4.721], [4, 0, 0], [0, 1.42, 0], 0xf22b11, 7.145, false)
  } else if (col === 1 && row === 0) landing(r, 0, -5.041)
  else if (col === -1 && row !== 0) tapeTable(r, 0.151, 4.718)
  else {
    for (let i = -1; i <= 1; i++)
      prop(r, 'cart', i * 0.991, i * 0.282, Math.PI * 0.5 + r.r.range(-0.1, 0.103))
  }
  wallEach(p, (t, a) => {
    r.box(...t(0, 4.05, 0.141), 11.414, 1.587, 0.193, algae, a)
    r.sign('PARKING   →', ...t(0, 4.05, 0.263), 6.238, 1.053, a, 0.36)
  })
}
export function landmark(id: string) {
  const index = siteIndex.get(id)!
  const row = Math.floor((index % 9) / 3) - 1,
    col = (index % 3) - 1,
    k = Math.floor(index / 9)
  const loc = sites[k],
    base = profiles[loc.zone]
  const spec = {
    ...base,
    h: loc.h,
    name: loc.title,
    fog: 0.026,
    water: loc.zone === 'pool' ? 0.186 : undefined,
  }
  const r = new Room(id, spec)
  r.landmark = k
  const center = row === 0 && col === 0,
    corner = row !== 0 && col !== 0
  const edges = (row === -1 ? 1 : row === 1 ? 4 : 0) | (col === -1 ? 2 : col === 1 ? 8 : 0)
  r.rim(3, 2.694, spec.wall, -1, edges)
  r.ground(0, 0, 24, 24, spec.floor)
  const p = { r, col, row, center, edges, corner }
  const build = [inversion, flyover, boiler, exchange, court, cathedral, showing, stillwater]
  if (build[k]) build[k](p)
  if (center) {
    // A luminous, open-reel recorder at the heart of the landmark.
    r.mass(0, 0.439, 0, 1.41, 0.878, 1.11, tarnish)
    r.box(0, 0.931, 0, 1.48, 0.106, 1.19, black)
    r.area([0, 1.56, -0.27], [1.11, 0, 0], [0, 0.23, 0], 0xff9823, 4.223, false)
    r.box(0, 0.683, 0.572, 1.217, 0.027, 0.043, light(0xff7710, 3.28, 0))
    r.shade(0, 0, 1.4, 1.235, 0.67)
    r.reels.push(place(0, 0, 0.988))
  }
  return r
}

function ironRing(r: Room, x: number, h: number, z: number, rad: number, thick: number, m: Finish, n = 24) {
  const point = (i: number): V => [x + Math.sin((i * TAU) / n) * rad, h, z + Math.cos((i * TAU) / n) * rad]
  for (let j = 0; j < n; j++) r.tube(point(j), point(j + 1), thick, m, 8)
}
function boiler(p: Part) {
  const { r, col, row, center } = p
  ceiling(r)
  const m = material(0x3d3430, 'iron', 1.71, 0.517, 0.48, 0, 0.392)
  for (let i = -2; i <= 2; i++) {
    const x = i * 4.8
    r.box(x, r.h - 0.512, 0, 0.461, 1.024, 24, m, 0, true, true)
    for (const j of [-1, 1]) {
      const z = j * 6.43
      r.tube([x - 2.4, 9.126, z], [x + 2.4, 9.126, z], 0.414, oxidized, 12)
      r.tube([x, 9.126, z], [x, 16.417, z], 0.211, m, 9)
      r.tube([x - 0.16, 9.126, z], [x + 0.16, 9.126, z], 0.518, m, 13)
      r.tube([x - 0.149, 9.126, z], [x + 0.149, 9.126, z], 0.525, oxidized, 13)
    }
    r.tube([x, 16.47, -12], [x, 16.47, 12], 0.913, m, 12)
    if (i % 2 === 0) r.lamp(x, 6.31, 76, 0xff894d, 8.64)
  }
  if (center) {
    const core = light(0xff3605, 5.534, 0)
    r.tube([0, 5.21, 0], [0, 19.91, 0], 3.098, m, 32, 4.55)
    r.tube([0, 4.914, 0], [0, 5.87, 0], 2.92, core, 32, 3.03)
    for (let k = 0; k < 4; k++)
      ironRing(r, 0, 5.48 + k * 2.341, 0, 3.27 + k * 0.264, 0.21, k % 2 ? tarnish : oxidized, 24)
    for (let j = 0; j < 24; j++) {
      const a = (j * TAU) / 24
      const k = (d: number, y: number): V => [d * Math.cos(a), y, d * Math.sin(a)]
      r.tube(k(3.25, 5.001), k(4.13, 13.4), 0.239, m, 8)
      r.tube(k(3.25, 5.001), k(2.25, 4.275), 0.208, cable, 8)
      if (j % 4 === 0) {
        const [x, , z] = k(2.48, 4.518)
        r.leaks.push(place(x, z, 4.517))
      }
    }
    r.area([0, 4.81, 0], [5.2, 0, 0], [0, 0, 5.2], 0xff3307, 10.523)
    r.scatter(0, 0, 5.94, 895, 0)
  } else {
    const a = (Math.PI * (col + 1)) / 2
    const t = local(0, 0, a)
    for (const j of [-1, 1]) {
      const [x, , z] = t(j * 4.224, 0, -2.493)
      const h = 12.86 + r.r() * 2.853
      r.tube([x, 0, z], [x, h, z], 2.093, j === 1 ? oxidized : m, 24)
      r.block(x, z, 4.014, 4.014, 0, h)
      r.shade(x, z, 3.62, 3.62)
      r.tube([x, h, z], [x, h + 0.739, z], 2.093, m, 24, 0.21)
      for (let i = 0; i < 5; i++)
        r.tube([x, 0.324 + i * 2.88, z], [x, 0.596 + i * 2.88, z], 2.157, i === 1 ? amber : steelPipe, 18)
      for (let i = -3; i <= 3; i++) {
        const v = i * 0.43 + Math.PI * j
        const pos = (y: number): V => [x + 2.35 * sin(v), y, z + 2.35 * cos(v)]
        r.tube(pos(0.107), pos(11.736), 0.128, i % 2 ? oxidized : steelPipe, 8)
      }
      r.lamp(x, z + 2.925, 29, 0xfaa677, 4.811)
    }
    if (col > 0 && row === 0) payphone(r, -1.03, 4.82)
    else if (row < 0 && col !== 0) tapeTable(r, -1.01, 5.98)
    else prop(r, 'gurney', 1.1, 6.315, 0.122)
  }
  for (const i of [-1, 1]) {
    r.wall(i * 8.481, -8.311, 0.923, 1.375, m)
    fixture(r, i * 6.413, -5.718, 4.883, 0xffbd74, 66, Q)
    r.leaks.push(place(i * 4.8, 6.43, 8.83))
  }
}
function exchange(p: Part) {
  const { r, center, row, col, corner } = p
  ceiling(r)
  r.spec.fog = 0.032
  const steelGreen = steel(0x59716b, 0.464)
  for (let i = -1; i <= 1; i++) {
    r.box(0, r.h - 0.461, i * 7.215, 24, 0.922, 0.93, concrete, 0, true, true)
    r.lamp(0, i * 7.215, 83, 0xe7ffef, r.h - 1.028, 0, 11.47, 1.47)
    for (let k = -1; k <= 1; k++)
      if (i || k) {
        const x = k * 7.861,
          z = i * 7.381
        if ((i === 0 || k === 0) && center) continue
        r.wall(x, z, 1.144, 0.828, recolor(plaster, 0x8b987b))
        for (let h = 1; h < 4; h++) r.box(x, h * 3.212, z, 1.344, 0.336, 1.028, steelGreen)
        r.lamp(x + 0.795, z, 36, 0xdeffec, 3.671, Q, 2.475, 0.576)
      }
  }
  if (center) {
    for (let i = 0; i < 44; i++) {
      const a = i * 0.412,
        x = sin(a) * 4.824,
        z = cos(a) * 4.824,
        y = 1.784 + i * 0.253
      r.model(i % 3 ? 'desk' : 'officechair', x, y, z, a, i, [1, 1, 1], i * 0.087, -0.148)
      if (i % 5 === 0) r.model('phone', x, y + 0.843, z, a + 0.135, i)
      if (i % 4 === 0) r.wire([x, y + 0.711, z], [x + 0.92, r.h, z - 0.21], 1.067, 0.015, cable)
    }
    for (let j = 0; j < 285; j++) {
      const t = r.r() * TAU,
        y = r.r() * 14,
        range = 1.924 + y * 0.071 + r.r()
      r.rect(
        [Math.cos(t) * range, y, Math.sin(t) * range],
        rot([0.21, r.r.range(-0.054, 0.23), 0.02], t),
        [0.07, 0.166, 0.248],
        { ...(j % 6 ? plaster : white), style: STYLE.pages },
        false,
        false,
      )
    }
    for (let i = 0; i < 5; i++) r.scatter(r.r.range(-4, 4), r.r.range(-4, 4), 3.42, 570, 1)
  } else {
    const a = row !== 0 ? 0 : Q,
      t = local(0, 0, a)
    for (let i = -2; i <= 2; i++) {
      const x = i * 3.011
      const h = (i + 3) % 3 === 1 ? 7 : 4
      for (let j = 0; j < h; j++) r.model('file', ...t(x, j * 1.438, -1.08), a)
      const [px, , pz] = t(x, 0, -1.08)
      r.block(px, pz, 0.55, 0.652, 0, h * 1.438, a)
      r.shade(px, pz, 0.697, 0.61)
      r.model('clock', ...t(x, 2.737, -0.74), a)
    }
    if (corner) {
      for (let j = -2; j <= 2; j++) {
        const x = j * 2.671
        prop(r, 'desk', x, 3.108, 0)
        r.model('crt', x, 0.772, 3.15, 0)
        prop(r, 'officechair', x, 4.096, 3.11)
      }
    } else if (!col) tapeTable(r, 1.91, 4.832, 0.26)
    else payphone(r, -2.68, 4.56, 0.1)
  }
  wallEach(p, (t, a) => {
    for (let i = 0; i < 11; i++) {
      const u = i * 1.746 - 8.73
      r.box(...t(u, 8.047, 0.34), 1.708, 9.891, 0.653, steelGreen, a, true, true)
      for (let j = 0; j < 14; j++) {
        const v = 3.584 + j * 0.651,
          d = r.r() < 0.125 ? 0.713 : 0.055
        r.box(...t(u, v, 0.676 + d * 0.5), 1.591, 0.595, d, j % 3 ? steelGreen : steel(0x5f6962, 0.544), a)
        r.box(...t(u, v, 0.721 + d), 0.591, 0.074, 0.089, brass, a)
      }
    }
  })
}
function court(p: Part) {
  const { r, col, row, center, corner } = p
  const wall = recolor(r.spec.wall, 0xb57953),
    gilt = steel(0xc8954b, 0.266)
  const ceilingPanel = material(0x5c3222, 'wood', 3.9, 0.63, 0.26, STYLE.panel)
  r.spec.top = ceilingPanel
  ceiling(r)
  wallEach(p, (t, a) => {
    for (let j = 1; j <= 5; j++) {
      const y = j * 3.46
      r.box(...t(0, y, 0.72), 23.999, 0.39, 1.51, marble, a, true, true)
      r.box(...t(0, y - 0.117, 1.527), 23.999, 0.097, 0.055, brass, a)
      r.box(...t(0, y + 1.112, 1.49), 23.99, 0.09, 0.091, gilt, a)
      for (let i = -15; i <= 15; i++) r.box(...t(i * 0.711, y + 0.544, 1.487), 0.05, 1.156, 0.05, gilt, a)
      for (let i = -2; i <= 2; i++) {
        const u = i * 4.914
        r.box(...t(u, y + 1.421, 0.16), 1.51, 2.526, 0.233, wood, a)
        r.box(...t(u, y + 1.429, 0.296), 1.272, 2.363, 0.072, dark, a)
        const ajar = r.r() < 0.24
        if (ajar) r.box(...t(u, y + 1.43, 0.344), 1.238, 2.337, 0.034, light(0xffc987, 2.224, 0), a)
        r.box(
          ...t(u - (ajar ? 0.232 : 0), y + 1.43, 0.367 + (ajar ? 0.46 : 0)),
          1.24,
          2.343,
          0.046,
          recolor(wood, 0x531e15),
          a + (ajar ? 0.851 : 0),
        )
        r.box(...t(u + 0.968, y + 2.026, 0.294), 0.183, 0.687, 0.191, light(0xfda94f, 3.144, 0), a)
      }
    }
    for (const x of [-7.349, -2.417, 2.417, 7.349]) r.box(...t(x, 11.83, 0.31), 0.51, 17.918, 0.677, wall, a)
  })
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      const x = i * 9.62,
        z = j * 9.62
      r.tube([x, 0, z], [x, r.h, z], 0.715, marble, 18, 0.513)
      r.block(x, z, 1.214, 1.214)
      r.shade(x, z, 1.521, 1.521, 0.72)
      for (let k = 0; k < 6; k++) {
        r.box(x, 0.427 + k * 3.42, z, 1.625, 0.357, 1.625, wood, 0, false, true)
        r.box(x, 0.687 + k * 3.42, z, 1.733, 0.127, 1.733, brass)
      }
      for (let k = 1; k < 4; k++) {
        const y = 3.438 * k + 2.014
        r.lamp(x - i * 1.873, z, y > 12 ? 85 : 40, 0xffc978, y, 0, 2.114, 1.024)
      }
    }
  if (center) {
    for (let j = 0; j < 4; j++) {
      const height = 6.161 + j * 2.57,
        radius = 1.822 + j * 0.872
      ironRing(r, 0, height, 0, radius, 0.126, gilt)
      for (let i = 0; i < 26; i++) {
        const a = (i * TAU) / 26
        const v = (y: number, d = radius): V => [sin(a) * d, y, cos(a) * d]
        r.tube(v(height - 0.278), v(height + 0.427), 0.071, brass, 6)
        r.tube(v(height + 0.427), v(height + 0.917), 0.084, light(0xffbb73, 8.125, 0), 6, 0.041)
        r.tube(v(height), v(height - 0.646 - 0.294 * cos(i * 3.14)), 0.069, marble, 5, 0.012)
        if (i % 2 === 0)
          r.tube(
            v(height),
            v(j === 3 ? r.h : height + 2.57, j === 3 ? 0.315 : radius + 0.872),
            0.036,
            gilt,
            6,
          )
      }
      r.area([0, height - 0.053, 0], [radius * 1.77, 0, 0], [0, 0, radius * 1.77], 0xffc580, 5.747, false)
    }
    for (let k = 0; k < 5; k++) {
      const yaw = k * Q - 1.064,
        t = local(0, 0, yaw),
        y = 3.56 + k * 3.16
      for (let j = 0; j < 16; j++) {
        r.box(...t(6.72, y + j * 0.199, -5.28 + j * 0.731), 2.85, 0.277, 0.773, marble, yaw, false, true)
        r.box(...t(6.72, y + 0.145 + j * 0.199, -5.28 + j * 0.731), 1.53, 0.019, 0.746, cloth(0x842b20), yaw)
        r.tube(
          t(8.02, y + 0.082 + j * 0.199, -5.28 + j * 0.731),
          t(8.02, y + 0.923 + j * 0.199, -5.28 + j * 0.731),
          0.053,
          gilt,
        )
      }
      beam(r, t(8.02, y + 0.932, -5.28), t(8.02, y + 3.921, 5.68), 0.127, 0.118, wood)
    }
    r.scatter(2.73, 1.61, 3.84, 643, 1)
  } else if (corner) {
    stair(r, marble, 3.458)
    r.model('piano', 0.47, 4.71, 4.366, 0.146, 4, [1.52, 1.52, 1.52], Math.PI)
    chain(r, 0.45, 4.433, 4.246)
    if (col === row) tapeTable(r, 2.12, -0.545, 0.151)
  } else {
    const a = col === 0 ? 0 : Q
    for (let i = -1; i <= 1; i++) {
      const [x, , z] = rot([i * 4.72, 0, 1.011], a)
      prop(r, 'sofa', x, z, a)
      prop(r, 'lamp', x + 1.52, z - 1.418, a)
    }
    if (row < 0) payphone(r, 1.04, 7.32, 0.31)
    if (row > 0) landing(r, -0.618, 6.164)
  }
  r.lamp(0, 0, 94, 0xffdaa4, r.h - 0.071, 0, 6.22, 3.17)
}
function cathedral(p: Part) {
  const { r, row, col, center, corner } = p
  r.spec.sky = [0.87, 1.033, 1.11]
  r.spec.sun = [-0.161, 0.962, 0.178]
  r.spec.daylight = [4.771, 4.827, 4.318]
  r.spec.fog = 0.031
  const glaze = recolor(tile, 0xc7d9d5),
    aqua = recolor(tile, 0x418892)
  skylight(
    r,
    0,
    0,
    center ? 17.72 : 11.09,
    center ? 17.72 : 11.09,
    recolor(plaster, 0xbed0d1),
    steelPipe,
    2.57,
    center || corner,
  )
  const pillar = (x: number, z: number) => {
    r.wall(x, z, 1.676, 1.676, glaze, 0, 9.377, 0, null)
    for (const y of [0.137, 0.516, 4.311, 8.783, 9.193]) r.box(x, y, z, 1.816, 0.131, 1.816, aqua)
  }
  for (const s of [-1, 1]) {
    for (const a of [0, Q]) {
      const t = local(0, 0, a)
      const x = t(0, 0, s * 8.491)[0],
        z = t(0, 0, s * 8.491)[2]
      arch(r, x, z, 7.676, 6.78, 6.24, 1.661, a, glaze, r.h, 22)
      for (let i = 0; i < 2; i++) r.box(...t(0, 13.39 + i * 0.28, s * 8.491), 16.277, 0.087, 1.728, aqua, a)
    }
    for (const j of [-1, 1]) pillar(s * 8.491, j * 8.491)
  }
  if (center) {
    for (let i = 0; i < 24; i++) {
      const a = (i * TAU) / 24,
        x = sin(a) * 4.037,
        z = cos(a) * 4.037
      r.leaks.push(place(x, z, 8.547))
      if (i % 4 === 0) {
        r.tube([x, 8.34, z], [x, r.h, z], 0.086, brass)
        r.tube([x, 8.24, z], [x, 8.55, z], 0.287, brass, 16, 0.041)
        r.floats.push(place(x * 1.343, z * 1.343, 0.201, a))
      }
    }
    ironRing(r, 0, 8.559, 0, 4.037, 0.132, brass, 36)
  } else if (corner) {
    stair(r, glaze, 3.42)
    for (let i = 0; i < 8; i++) {
      const x = 3.27 + 2.716 * sin((i * TAU) / 8),
        z = 3.01 * cos((i * TAU) / 8)
      r.wall(x, z, 0.831, 0.831, glaze, 0, (i + 1) * 0.414)
    }
    if (col > 0) tapeTable(r, 0.16, 5.41, 0.28)
  } else {
    const dir = col === 0 ? 0 : Q
    for (const s of [-1, 1]) {
      const t = local(0, 0, dir)
      r.mass(...t(s * 4.27, 0.115, 0), 2.176, 0.23, 12.719, glaze, dir, 31, true)
      r.box(...t(s * 3.183, 0.238, 0), 0.094, 0.046, 12.706, aqua, dir)
      for (let i = -2; i <= 2; i++) {
        const [x, , z] = t(s * 4.263, 0, i * 2.41)
        r.tube([x, 0.231, z], [x, 4.957, z], 0.427, glaze, 16)
        r.block(x, z, 0.844, 0.844)
        r.box(x, 4.846, z, 1.35, 0.316, 1.35, aqua, dir)
      }
      r.box(...t(s * 4.265, 5.211, 0), 1.366, 0.441, 12.727, glaze, dir, true, true)
    }
    r.floats.push(place(r.r.range(-1.315, 1.315), 3.32, 0.209))
    if (row === 1) payphone(r, -0.728, -1.256, 0.1)
  }
  r.ground(0, 0, 24, 24, material(0x5bb3bd, 'tile', 1, 0.07, 0.09, STYLE.water), 0.186, false, true, false)
}

function showing(p: Part) {
  const { r, col, row, center, corner } = p
  const velvet = cloth(0x641027)
  r.spec.top = cloth(0x201927)
  r.spec.fog = 0.021
  ceiling(r)
  wallEach(p, (t, a) => {
    for (let i = -23; i <= 23; i++) {
      r.box(
        ...t(i * 0.492, 8.41, 0.137),
        0.557,
        11.23,
        0.684,
        i % 2 ? velvet : cloth(0x480f1b),
        a + i * 0.001,
      )
    }
    for (const h of [2.761, 4.03, 11.246])
      r.box(...t(0, h, 0.481), 24, 0.081, 0.138, light(0xff7347, 1.632, 0), a)
  })
  for (let i = -2; i <= 2; i++) {
    const x = i * 4.8
    r.box(x, r.h - 0.151, 0, 0.631, 0.301, 24, velvet, 0, true, true)
    for (let j = -6; j <= 6; j++) {
      r.box(x, r.h - 0.35, j * 1.844, 0.062, 0.067, 0.064, light(0xffbe67, 2.14, 0))
    }
  }
  for (const s of [-1, 1]) {
    for (let k = -1; k <= 1; k++) {
      const z = k * 8.13
      r.wall(s * 9.418, z, 1.025, 1.024, velvet)
      r.box(s * 9.41, 2.924, z, 1.124, 0.283, 1.124, brass)
      r.box(s * 9.41, 3.153, z, 1.139, 0.076, 1.139, light(0xfd7737, 2.543, 0))
      r.lamp(s * 8.214, z, 34, 0xff6e41, 3.573)
    }
  }
  if (center || row < 0) {
    const z = center ? -7.591 : -5.427
    const proj = material(0xc4dce8, 'fabric', 2, 0.81, 0.21, STYLE.projection, 0, 0, 0)
    r.mass(0, 7.418, z - 0.217, 17.186, 9.88, 0.432, dark)
    r.plane(0, 7.415, z + 0.014, 16.632, 9.357, proj, 0, false, false)
    r.area([0, 7.381, z + 0.027], [15.81, 0, 0], [0, 8.12, 0], 0xa9d8ff, 1.374, false)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++)
        r.box(s * (7.57 + i * 0.379), 6.313, z + 0.2, 0.438, 12.644, 0.967, velvet, i * 0.531, false, true)
      r.block(s * 8.37, z + 0.2, 2.04, 1.08)
    }
    for (let j = 0; j < 12; j++) {
      const x = j * 1.23 - 6.771
      r.tube([x, 1.821, z + 0.211], [x, 12.751, z + 0.211], 0.017, dark, 6)
    }
    r.lamp(0, 1.171, 59, 0x90c7ff, 11.11, 0, 2.576, 1.571)
    if (!center) {
      r.mass(0, 0.451, 1.57, 11.296, 0.902, 5.039, wood, 0, 31, true)
      stepsWithRails(r, 0, 6.114, 3.09, 5, 0.902, 2.025, wood)
      for (let j = -4; j <= 4; j++) r.model('crt', j * 0.753, 0.909, 0.613, 0)
    } else r.scatter(-1.44, 1.697, 4.16, 483, 1)
  } else {
    const a = col === 0 ? Math.PI : col * Q
    const t = local(0, 0, a)
    for (let j = 0; j < 6; j++) {
      const z = j * 2.56 - 6.17,
        y = j * 0.167
      if (j > 0) r.mass(...t(0, y * 0.5, z), 13.92, y, 2.56, velvet, a, 31, true)
      for (let i = -5; i <= 5; i++)
        if (i) {
          const x = i * 1.231
          const [px, , pz] = t(x, y, z)
          prop(r, 'chair', px, pz, a + Math.PI, y, 4, 1.22)
          r.box(...t(x, y + 0.793, z + 0.202), 0.678, 0.737, 0.193, velvet, a)
          r.box(...t(x, y + 0.486, z - 0.068), 0.673, 0.247, 0.661, velvet, a)
          for (const s of [-1, 1]) r.box(...t(x + s * 0.413, y + 0.674, z), 0.122, 0.318, 0.689, dark, a)
        }
      for (const s of [-1, 1])
        r.box(...t(0.581 * s, y + 0.021, z), 0.042, 0.053, 2.453, light(0xff8913, 2.7, 0), a)
      if (j % 2 === 0) r.lamp(t(0, 0, z)[0], t(0, 0, z)[2], 21, 0xa6d6f8, 6.316, a)
    }
    if (corner) tapeTable(r, 0, -9.93, 0.173)
    else payphone(r, 1.249, 9.847, Math.PI)
  }
}
function stillwater(p: Part) {
  const { r, col, row, center, corner } = p
  r.spec.top = material(0x192038, 'fiber', 8.812, 0.848, 0.623, STYLE.ceiling)
  r.spec.sky = [0.114, 0.137, 0.387]
  ceiling(r)
  const gate = paint(0x73513f),
    yellow = paint(0xdca94d)
  for (let j = -2; j <= 2; j++) {
    r.box(0, 0.008, j * 4.8, 0.091, 0.017, 2.634, yellow)
    for (const s of [-1, 1]) {
      r.box(s * 4.784, 0.025, j * 4.8, 0.216, 0.051, 4.784, concrete)
      r.box(s * 6.313, 0.021, j * 4.8, 2.817, 0.043, 4.797, stone)
      if (j % 2 === 0) {
        const x = s * 5.014,
          z = j * 4.546
        r.tube([x, 0, z], [x, 5.62, z], 0.108, dark, 10, 0.071)
        r.tube([x, 5.611, z], [x - 0.74 * s, 5.664, z], 0.07, steelPipe)
        r.lamp(x - 0.927 * s, z, 54, 0xffa558, 5.601, 0, 0.727, 0.481)
      }
    }
  }
  for (const s of [-1, 1]) {
    for (let j = -1; j <= 1; j++) {
      const t = local(s * 8.227, j * 7.411, -s * Q)
      const h = r.h
      const house = recolor(plaster, r.r.pick([0xb0ada3, 0x708784, 0xaa8986]))
      r.box(...t(0, h - 1.52, -1.425), 5.476, 3.049, 3.438, house, -s * Q, true, true)
      for (const sign of [-1, 1]) {
        const x = sign * 1.521
        r.box(...t(x, h - 1.52, 0.347), 1.373, 1.486, 0.107, wood, -s * Q)
        r.box(...t(x, h - 1.52, 0.433), 1.228, 1.337, 0.087, light(0xffb664, 1.867, 0), -s * Q)
        r.box(...t(x, h - 1.52, 0.477), 0.071, 1.35, 0.062, plaster, -s * Q)
        r.box(...t(x, h - 1.52, 0.477), 1.257, 0.064, 0.062, plaster, -s * Q)
        r.plane(...t(sign * 1.369, h - 3.38, 0.306), 2.738, 0.71, house, -s * Q, false, false).slope =
          sign * 1.42
        r.rect(
          t(sign * 1.478, h - 3.715, -1.355),
          rot([2.957, sign * 1.511, 0], -s * Q),
          rot([0, 0, 4.092], -s * Q),
          gate,
        )
      }
      r.box(...t(0, h - 1.077, 0.368), 1.019, 2.162, 0.143, red, -s * Q)
      r.area(t(0, h - 1.526, 0.529), rot([4.124, 0, 0], -s * Q), [0, 2.13, 0], 0xffb578, 4.15, false)
      r.model('tree', ...t(2.781, h, 2.016), s * Q, 4 + j, [1, 1, 1], Math.PI)
      if (!center) r.model('tree', ...t(-0.682, 0.017, -1.891), r.r() * TAU)
    }
  }
  if (center) {
    for (const s of [-1, 1]) {
      for (const dz of [-1.84, 1.84]) r.tube([s * 3.61, 0, dz], [s * 3.61, 4.314, 0], 0.106, red)
      r.block(3.61 * s, 0, 0.253, 3.946, 0, 4.14)
      r.tube([s * 3.61, 4.31, 0], [0, 4.31, 0], 0.123, red)
      for (const u of [-0.39, 0.39]) {
        r.tube([s * 2.08 + u, 0.758, 0.24], [s * 2.08 + u, 4.31, 0], 0.015, steelPipe)
      }
      r.box(s * 2.08, 0.746, 0.24, 0.89, 0.126, 0.543, wood)
    }
    r.lamp(0, 0, 139, 0x8598ff, r.h - 0.041, 0, 8.07, 7.313)
  } else if (corner) {
    prop(r, 'car', -0.74, 0.184, 0.258)
    if (row === col) tapeTable(r, -0.46, 3.776, 0.043)
  } else if (col < 0) payphone(r, 1, 3.21, 0.151)
  else {
    for (let j = -4; j <= 4; j++) prop(r, 'hydrant', j * 0.712, Math.sin(j * 0.237) * 3.512, 0.2)
  }
}
