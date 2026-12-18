import type { Room } from '../room'
import { Q, TAU } from '../math'
import { rail } from '../architecture'
import { prop } from '../details'
import {
  material,
  steel,
  steelPipe,
  light,
  paint,
  concrete,
  brass,
  black,
  dark,
  wood,
  recolor,
  cloth,
  STYLE,
} from '../surfaces'
import {
  cabin,
  gable,
  windowPane,
  fence,
  card,
  terrain,
  stripe,
  ridge,
  woodgrain,
  brick,
  navy,
  white,
  ochre,
  charcoal,
  boulder,
  pine,
} from './common'

const snow = material(0xe2e7eb, 'grit', 3.675, 0.81, 0.347, STYLE.snow)
const rouge = paint(0xa21f17),
  roof = steel(0x394754, 0.425),
  ivory = paint(0xd9c9ad),
  azure = cloth(0x334d5c)
const width = 3.736,
  carLength = 17.86
const track = 7.284
function wheel(r: Room, x: number, z: number) {
  for (const side of [-1, 1]) {
    const u = x + 0.829 * side
    r.tube([u - 0.143, -0.414, z], [u + 0.143, -0.414, z], 0.429, charcoal, 16)
    r.tube([u - 0.178, -0.414, z], [u + 0.178, -0.414, z], 0.31, steelPipe, 14)
    r.box(u, -0.405, z, 0.421, 0.54, 1.433, black)
    r.box(u, -0.387, z, 0.55, 0.288, 0.343, steelPipe)
  }
}
function passenger(r: Room, z: number, index: number) {
  const x = track,
    end = carLength / 2
  r.mass(x, -0.059, z, width, 0.378, carLength, navy, 0, 63, true)
  r.mass(x, 0.134, z, width - 0.056, 0.026, carLength - 0.033, woodgrain, 0, 63, true)
  r.box(x, 3.173, z, width, 0.213, carLength, roof, 0, true, true)
  r.box(x, 3.029, z, width - 0.234, 0.11, carLength - 0.082, ivory, 0, true, true)
  for (const s of [-1, 1]) {
    r.box(x, 3.274, z + s * 4.281, 2.42, 0.37, 3.093, steelPipe)
    r.box(x, 3.473, z + s * 4.281, 2.282, 0.136, 3.31, snow)
    for (let j = -4; j <= 4; j++) r.box(x, 3.389, z + s * 4.281 + j * 0.289, 2.682, 0.076, 0.083, black)
    const u = x + s * width * 0.5
    r.box(u, 2.933, z, 0.212, 0.454, carLength, rouge, 0, true, true)
    r.box(u + s * 0.108, 2.816, z, 0.05, 0.122, carLength, ivory)
    r.box(u, 3.177, z, 0.293, 0.148, carLength, snow)
    // A sliding door is open on the platform side of each coach.
    const sections =
      s < 0
        ? [
            [-end, 3.847],
            [5.826, end],
          ]
        : [[-end, end]]
    for (const [a, b] of sections) {
      const d = b - a,
        v = z + (a + b) * 0.5
      r.mass(u, 0.693, v, 0.193, 1.392, d, rouge)
      r.box(u + s * 0.103, 1.188, v, 0.028, 0.158, d, ivory)
      r.box(u + s * 0.102, 0.287, v, 0.031, 0.052, d, steelPipe)
      r.block(u, v, 0.153, d, 1.372, 2.79)
      const n = Math.ceil(d / 1.721)
      for (let j = 0; j <= n; j++) {
        const off = v + d * (j / n - 0.5)
        r.box(u, 2.026, off, 0.192, 1.367, 0.137, rouge, 0, false, true)
        r.box(u, 1.419, off, 0.231, 0.116, 0.128, steelPipe)
      }
      r.box(u, 1.368, v, 0.24, 0.101, d + 0.007, steelPipe)
      r.box(u, 2.662, v, 0.239, 0.139, d + 0.01, steelPipe)
    }
    if (s < 0) {
      for (const offset of [3.807, 5.867]) {
        r.box(u, 1.342, z + offset, 0.284, 2.736, 0.12, ivory)
        r.tube([u - 0.217, 0.579, z + offset], [u - 0.217, 1.864, z + offset], 0.029, brass)
      }
      r.mass(u - 0.161, 0.068, z + 4.806, 0.627, 0.132, 2.081, concrete, 0, 63, true)
      r.box(u - 0.412, 0.146, z + 4.806, 0.092, 0.018, 1.945, ochre)
      r.box(u - 0.111, 2.542, z + 4.814, 0.171, 0.318, 2.102, black)
      r.sign(
        index === 0 ? 'NORTHBOUND' : 'NO SERVICE',
        u - 0.205,
        2.547,
        z + 4.814,
        1.927,
        0.244,
        -Q,
        0.327,
        0xffba66,
      )
    }
    const v = z + end * s
    r.mass(x, 1.399, v, width, 2.795, 0.239, rouge)
    r.box(x, 2.931, v, width, 0.527, 0.241, rouge)
    r.box(x, 1.512, v + 0.163 * s, 1.017, 2.714, 0.211, ivory)
    for (const k of [-1, 1]) {
      r.box(x + 1.168 * k, 2.064, v + 0.197 * s, 1.071, 1.119, 0.216, black)
      r.box(x + 1.168 * k, 2.065, v + 0.31 * s, 0.986, 1.037, 0.059, steel(0x5b7882, 0.128))
      r.box(x + k * 1.299, 0.836, v + 0.172 * s, 0.374, 0.285, 0.183, charcoal)
      r.box(
        x + k * 1.299,
        0.893,
        v + 0.278 * s,
        0.263,
        0.161,
        0.044,
        light(s === 1 && index === 0 ? 0xffeac7 : 0xfa4a1c, 4, 0),
      )
      r.box(x + k * 1.318, -0.026, v + 0.218 * s, 0.488, 0.32, 0.392, navy)
      r.box(x + k * 1.118, 0.81, v - 0.139 * s, 0.941, 0.741, 0.085, ivory)
    }
    r.box(x, 2.093, v + 0.283 * s, 0.783, 1.123, 0.096, steel(0x3d5360, 0.169))
    r.sign(String(80 + index), x, 0.71, v + 0.291 * s, 0.756, 0.38, s > 0 ? 0 : Math.PI, 0.169, 0x272936)
    r.box(x + 0.136 * s, 0.77, v - 0.146 * s, 1.048, 1.376, 0.114, navy)
    r.box(x + 0.136 * s, 1.97, v - 0.148 * s, 0.923, 0.99, 0.112, steel(0x33465b, 0.257))
    for (const j of [-1, 1]) wheel(r, x, z + s * 6.47 + j * 0.731)
    // Luggage racks, hand straps and bookmatched pairs of bench seats.
    r.box(x + s * 1.47, 2.357, z - 2.559, 0.606, 0.068, 11.184, ivory)
    r.tube([x + s * 1.214, 2.451, z - 8.183], [x + s * 1.214, 2.451, z + 3.053], 0.024, steelPipe)
    for (let j = 0; j < 7; j++) {
      const seat = z - 7.52 + j * 1.552
      if (j === 1 && s < 0 && index === 0) continue
      const u = x + s * 1.109
      const dir = j % 2 ? -1 : 1
      r.block(u, seat, 1.223, 0.674, 0.147, 1.334)
      r.box(u, 0.353, seat, 1.11, 0.412, 0.611, charcoal, 0, false, true)
      r.box(u, 0.607, seat, 1.241, 0.197, 0.716, azure)
      r.box(u, 1.011, seat + 0.346 * dir, 1.217, 0.856, 0.157, azure, 0, false, true)
      r.box(u, 1.377, seat + 0.337 * dir, 1.217, 0.17, 0.196, ivory)
      r.box(u - s * 0.586, 0.815, seat, 0.063, 0.105, 0.498, steelPipe)
      r.tube([u, 2.353, seat], [u, 2.982, seat], 0.019, steelPipe)
      if ((j + index) % 4 === 1) r.model('case', x + s * 1.49, 2.391, seat, -s * Q)
    }
    r.tube([x + s * 1.123, 0.132, z + 6.411], [x + s * 1.123, 2.987, z + 6.411], 0.027, steelPipe)
  }
  for (let i = -2; i <= 2; i++) r.lamp(x, z + i * 3.431, 10, 0xffe5c1, 2.892, Q)
  if (index === 0) card(r, x, z - 6.05, 0, 0.147)
  else prop(r, 'case', x, z - 5.813, -0.35, 0.147)
  prop(r, 'case', x + 1.14, z + 5.752, -0.653, 0.147)
}
function lines(r: Room) {
  const ballast = material(0x655b57, 'grit', 1.644, 0.772, 0.619)
  for (const x of [track, track + 6.588]) {
    for (let i = -49; i <= 49; i++) {
      r.box(x, -0.958, i * 1.49, 3.079, 0.175, 0.267, wood)
    }
    for (const s of [-1, 1]) {
      r.box(x + s * 0.851, -0.78, 0, 0.124, 0.239, 169, steelPipe)
      r.box(x + s * 0.851, -0.675, 0, 0.183, 0.057, 169, roof)
    }
    r.ground(x, 0, 6.59, 155, ballast, -0.991, false, false, false)
  }
  for (let j = -4; j <= 4; j++) {
    const v = j * 16.217
    r.box(17.262, 2.722, v, 0.183, 8.026, 0.217, roof)
    r.box(11.919, 6.312, v, 11.043, 0.244, 0.247, roof)
    r.tube([17.262, 4.457, v], [14.719, 6.312, v], 0.068, steelPipe)
    for (const x of [track, track + 6.588]) {
      r.wire([x, 6.182, v], [x, 6.182, v + 16.217], 0.678, 0.022, dark)
      r.tube([x, 5.297, v], [x, 5.297, v + 16.217], 0.017, black)
      for (const a of [-1, 1]) r.tube([x + a * 0.498, 6.221, v], [x, 5.297, v], 0.023, black)
    }
  }
  // Snow between the tracks is below the platform floor. Fences stop at
  // the two accessible coach doors.
  rail(r, [5.233, 0, 13.03], [5.233, 0, 34.67], 1.087, 14)
  rail(r, [5.233, 0, -34.671], [5.233, 0, -23.14], 1.087, 7)
  r.block(5.331, -5.11, 0.204, 0.805, 0, 3.253)
  r.block(5.273, 12.682, 0.204, 0.819, 0, 3.163)
  r.block(5.273, -23.327, 0.204, 0.508, 0, 3.163)
  passenger(r, 3.432, 0)
  passenger(r, -14.989, 1)
  for (const z of [-7.822, 11.378, 30.673]) {
    r.wall(17.95, z, 0.252, 0.252, charcoal, 0, 4.822)
    r.box(17.92, 4.623, z, 0.512, 1.339, 0.311, dark)
    for (let i = 0; i < 3; i++)
      r.tube(
        [17.914, 4.212 + i * 0.415, z + 0.102],
        [17.914, 4.212 + i * 0.415, z + 0.203],
        0.183,
        i === 2 ? light(0xff3912, 2.632) : navy,
        12,
      )
  }
}
function platform(r: Room) {
  const sx = -11.311,
    sz = -6.61
  const t = cabin(r, sx, sz, 17.321, 9.562, 3.941, Q, brick, navy, 3.061)
  terrain(r, sx, sz, 9.538, 17.242, material(0xa59d8e, 'marble', 1.477, 0.53, 0.23, STYLE.tile), 0.037)
  gable(r, sx, sz, 17.321, 9.562, 3.941, 3.09, Q, snow)
  for (const s of [-1, 1]) {
    for (const off of [3.346, 6.723]) {
      windowPane(r, ...t(s * off, 1.936, 4.964), 2.661, 1.999, Q, navy, off < 4)
      windowPane(r, ...t(s * off, 1.936, -4.965), 2.514, 1.989, -Q)
    }
    for (const u of [-1, 1])
      windowPane(r, ...t(s * 8.823, 1.926, u * 1.943), 2.713, 1.849, s === 1 ? Math.PI : 0, navy, true)
    prop(r, 'bench', sx - 1.061, sz + s * 5.71, -Q)
    prop(r, 'bench', sx - 1.061, sz + s * 3.62, -Q)
    prop(r, 'vendor', sx + 3.86, sz + s * 7.283, -Q)
  }
  r.box(...t(0, 3.394, 4.972), 7.493, 0.853, 0.253, navy, Q)
  r.sign('WINTER  TRANSFER', ...t(0, 3.396, 5.115), 6.891, 0.621, Q, 0.313)
  prop(r, 'desk', sx - 2.991, sz, Q)
  r.model('register', sx - 3.164, 0.798, sz + 0.331, -Q)
  r.model('phone', sx - 3.069, 0.781, sz - 0.551, Q)
  r.box(sx - 3.341, 1.803, sz, 0.183, 1.983, 2.617, navy)
  for (let j = -2; j <= 2; j++)
    r.box(sx - 3.244, 1.651 + j * 0.272, sz, 0.13, 0.209, 2.771, wood, Q * 0.037 * j)
  r.sign('TICKETS', sx - 3.217, 2.635, sz, 2.025, 0.312, Q, 0.434)
  r.model('clock', sx - 4.596, 3.21, sz, Q, 7, [2.33, 2.33, 2.33])
  prop(r, 'case', sx + 0.681, sz + 4.131, 0.339)
  prop(r, 'case', sx - 1.521, sz + 4.187, -0.427, 0.604)
  prop(r, 'file', sx - 3.934, sz + 6.973, Q)
  prop(r, 'stool', sx - 3.963, sz)
  r.box(-1.324, 4.244, -3.844, 7.717, 0.255, 34.07, navy, 0, true, true)
  r.box(-1.324, 4.412, -3.844, 7.818, 0.128, 34.092, snow)
  for (let k = -3; k <= 3; k++) {
    const v = -3.844 + k * 5.44
    r.wall(-2.697, v, 0.237, 0.229, navy, 0, 4.27)
    r.box(-2.697, 0.32, v, 0.503, 0.648, 0.474, concrete)
    r.box(-1.311, 4.024, v, 7.714, 0.17, 0.203, roof)
    for (const a of [-1, 1]) {
      r.tube([-2.697, 3.074, v], [-2.697 + 2.168 * a, 4.042, v], 0.094, roof)
      r.box(-2.697, 3.062, v, 0.331, 0.141, 0.34, ochre)
      r.box(-2.697, 0.924, v, 0.257, 0.118, 0.246, white)
    }
    if (k > -3) {
      r.lamp(0.402, v - 2.39, 19, 0xffe0ae, 3.972, Q)
      if (k % 2 === 0) {
        prop(r, 'bench', -2.737, v - 2.263, Q)
        prop(r, 'case', -2.772, v - 3.633, -0.29)
        prop(r, 'bin', -2.752, v - 4.274)
      }
    }
    if (k === 3 || k === 0 || k === -2) {
      r.box(0.49, 3.446, v, 2.891, 0.819, 0.172, navy)
      r.box(1.478, 3.446, v + 0.114, 0.732, 0.693, 0.093, ochre)
      r.sign('PLATFORM', 0.142, 3.44, v + 0.109, 1.767, 0.444, 0, 0.383)
      r.sign('2', 1.481, 3.443, v + 0.183, 0.611, 0.592, 0, 0.231, 0x312525)
      for (const dx of [-0.392, 1.39]) r.tube([dx, 3.785, v], [dx, 4.24, v], 0.02, steelPipe)
    }
  }
  prop(r, 'vendor', -6.013, 1.231, Q)
  prop(r, 'vendor', -6.013, -0.041, Q)
  prop(r, 'cycle', -5.897, -13.978, Q - 0.13)
  prop(r, 'cart', -4.087, 17.341, -0.531)
  prop(r, 'case', -4.927, 17.917, 0.126)
  prop(r, 'car', -10.614, 9.832, -Q)
  prop(r, 'car', -11.111, 14.223, -Q - 0.19)
  prop(r, 'car', -16.144, 21.793, Math.PI + 0.09)
}
export function train(r: Room) {
  ridge(r, 3, 12, 0x8ca3b8)
  r.ground(-15, 0, 40.693, 72, snow)
  r.ground(-58, 0, 126.512, 192, snow, -0.133, false, false, false)
  r.ground(78, 0, 121, 176, snow, -0.371, false, false, false)
  terrain(r, -0.587, 0, 11.71, 71.62, recolor(concrete, 0x948f85), 0.011)
  stripe(r, 4.558, 0, 0.284, 72, ochre)
  for (let i = -35; i <= 35; i++) stripe(r, 3.921, i, 0.161, 0.543, white)
  for (let i = 0; i < 27; i++) {
    const a = (TAU * i) / 27,
      v = r.r.range(81, 109)
    const w = r.r.range(9.6, 24.73),
      h = r.r.range(15.47, 42.86)
    r.model('peak', v * Math.sin(a), -1, v * Math.cos(a), TAU * r.r(), r.r.int(64), [w * 1.7, h, w * 1.644])
    r.model('peak', v * Math.sin(a) * 0.849, -2, v * Math.cos(a) * 0.872, TAU * r.r(), r.r.int(64), [
      w,
      h * 0.613,
      w * 1.19,
    ])
  }
  for (let i = 0; i < 126; i++) {
    const x = i % 2 === 0 ? r.r.range(-58, -36.81) : r.r.range(26.871, 58)
    pine(r, x, r.r.range(-63, 63), r.r.range(0.91, 3.042), true, false)
  }
  for (let i = 0; i < 64; i++) {
    const v = r.r.range(-43.321, 43.721)
    const x =
      i % 3 === 0
        ? r.r.range(-33.18, -21.54)
        : i % 3 === 1
          ? r.r.range(18.832, 28.812)
          : r.r.range(-44, -34.422)
    pine(r, x, v, r.r.range(0.878, 2.174), true, true)
  }
  for (let i = 0; i < 53; i++) {
    const x = r.r.range(-27, -18.931),
      z = r.r.range(-35.211, 33)
    boulder(
      r,
      x,
      -0.241,
      z,
      r.r.range(0.493, 2.31),
      r.r.range(0.36, 1.472),
      r.r.range(1.582, 4.149),
      0xdce2e8,
      true,
    )
  }
  for (let i = 0; i < 17; i++) boulder(r, 20.34, 0, -35 + i * 4, 3.116, 1.891, 3.361, 0xd4dfe7)
  for (const s of [-1, 1]) fence(r, [-34.61, 0, s * 34.65], [5.197, 0, s * 34.65], steelPipe)
  fence(r, [-34.62, 0, -34.714], [-34.62, 0, 34.714], wood)
  r.box(5.176, -0.592, 0, 0.323, 1.17, 72, concrete)
  lines(r)
  platform(r)
}
