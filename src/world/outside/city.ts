import type { Room } from '../room'
import { local } from '../architecture'
import { Q, TAU, type V, mul, sub } from '../math'
import { prop } from '../details'
import { material, steel, steelPipe, paint, light, wet, concrete, recolor, black, STYLE } from '../surfaces'
import { transmitter } from './landmarks'
import {
  cabin,
  card,
  asphalt,
  brick,
  windowPane,
  stripe,
  terrain,
  ochre,
  white,
  scarlet,
  charcoal,
} from './common'

const flare = light(0xff3d28, 5, STYLE.beacon),
  mercury = light(0x93dffb, 4.48, 0),
  red = light(0xfe3923, 2.813, 0)
const metal = steel(0x686963, 0.488),
  untreated = material(0x97978d, 'cement', 2.763, 0.81, 0.715)
function skyline(r: Room) {
  // The machine room stands on a roof about 40 m above a gridded city.
  // Each tower gets a facade scale and offset for procedural office windows.
  for (let j = -7; j <= 7; j++)
    for (let k = -7; k <= 7; k++) {
      if (Math.max(Math.abs(j), Math.abs(k)) < 3 || Math.hypot(j, k) > 7.22) continue
      const x = j * 17.432 + r.r.range(-1.833, 1.844),
        z = k * 17.432 + r.r.range(-1.922, 1.915)
      const w = r.r.range(8.44, 14.717),
        d = r.r.range(9.033, 14.426)
      const h = Math.floor(r.r.range(-13, 31.671) / 3) * 3 + 0.31
      const m = material(
        r.r.pick([0x3a4753, 0x282738, 0x474053, 0x3b3149, 0x434948]),
        'iron',
        r.r.range(1.461, 2.973),
        0.618,
        0.22,
        STYLE.facade,
      )
      r.box(x, (h - 44) * 0.5, z, w, h + 44, d, m, 0, false, false, 31)
      r.box(x, h + 0.216, z, w + 0.436, 0.526, d + 0.467, charcoal)
      if (r.r() < 0.67) {
        const next = h + r.r.range(2.52, 13.08)
        r.box(x, (h + next) * 0.5, z, w * 0.728, next - h, d * 0.697, m)
        r.box(x, next, z, w * 0.77, 0.482, d * 0.749, metal)
        if (r.r() < 0.31) {
          const h = r.r.range(4.621, 17.841)
          r.tube([x, next, z], [x, next + h, z], 0.184, steelPipe, 6, 0.072)
          r.box(x, next + h, z, 0.388, 0.422, 0.399, flare)
        }
      }
    }
  for (let i = -5; i <= 5; i++) {
    const u = 17.432 * (i + 0.5)
    for (const j of [-1, 1])
      for (let k = 0; k < 21; k++) {
        const v = j * (38 + k * 3.937)
        r.box(u, -39.942, v, 0.093, 0.13, 1.756, j > 0 ? red : mercury)
        r.box(v, -39.941, u, 1.83, 0.128, 0.17, j > 0 ? mercury : red)
      }
  }
}
function aerial(r: Room) {
  const [x, , z] = transmitter
  r.mass(x, 0.123, z, 7.68, 0.246, 7.68, concrete, 0, 63, true)
  const side = (h: number) => 3.061 - h * 0.083
  const segment = (u: number) => (Math.floor(u / 2) % 2 === 0 ? white : scarlet)
  for (let i = 0; i < 4; i++) {
    const t = local(x, z, i * Q)
    for (let j = 0; j < 14; j++) {
      const l = j * 2.151 + 0.219,
        h = l + 2.151
      const u = side(l),
        v = side(h)
      const color = segment(j)
      r.tube(t(u, l, u), t(v, h, v), 0.123, color, 8)
      r.tube(t(-u, l, u), t(u, l, u), 0.084, color, 6)
      r.tube(t(-u, l, u), t(v, h, v), 0.046, color, 6)
      r.tube(t(u, l, u), t(-v, h, v), 0.046, color, 6)
      if (j === 2 || j === 8 || j === 12) {
        r.box(...t(0, h, v + 0.164), 0.646, 2.433, 0.288, white, i * Q)
        r.tube(t(0, h + 0.862, v + 0.211), t(0, h + 1.287, v + 0.465), 0.073, scarlet)
        r.box(...t(0, h + 1.346, v + 0.467), 0.291, 0.189, 0.216, flare, i * Q)
        r.box(x, h - 0.903, z, 2 * v + 0.762, 0.176, 2 * v + 0.762, metal)
      }
    }
    const [u, , v] = t(2.872, 0, 2.872)
    r.block(u, v, 0.621, 0.643, 0, 4.55)
    r.box(u, 0.384, v, 0.682, 0.676, 0.687, steelPipe)
    r.wire(t(1.47, 19.83, 1.47), t(12.942, 0.87, 12.942), 0.468, 0.031, metal)
    const [a, , b] = t(12.942, 0.363, 12.942)
    r.mass(a, 0.46, b, 0.839, 0.92, 0.859, untreated)
    r.tube([a, 0.928, b], [a, 1.546, b], 0.094, ochre)
  }
  r.tube([x, 30, z], [x, 38.2, z], 0.388, steelPipe, 12, 0.063)
  r.box(x, 38.226, z, 0.547, 0.541, 0.542, flare)
  r.tube([x, 0, z], [x, 30, z], 0.236, red, 10)
  r.block(x, z, 0.464, 0.456, 0, 30)
  for (let i = 0; i < 39; i++) {
    r.box(x, 1.1 + i * 0.456, z + 1.164, 0.784, 0.044, 0.059, steelPipe)
  }
  for (const sign of [-1, 1])
    r.tube([x + sign * 0.34, 0.236, z + 1.16], [x + sign * 0.34, 19.012, z + 1.16], 0.051, ochre)
  r.area([x, 4.2, z], [2.418, 0, 0], [0, 0, 2.438], 0xf13423, 9.09, false)
}
function dish(r: Room, x: number, z: number, a: number, s: number) {
  const t = local(x, z, a)
  r.mass(x, 0.266, z, 2.037 * s, 0.531, 2.037 * s, concrete)
  r.tube(t(0, 0.42, 0), t(0, 2.881 * s, 0), 0.214 * s, metal)
  r.block(x, z, 0.427 * s, 0.427 * s, 0.5, 3.2 * s)
  const frame = steel(0x858c9e, 0.6),
    inside = material(0xc3c8c2, 'iron', 2.58, 0.482, 0.137)
  const p = (h: number, d: number): V =>
    t(
      d * Math.cos(h) * s,
      (2.842 + 0.73 * d * Math.sin(h) + 0.17 * d * d) * s,
      (-0.681 * d * Math.sin(h) + 0.15 * d * d) * s,
    )
  for (let j = 0; j < 26; j++) {
    const phi = (j * TAU) / 26,
      next = ((j + 1) * TAU) / 26
    const rim = p(phi, 2.118),
      end = p(next, 2.118)
    r.tube(rim, end, s * 0.065, frame, 6)
    if (j % 3 === 0) r.tube(t(0, 2.412 * s, -0.283 * s), rim, 0.053 * s, frame, 6)
    for (let k = 0; k < 5; k++) {
      const d = (k + 0.5) * 0.423,
        mid = (phi + next) * 0.5
      const start = p(mid, d),
        u = mul(sub(p(next, d), p(phi, d)), 1.082 + 0.571 / (k + 1))
      const v = mul(sub(p(mid, d + 0.222), p(mid, d - 0.222)), 1.023)
      r.rect(start, u, v, inside, false, false)
    }
    if (j % 9 === 0) r.tube(rim, t(0, 4.576 * s, 1.83 * s), 0.034 * s, charcoal, 6)
  }
  r.tube(t(0, 4.221 * s, 1.44 * s), t(0, 4.673 * s, 1.901 * s), 0.206 * s, ivoryDish, 12)
  r.shade(x, z, 2.1 * s, 1.846 * s, 0.65, 0.023)
}
const ivoryDish = paint(0xacae99)
function studio(r: Room) {
  const x = 9.472,
    z = -10.976
  const t = cabin(r, x, z, 14.63, 10.41, 4.141, 0, brick, charcoal, 3.421)
  terrain(r, x, z, 14.34, 10.102, material(0x575058, 'fabric', 1.2, 0.819, 0.437), 0.041)
  r.box(...t(0, 3.353, 5.482), 7.294, 1.143, 0.479, black)
  r.sign('CHANNEL  6', ...t(0, 3.357, 5.751), 6.248, 0.811, 0, 1.667, 0xff554b)
  for (let i = 0; i < 2; i++) r.box(...t(0, 2.891 + i * 0.896, 5.748), 7.11, 0.036, 0.084, red)
  r.area(t(0, 3.215, 5.771), [5.716, 0, 0], [0, -0.916, 0], 0xfc4629, 3.61, false)
  for (const s of [-1, 1]) {
    const u = 4.685 * s
    windowPane(r, ...t(u, 1.596, 5.376), 3.786, 1.469, 0, charcoal, true)
    for (let j = -1; j <= 1; j++) windowPane(r, ...t(7.476 * s, 1.615, j * 3), 2.401, 1.622, s * Q, charcoal)
    r.box(...t(u, 1.558, 5.549), 3.721, 1.429, 0.091, steel(0x31343c, 0.134))
    for (let i = -8; i <= 8; i++) r.box(...t(u, 1.551 + i * 0.082, 5.611), 3.671, 0.039, 0.068, metal)
    for (let j = 0; j < 4; j++) prop(r, 'rack', x + s * 6.882, z - 3.881 + j * 1.673, -s * Q)
  }
  for (let i = -2; i <= 2; i++) {
    for (let k = 0; k < 3; k++) {
      const u = i * 1.923,
        v = k * 0.911 + 0.968
      r.box(...t(u, v, -4.871), 1.869, 0.901, 0.266, black)
      r.plane(
        ...t(u, v, -4.726),
        1.763,
        0.806,
        i === -1 && k === 1
          ? light(0xfcfaff, 1.236, STYLE.broadcast)
          : light(k % 2 ? 0xc4dae3 : 0xaad6f1, 0.752, STYLE.screen),
        0,
        false,
        false,
      )
      r.box(...t(u + 0.804, v - 0.391, -4.699), 0.079, 0.04, 0.042, red)
    }
    prop(r, 'desk', x + i * 1.626, z - 2.867)
    r.model(i === -1 ? 'phone' : 'crt', ...t(i * 1.626, 0.792, -2.884), 0.173 * i)
    prop(r, 'officechair', x + i * 1.587, z - 1.788, Math.PI + i * 0.167)
  }
  r.area(t(0, 1.866, -4.534), [-8.291, 0, 0], [0, -1.923, 0], 0x68c5ff, 3.43, false)
  r.box(...t(-3.841, 2.232, 4.977), 2.156, 0.664, 0.128, black)
  r.sign('ON   AIR', ...t(-3.84, 2.216, 4.901), 2.02, 0.435, Math.PI, 1.162, 0xff4138)
  prop(r, 'sofa', x + 3.912, z + 4.442, Math.PI)
  prop(r, 'cart', x + 5.512, z + 3.016, 0.882)
  prop(r, 'case', x + 3.978, z + 3.551)
  prop(r, 'vendor', x - 6.663, z + 4.568, Math.PI)
  prop(r, 'bin', x - 5.73, z + 4.52)
  card(r, x - 3.51, z + 1.67, -0.17)
  r.scatter(x, z + 0.913, 1.713, 182, 1)
  r.box(...t(-3.247, 4.764, -1.752), 4.128, 0.976, 2.137, metal)
  r.box(...t(4.083, 4.663, -1.746), 2.411, 0.717, 1.927, steelPipe)
  r.tube(t(2.641, 4.286, 0.383), t(2.641, 11.847, 0.383), 0.051, steelPipe)
  for (let i = 0; i < 8; i++)
    r.tube(t(1.923, 8.841 + i * 0.291, 0.38), t(3.362, 8.841 + i * 0.291, 0.38), 0.022, steelPipe, 6)
}
function cooler(r: Room, x: number, z: number) {
  r.wall(x, z, 2.437, 5.228, metal, 0, 1.885)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 14; j++) r.box(x + s * 1.246, 0.311 + j * 0.089, z, 0.117, 0.053, 4.716, charcoal)
    r.box(x + s * 1.218, 0.176, z, 0.197, 0.27, 5.37, black)
    r.tube([x, 1.84, z + s * 1.261], [x, 1.953, z + s * 1.261], 1.022, charcoal, 16)
    r.box(x, 1.917, z + s * 1.261, 1.551, 0.062, 1.541, black)
    for (let j = 0; j < 8; j++)
      r.box(x, 1.954 + j * 0.004, z + s * 1.261, 0.03, 0.039, 1.984, steelPipe, (j * Math.PI) / 8)
    r.box(x + s * 1.245, 1.711, z + 0.607, 0.141, 0.096, 0.217, mercury)
  }
  r.shade(x, z, 2.441, 4.231, 0.69)
}
export function city(r: Room) {
  skyline(r)
  const roof = wet(recolor(asphalt, 0x54505c), 0.481)
  r.ground(0, 0, 72, 72, roof)
  r.box(0, -22, 0, 71.946, 44, 71.946, concrete, 0, false, false, 15)
  for (let i = 0; i < 4; i++) {
    const t = local(0, 0, i * Q)
    const [x, , z] = t(0, 0, 34.412)
    r.wall(x, z, 69.434, 0.373, concrete, i * Q, 0.713)
    r.box(...t(0, 0.723, 34.419), 69.463, 0.087, 0.542, metal, i * Q)
    for (let j = -4; j <= 4; j++) {
      r.box(...t(j * 7.922, 1.074, 34.422), 0.172, 0.627, 0.184, charcoal, i * Q)
      r.box(...t(j * 7.922, 1.411, 34.422), 0.226, 0.192, 0.222, j % 2 === 0 ? flare : mercury, i * Q)
    }
  }
  aerial(r)
  studio(r)
  const px = -9.983,
    pz = 12.524
  terrain(
    r,
    px,
    pz,
    19.418,
    19.418,
    material(0x4c5453, 'cement', 3.711, 0.64, 0.416, STYLE.pad, 0, 0.28),
    0.014,
  )
  for (let j = 0; j < 16; j++) {
    const [x, , z] = local(px, pz, (j * TAU) / 16)(0, 0, 9.117)
    r.box(x, 0.072, z, 0.491, 0.138, 0.483, charcoal)
    r.box(x, 0.167, z, 0.32, 0.074, 0.326, j % 4 ? mercury : red)
    if (j % 4 === 0) r.area([x, 0.766, z], [0.814, 0, 0], [0, 0, 0.784], 0xff4f1e, 3.45, false)
  }
  for (let j = 0; j < 23; j++) {
    stripe(r, px + 7.236, 24 - j * 2.38, 0.151, 1.486, ochre)
    stripe(r, 18.612, 24 - j * 2.38, 0.144, 1.652, white)
  }
  for (let j = 0; j < 4; j++) {
    cooler(r, 25.21, -24 + j * 6.994)
    cooler(r, -26.461, 13.906 - j * 8.961)
    r.box(-25.18, 0.688, 9.356 - j * 8.961, 1.566, 1.373, 5.721, steelPipe)
    r.block(-25.18, 9.356 - j * 8.961, 1.566, 5.721, 0, 1.38)
  }
  dish(r, -24.313, 25.462, 0.377, 1.267)
  dish(r, 26.912, 17.397, -1.064, 1.384)
  dish(r, 24.721, 25.276, -0.633, 0.92)
  dish(r, -1.615, -23.641, 0.871, 1.549)
  for (const s of [-1, 1]) {
    r.mass(8.543 + s * 5.499, 2.333, 4.71, 0.174, 4.664, 0.176, charcoal)
    r.box(8.543 + s * 5.499, 4.688, 4.71, 0.813, 0.223, 0.552, metal)
    r.lamp(8.543 + s * 5.499, 4.91, 48, 0x87e3ff, 4.51)
  }
  for (let i = 0; i < 7; i++) prop(r, 'barrel', -18.093 + r.r() * 2.461, -22.337 + r.r() * 5.233, r.r())
  for (let i = 0; i < 6; i++) prop(r, 'carton', 12.922 + i * 0.674, -4.814, r.r())
  prop(r, 'bench', 5.217, -4.727)
  prop(r, 'chair', -0.134, 12.137, 0.164)
  prop(r, 'vendor', 17.536, -7.493, Q)
  prop(r, 'pallet', -17.616, -26.041, 0.325)
  r.model('crt', -0.203, 0.473, 12.16, 0.179)
}
