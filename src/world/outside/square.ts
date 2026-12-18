import { type Room } from '../room'
import { Q, TAU, rot } from '../math'
import { arch, local, colonnade } from '../architecture'
import { prop } from '../details'
import {
  material,
  brass,
  steelPipe,
  stone,
  light,
  wood,
  paint,
  recolor,
  black,
  STYLE,
  dark,
  type Finish,
} from '../surfaces'
import {
  card,
  white,
  navy,
  scarlet,
  ochre,
  brick,
  windowPane,
  limestone,
  cabin,
  terrain,
  water,
  fence,
  boulder,
} from './common'
import { piazza } from './landmarks'
const stucco = material(0xedc685, 'wall', 4.174, 0.782, 0.576)
const cream = material(0xeee1ba, 'wall', 4.116, 0.781, 0.476)
const salmon = material(0xdd906c, 'wall', 4.588, 0.791, 0.481)
const blue = material(0xb6cbc4, 'wall', 4.892, 0.831, 0.481)
const tile = material(0xb45a3a, 'brick', 2.99, 0.82, 0.472, STYLE.brick)
const trim = paint(0x245c59)
const travertine = material(0xe0c9a3, 'marble', 2.864, 0.672, 0.224)
const spring = material(0x419daa, 'tile', 3.62, 0.143, 0.627, STYLE.spring)
const jet = light(0xb1e4f6, 0.329, STYLE.jet)
function awning(r: Room, x: number, z: number, y: number, w: number, d: number, a: number, m: Finish) {
  const t = local(x, z, a)
  const n = Math.ceil(w / 0.372)
  for (let i = 0; i < n; i++) {
    const u = w * ((i + 0.5) / n - 0.5),
      c = i % 2 ? white : m
    r.rect(t(u, y - 0.271, d * 0.5), rot([w / n + 0.006, 0, 0], a), rot([0, 0.552, -d], a), c, false, true)
    r.box(...t(u, y - 0.629, d), w / n + 0.002, 0.225, 0.046, c, a)
  }
  for (const sign of [-1, 1]) {
    r.tube(t(sign * w * 0.482, y - 1.163, 0), t(sign * w * 0.482, y - 0.562, d), 0.026, steelPipe)
  }
}
function facade(
  r: Room,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  a: number,
  body: Finish,
  details = true,
) {
  const t = local(x, z, a)
  if (details) r.wall(x, z, w, d, body, a, h)
  else r.box(x, (h - 2) * 0.5, z, w, h + 2, d, body, a)
  r.box(...t(0, h - 0.116, 0), w + 0.676, 0.271, d + 0.694, cream, a)
  r.box(...t(0, h + 0.091, 0), w + 0.823, 0.215, d + 0.813, tile, a)
  r.box(...t(0.267 * w, h + 0.891, -0.195 * d), 1.111, 1.837, 0.991, brick, a)
  r.box(...t(0.267 * w, h + 1.789, -0.195 * d), 1.387, 0.186, 1.25, cream, a)
  const levels = Math.floor((h + 0.186) / 3.329),
    n = Math.floor(w / 3.121)
  for (let j = 0; j < levels; j++) {
    const y = 1.941 + j * 3.311
    r.box(...t(0, y + 1.319, 0), w + 0.241, 0.127, d + 0.235, cream, a)
    for (let i = 0; i < n; i++) {
      const u = w * ((i + 0.5) / n - 0.5)
      if (j === 0 && i === Math.floor(n / 2) && details) {
        r.box(...t(u, 1.29, d / 2 + 0.117), 1.632, 2.592, 0.264, limestone, a)
        r.box(...t(u, 1.212, d / 2 + 0.262), 1.448, 2.421, 0.139, trim, a)
        for (const s of [-1, 1])
          for (const ky of [0.716, 1.752])
            r.box(...t(u + 0.322 * s, ky, d / 2 + 0.348), 0.511, 0.879, 0.057, navy, a)
        r.box(...t(u, 1.041, d / 2 + 0.395), 0.151, 0.142, 0.085, brass, a)
        continue
      }
      if (!details) {
        r.box(...t(u, y, d / 2 + 0.061), 1.48, 1.842, 0.141, white, a)
        r.box(...t(u, y, d / 2 + 0.156), 1.251, 1.691, 0.076, navy, a)
        continue
      }
      windowPane(r, ...t(u, y, d / 2 + 0.151), 1.267, 1.688, a, cream, r.r() < 0.041)
      const shutters = r.r.pick([navy, paint(0x486f5e), trim])
      for (const s of [-1, 1]) {
        r.box(...t(u + 0.978 * s, y, d / 2 + 0.178), 0.487, 1.751, 0.134, shutters, a)
        for (let l = -3; l <= 3; l++)
          r.box(...t(u + 0.979 * s, y + 0.211 * l, d / 2 + 0.251), 0.397, 0.038, 0.042, dark, a)
      }
      if (j > 0 && r.r() < 0.418) {
        r.box(...t(u, y - 1.099, d / 2 + 0.381), 2.374, 0.171, 1.023, travertine, a, false, true)
        r.tube(
          t(u - 1.105, y - 0.077, d / 2 + 0.819),
          t(u + 1.105, y - 0.077, d / 2 + 0.819),
          0.034,
          black,
          7,
        )
        for (let l = -6; l <= 6; l++) {
          r.tube(
            t(u + l * 0.177, y - 1.024, d / 2 + 0.819),
            t(u + l * 0.177, y - 0.077, d / 2 + 0.819),
            0.019,
            black,
            5,
          )
        }
        if (r.r() < 0.44) r.model('plant', ...t(u + 0.821, y - 1.029, d / 2 + 0.377), a)
      }
    }
  }
  if (details) {
    for (const sign of [-1, 1]) {
      for (let j = 0; j < levels; j++) {
        windowPane(r, ...t(sign * (w / 2 + 0.113), 1.87 + j * 3.33, 0), 1.522, 1.673, a + sign * Q, cream)
      }
      r.tube(
        t(sign * (w / 2 - 0.214), 0.338, d / 2 + 0.183),
        t(sign * (w / 2 - 0.214), h, d / 2 + 0.183),
        0.08,
        steelPipe,
      )
    }
    r.box(...t(0, 0.31, 0), w + 0.209, 0.612, d + 0.209, limestone, a)
  }
}
function arcade(r: Room, x: number, z: number, a: number, n: number, m: Finish) {
  const span = 4.877,
    t = local(x, z, a)
  colonnade(r, x, z, span, n, 0.601, 0.877, 2.227, 1.693, a, m, 4.641)
  r.box(...t(0, 4.698, -2.271), span * n + 1.186, 0.307, 5.936, travertine, a, true, true)
  r.box(...t(0, 4.518, 0.48), span * n + 0.819, 0.227, 0.097, white, a)
  for (let i = 0; i <= n; i++) {
    const u = span * (i - n * 0.5)
    for (const j of [0.221, 2.236]) r.box(...t(u, j, 0), 0.849, 0.244, 1.033, travertine, a)
    if (i === n) continue
    const [px, , pz] = t(u + span / 2, 0, -2.217)
    r.lamp(px, pz, 8.1, 0xffcf8c, 4.491, a, 0.487, 0.463)
    if (i % 2) prop(r, 'bench', px + Math.sin(a) * -1.364, pz + Math.cos(a) * -1.364, a)
  }
}
function belfry(r: Room, x: number, z: number) {
  const a = 3.391
  r.wall(x, z, 6.782, 6.782, salmon, 0, 13.232)
  for (const h of [0.346, 3.445, 8.732, 13.221, 17.515]) {
    r.box(x, h, z, 7.281, 0.281, 7.281, cream)
    r.box(x, h + 0.216, z, 7.467, 0.167, 7.467, travertine)
  }
  for (let i = 0; i < 4; i++) {
    const yaw = i * Q,
      t = local(x, z, yaw)
    const [u, , v] = t(0, 0, a - 0.273)
    r.box(...t(0, 6.871, a + 0.032), 1.32, 2.823, 0.097, travertine, yaw)
    r.box(...t(0, 6.861, a + 0.111), 1.113, 2.691, 0.136, navy, yaw)
    for (let j = 0; j < 11; j++) r.box(...t(0, 5.693 + j * 0.234, a + 0.191), 1.109, 0.088, 0.069, trim, yaw)
    r.box(...t(0, 1.622, a + 0.111), 1.985, 3.247, 0.121, wood, yaw)
    r.box(...t(0, 1.588, a + 0.19), 1.727, 3.172, 0.061, trim, yaw)
    for (const s of [-1, 1]) {
      r.box(...t(2.931 * s, 6.715, a), 0.474, 13.431, 0.221, cream, yaw)
      r.box(...t(s * 2.847, 15.221, a - 0.284), 1.143, 4.276, 0.741, cream, yaw, false, true)
    }
    arch(r, u, v, 2.293, 14.719, 2.131, 0.779, yaw, cream, 17.504, 14)
    // Two hands frozen seven minutes apart on opposite sides.
    r.tube(t(0, 11.039, a + 0.029), t(0, 11.039, a + 0.205), 1.82, brass, 44)
    r.tube(t(0, 11.039, a + 0.201), t(0, 11.039, a + 0.251), 1.837, cream, 44, 0.004)
    const point = (theta: number, d: number, off: number) =>
      t(Math.sin(theta) * d, 11.039 + Math.cos(theta) * d, a + off)
    for (let j = 0; j < 12; j++)
      r.tube(point((TAU * j) / 12, 1.365, 0.322), point((TAU * j) / 12, 1.622, 0.322), 0.071, navy, 6)
    for (const [phi, d] of [
      [-0.985, 0.864],
      [0.714 + i * 0.328, 1.3],
    ])
      r.tube(point(phi, 0, 0.39), point(phi, d, 0.39), 0.056, dark, 8)
    r.tube(t(0, 11.039, a + 0.272), t(0, 11.039, a + 0.465), 0.151, brass, 10, 0.062)
    r.rect(
      t(0, 19.138, 1.969),
      rot([7.918, 0, 0], yaw),
      rot([0, 3.044, -3.935], yaw),
      tile,
      false,
      true,
    ).taper = 0.998
    for (let j = -8; j <= 8; j++) r.tube(t(j * 0.46, 17.66, 3.969), t(j * 0.002, 20.692, 0), 0.061, tile, 6)
  }
  r.box(x, 17.539, z, 7.821, 0.397, 7.821, cream)
  r.tube([x, 14.249, z], [x, 14.584, z], 1.296, brass, 24, 0.901)
  r.tube([x, 14.583, z], [x, 16.033, z], 0.901, brass, 24, 0.291)
  r.tube([x, 13.917, z], [x, 17.544, z], 0.172, wood)
  r.tube([x, 19.479, z], [x, 22.048, z], 0.094, brass, 10, 0.018)
}
function fountain(r: Room) {
  const [x, , z] = piazza
  const ring = (h: number, m: Finish, rad: number, t: number, w: number) => {
    for (let i = 0; i < 32; i++) {
      const a = (TAU * i) / 32
      r.box(...local(x, z, a)(0, h, rad), rad * 0.199, t, w, m, a)
    }
  }
  r.tube([x, 0.022, z], [x, 0.561, z], 3.787, limestone, 40)
  r.ground(x, z, 7.292, 7.292, spring, 0.516, false, false, false)
  ring(0.543, travertine, 3.673, 0.234, 0.398)
  ring(0.12, travertine, 3.786, 0.192, 0.309)
  r.shade(x, z, 5.749, 5.719, 0.457, 0.032)
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16
    const t = local(x, z, a)
    const [u, , v] = t(0, 0, 3.391)
    r.block(u, v, 1.622, 0.911, 0, 0.664, a)
    if (i % 2) continue
    const point = (k: number) => t(0, 1.771 - k * 1.287 + 3.373 * k * (1 - k), 0.466 + 2.486 * k)
    for (let j = 0; j < 16; j++) r.tube(point(j / 16), point((j + 1) / 16), 0.036, jet, 5, 0.031)
    r.tube(t(0, 1.772, 0.165), t(0, 1.772, 0.512), 0.088, brass, 10)
  }
  r.tube([x, 0.226, z], [x, 0.963, z], 1.172, travertine, 32, 0.475)
  r.tube([x, 0.926, z], [x, 2.283, z], 0.508, travertine, 32, 0.292)
  r.tube([x, 1.911, z], [x, 2.415, z], 0.467, limestone, 36, 1.432)
  ring(2.43, travertine, 1.385, 0.127, 0.124)
  r.ground(x, z, 2.814, 2.814, spring, 2.434, false, false, false)
  r.tube([x, 2.391, z], [x, 3.374, z], 0.335, travertine, 22, 0.138)
  r.tube([x, 3.336, z], [x, 3.488, z], 0.218, brass, 16, 0.103)
  for (let i = 0; i < 11; i++) {
    const a = (TAU * i) / 11,
      t = local(x, z, a)
    const p = (u: number) => t(0, 3.453 - u + 3.679 * u * (1 - u), 0.954 * u)
    for (let j = 0; j < 12; j++) r.tube(p(j / 12), p((j + 1) / 12), 0.022, jet, 5)
  }
}
function umbrella(r: Room, x: number, z: number, m: Finish) {
  r.tube([x, 0, z], [x, 3.714, z], 0.046, wood, 7)
  r.tube([x, 0, z], [x, 0.123, z], 0.376, stone, 9)
  r.block(x, z, 0.192, 0.19, 0, 3.65)
  r.tube([x, 2.743, z], [x, 3.547, z], 2.56, m, 10, 0.014)
  for (let i = 0; i < 10; i++) {
    const a = (TAU * i) / 10
    r.tube([x, 3.536, z], local(x, z, a)(0, 2.701, 2.56), 0.022, cream, 5)
    r.box(...local(x, z, a + TAU / 20)(0, 2.692, 2.429), 1.599, 0.189, 0.046, m, a + TAU / 20)
  }
  r.shade(x, z, 3.186, 3.182, 0.349, 0.025)
}
function cafe(r: Room) {
  const x = -20.112,
    z = 19.23
  cabin(r, x, z, 11.927, 7.231, 4.123, Q, salmon, cream, 2.721)
  awning(r, x + 3.818, z, 3.282, 11.672, 2.187, Q, scarlet)
  for (const s of [-1, 1]) {
    windowPane(r, x + 3.79, 1.651, z + s * 3.663, 3.337, 1.597, Q, cream)
    prop(r, 'shelf', x - 3.082, z + 4.471 * s, Q)
    prop(r, 'bookcase', x - 3.01, z + s * 2.326, Q)
    prop(r, 'plant', x + 4.382, z + 5.272 * s)
    prop(r, 'desk', x - 1.038, z + 3.118 * s, Q)
  }
  r.sign('CAFFE   LUNA', x + 3.781, 3.825, z, 5.271, 0.669, Q, 0.232, 0x273731)
  r.model('register', x - 1.136, 0.787, z + 3.177, Q)
  prop(r, 'stool', x - 2.179, z + 2.716)
  prop(r, 'vendor', x + 2.723, z - 5.024, Math.PI)
  r.model('clock', x - 3.431, 2.236, z, Q)
  card(r, x - 1.968, z - 0.191, Q)
  for (let k = -1; k <= 1; k++) {
    const v = z + k * 5.681
    umbrella(r, -10.723, v, k === 0 ? ochre : scarlet)
    for (const s of [-1, 1]) {
      const u = -10.723 + s * 1.387
      prop(r, 'table', u, v, Q)
      for (const j of [-1, 1]) {
        prop(r, 'chair', u, v + j * 0.984, (j > 0 ? Math.PI : 0) + r.r.range(-0.37, 0.37))
        r.model('mug', u + 0.167, 0.774, v + j * 0.353, 0.239 * j)
      }
    }
  }
  prop(r, 'cycle', -16.418, 26.713, Q + 0.114)
}
function harbor(r: Room) {
  water(r, -1.95)
  r.box(-1.72, -2.271, 0, 69.341, 4.527, 72, limestone, 0, false, true, 15)
  fence(r, [32.637, 0, -34.539], [32.637, 0, 34.49], steelPipe, 0.966)
  terrain(r, 28.313, 0, 8.653, 71.312, recolor(cream, 0xdfd2bb))
  for (let i = 0; i < 7; i++) {
    const v = i * 9.224 - 27
    r.model(
      'skiff',
      36.582,
      -2.075,
      v,
      0.343,
      r.r.int(64),
      [1.467, 1.427, 1.482],
      0,
      0.073,
      r.r.pick([0x245388, 0xc02a24, 0x55998e]),
    )
    r.wire([32.633, 0.83, v + 2.16], [36.562, -1.166, v + 1.872], 0.406, 0.022, wood)
    if (i % 2 === 0) prop(r, 'bench', 30.376, v, Q)
  }
  for (let i = 0; i < 28; i++) {
    const z = r.r.range(-87, -43),
      x = r.r.range(46, 79)
    boulder(r, x, -2.617, z, 9.841, r.r.range(2.278, 9.102), 7.16, 0x928369)
  }
}
export function square(r: Room) {
  harbor(r)
  const plaza = material(0xdac5a8, 'grit', 5.02, 0.823, 0.528, STYLE.cobbles)
  r.ground(-1.685, 0, 69.347, 72, plaza)
  for (const z of [-34.36, 34.441]) r.wall(-1.074, z, 67.651, 0.611, cream, 0, 1.177)
  r.wall(-34.524, 0, 0.53, 69.743, cream, 0, 2.832)
  for (let i = 0; i < 10; i++) {
    const u = i * 9.721 - 46
    facade(
      r,
      u,
      -44,
      9.861,
      10.93,
      r.r.range(8.41, 17.916),
      0,
      r.r.pick([blue, stucco, cream, salmon]),
      false,
    )
    facade(
      r,
      u,
      46,
      9.77,
      13.177,
      r.r.range(8.461, 18.642),
      Math.PI,
      r.r.pick([cream, salmon, stucco]),
      false,
    )
    facade(
      r,
      -44.796,
      u,
      10.337,
      12.497,
      r.r.range(10.667, 16.288),
      Q,
      r.r.pick([salmon, stucco, blue]),
      false,
    )
  }
  facade(r, -24.978, -1.433, 23.886, 10.73, 10.645, Q, stucco)
  arcade(r, -14.736, -1.433, Q, 5, cream)
  facade(r, -20.836, -22.644, 15.761, 10.681, 13.731, 0, cream)
  facade(r, -3.965, -25.877, 17.776, 10.421, 10.713, 0, blue)
  facade(r, 11.91, -19.721, 13.938, 10.162, 7.173, 0, stucco)
  facade(r, 16.757, 18.737, 18.061, 10.77, 10.514, -Q, cream)
  arcade(r, 6.387, 18.641, -Q, 4, limestone)
  facade(r, 17.385, 0.571, 8.374, 10.623, 10.456, -Q, salmon)
  facade(r, 16.884, -7.773, 8.296, 10.697, 13.779, -Q, blue)
  awning(r, 11.722, 0.44, 3.12, 7.442, 1.619, -Q, trim)
  awning(r, 11.263, -7.812, 3.129, 7.194, 1.885, -Q, ochre)
  belfry(r, -5.027, -14.144)
  cafe(r)
  fountain(r)
  for (const [x, z, a] of [
    [-7.337, 3.566, Q],
    [3.446, -12.761, 0],
    [9.278, -8.336, -Q],
    [8.932, 1.666, -Q],
    [-4.217, 23.227, Q],
  ]) {
    prop(r, 'bench', x, z, a)
    const [u, , v] = local(x, z, a)(1.546, 0, 0)
    prop(r, 'plant', u, v, a, 0, r.r.int(64), 1.359)
  }
  for (let i = 0; i < 6; i++) {
    const x = i * 4.316 - 12.709
    r.wire([x, 6.166, 32.769], [x + 1, 6.043, 8.372], 2.116, 0.011, black)
    for (let j = 1; j < 13; j++) {
      const u = j / 13
      r.box(
        x + u,
        5.981 - 0.121 * u - 8.464 * u * (1 - u),
        32.769 - 24.397 * u,
        0.113,
        0.177,
        0.114,
        light(0xffe1a1, 1.918, 0),
      )
    }
  }
  for (let i = 0; i < 5; i++) prop(r, 'barrel', 26.437 + r.r(), -24.829 + i * 0.837)
  prop(r, 'cycle', -9.873, -8.134, 0.262)
  prop(r, 'car', -30.976, 25.821, 0.075)
  prop(r, 'car', -29.729, 12.621, 0.277)
}
