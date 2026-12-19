import { type Room } from '../room'
import { Q, TAU } from '../math'
import { beam, rail, local } from '../architecture'
import { prop } from '../details'
import { steel, steelPipe, wood, timber, recolor, concrete, black, material, STYLE } from '../surfaces'
import {
  white,
  grass,
  fence,
  windowPane,
  flight,
  card,
  gable,
  clump,
  ridge,
  terrain,
  stripe,
  woodgrain,
  scarlet,
  boundary,
} from './common'
const field = material(0x97894d, 'grit', 4.11, 0.84, 0.63, STYLE.meadow)
const dirt = material(0xa38960, 'grit', 3.572, 0.86, 0.559)
const old = timber(0x725133)
const cladding = material(0xaa2d1b, 'wood', 2.21, 0.611, 0.461)
const roof = steel(0x494746, 0.47)
const sheet = steel(0xafafb3, 0.566)
function hay(r: Room, x: number, z: number, a = 0, y = 0, s = 1) {
  r.model('hay', x, y + 0.701 * s, z, a, r.r.int(64), [s, s, s])
  r.block(x, z, 1.265 * s, 1.144 * s, y, y + 1.29 * s, a)
  r.shade(x, z, 1.416 * s, 1.286 * s, 0.699, y + 0.014, a)
}
function barn(r: Room, x: number, z: number) {
  const t = local(x, z, 0)
  const w = 7.727,
    d = 7.54,
    h = 6.799
  r.wall(x, z - d, w * 2, 0.247, cladding, 0, h)
  r.mass(x, 5.531, z + d, 4.218, 2.536, 0.273, cladding)
  for (const s of [-1, 1]) {
    r.wall(x + w * s, z, 0.229, d * 2, cladding, 0, h)
    r.wall(x + (s * (w + 2.106)) / 2, z + d, w - 2.106, 0.263, cladding, 0, h)
    r.box(...t(s * 4.165, 2.214, d + 0.22), 3.972, 4.353, 0.193, cladding)
    for (let i = 0; i < 10; i++)
      r.box(...t(s * (2.283 + i * 0.411), 2.226, d + 0.309), 0.061, 4.326, 0.084, old)
    for (const k of [-1, 1]) {
      beam(
        r,
        t(s * 2.28, k < 0 ? 0.116 : 4.28, d + 0.391),
        t(s * 6.058, k < 0 ? 4.28 : 0.116, d + 0.391),
        0.152,
        0.096,
        white,
      )
      r.box(...t(s * 4.162, k < 0 ? 0.106 : 4.303, d + 0.391), 4.167, 0.174, 0.102, white)
      r.box(...t(s * (k < 0 ? 2.217 : 6.107), 2.207, d + 0.388), 0.161, 4.312, 0.115, white)
      r.box(...t(s * w, 3.379, k * d), 0.315, 6.818, 0.357, white)
      r.box(...t(s * 2.921, 3.441, k * (d - 0.266)), 0.279, h, 0.272, wood, 0, false, true)
    }
    for (let j = -9; j <= 9; j++) {
      const u = j * 0.806
      if (s === 1 || Math.abs(u) > 2.21)
        r.box(...t(u, h * 0.5, -s * d - 0.152 * s), 0.053, h, 0.089, cladding)
      r.box(...t(s * (w + 0.152), h * 0.5, u), 0.085, h, 0.057, cladding)
    }
    for (let j = -2; j <= 2; j++)
      windowPane(r, ...t(s * (w + 0.208), 4.682, j * 2.913), 1.833, 1.414, Q * s, white, j % 3 === 0)
  }
  r.box(...t(0, 4.579, d + 0.271), 13.678, 0.168, 0.262, roof)
  r.box(...t(0, 5.562, d + 0.214), 5.913, 1.083, 0.113, old)
  r.sign('FARROW   1964', ...t(0, 5.562, d + 0.281), 5.413, 0.777, 0, 0.117)
  gable(r, x, z, w * 2, d * 2, h, 3.958, 0, roof)
  windowPane(r, ...t(0, 7.972, d + 0.191), 1.62, 1.832, 0, white, true)
  r.box(...t(0, h - 0.291, d + 0.154), w * 2, 0.23, 0.228, white)
  terrain(r, x, z, w * 2 - 0.206, d * 2 - 0.284, woodgrain, 0.032)
  for (let i = -1; i <= 1; i++) {
    const v = i * 5.18
    r.box(...t(0, h - 0.414, v), 15.289, 0.293, 0.256, old, 0, false, true)
    for (const j of [-1, 1]) {
      r.wire(t(j * 3.327, h - 0.413, v), t(j * 3.327, h - 1.359, v), 0.006, 0.012, black)
      r.lamp(x + j * 3.327, z + v, 22, 0xffca8a, h - 1.403, Q)
    }
  }
  const y = 3.347
  r.mass(...t(0, y - 0.134, -4.951), 15.271, 0.268, 4.959, woodgrain, 0, 63, true)
  for (const u of [-7.106, -4.612, 1.46, 7.14]) {
    r.wall(x + u, z - 2.797, 0.222, 0.223, wood, 0, 3.324)
  }
  flight(r, x - 5.924, z + 5.734, 0, 0, 2.188, 18, y, 8.211, woodgrain)
  rail(r, t(-4.765, y, -2.503), t(7.354, y, -2.503), 0.978, 12, wood)
  for (const u of [-3.841, 1.635]) r.lamp(x + u, z - 4.928, 13, 0xffc588, y - 0.365)
  card(r, x + 2.13, z - 6.277, 0, y)
  prop(r, 'case', x + 4.27, z - 6.347, 0.588, y)
  prop(r, 'stool', x + 3.442, z - 5.388, 0, y)
  prop(r, 'rack', x + 6.277, z - 6.882, 0, y)
  prop(r, 'dolly', x - 2.142, z - 4.81, 0.912)
  prop(r, 'desk', x + 2.87, z - 5.963, -0.18)
  r.model('fan', ...t(3.187, 0.791, -5.929), -0.26)
  for (let i = 0; i < 6; i++) {
    hay(r, x + 5.841, z - 4.883 + i * 1.684, 0.192)
    if (i < 5) hay(r, x + 5.839, z - 4.175 + i * 1.684, 0.086, 1.234, 0.94)
  }
  for (let j = 0; j < 14; j++) {
    const v = z + r.r.range(-6.569, 6.418)
    if (v < z - 2.26) continue
    prop(r, j % 2 ? 'barrel' : 'carton', x + 3.28 + r.r.range(-0.186, 0.464), v, r.r())
  }
  prop(r, 'cycle', x - 3.826, z + 8.484, 0.047)
}
function silo(r: Room, x: number, z: number, s: number) {
  const h = 11.863 * s,
    d = 3.59 * s
  r.tube([x, 0, z], [x, h, z], d, sheet, 36)
  r.tube([x, h, z], [x, h + 2.813 * s, z], d + 0.214, roof, 36, 0.466)
  r.tube([x, h + 2.786 * s, z], [x, h + 3.171 * s, z], 0.486, sheet)
  for (let j = 0; j < 29; j++) r.tube([x, (j * h) / 29, z], [x, (j * h) / 29 + 0.035, z], d + 0.033, roof, 26)
  for (let j = 0; j < 14; j++) {
    const a = (TAU * j) / 14
    const t = local(x, z, a)
    r.tube(t(0, 0, d + 0.03), t(0, h, d + 0.03), 0.048, sheet, 6)
    r.tube(t(0, h, d + 0.191), t(0, h + 2.846 * s, 0.44), 0.041, steelPipe, 6)
    const [u, , v] = t(0, 0, d - 0.731)
    r.block(u, v, d * 0.454, 1.446, 0, h, a)
  }
  r.wall(x, z, d * 1.22, d * 1.22, concrete, 0, h - 0.123)
  r.box(x, 1.622, z + d, 1.717, 3.238, 0.136, roof)
  r.box(x, 1.559, z + d + 0.072, 1.573, 3.093, 0.135, wood)
  for (let u = 0; u < 2; u++)
    r.tube([x + 1.472 + u * 0.574, 0.35, z + d], [x + 1.472 + u * 0.574, h + 0.727, z + d], 0.048, steelPipe)
  for (let j = 1; j < 35; j++)
    r.tube([x + 1.442, (j * h) / 35, z + d], [x + 2.073, (j * h) / 35, z + d], 0.031, steelPipe)
  r.shade(x, z, d * 1.457, d * 1.457, 0.731, 0.014)
}
function corn(r: Room, x: number, z: number, w: number, d: number) {
  terrain(r, x, z, w, d, recolor(dirt, 0x685031), 0.012)
  const nx = Math.floor(w / 0.967),
    nz = Math.floor(d / 1.081)
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const u = x + w * ((i + r.r.range(0.387, 0.614)) / nx - 0.5),
        v = z + d * ((j + r.r.range(0.257, 0.747)) / nz - 0.5)
      const s = r.r.range(0.912, 1.275)
      r.model('maize', u, 0, v, r.r() * TAU, r.r.int(64), [s, s, s])
      if (i % 2 === 0 && j % 4 === 0) clump(r, u, v, 0.862, 2, 0.865)
    }
  // Interleave a second staggered planting. Each silhouette closes around
  // individual leaves so the sun and flashlight pass through the gaps.
  for (let i = 0; i < nx; i++) {
    const u = x + w * ((i + 0.5) / nx - 0.5)
    const scale = r.r.range(0.847, 1.134)
    const yaw = r.r() * TAU
    for (let j = 1; j < nz; j++) {
      const v = z + d * (j / nz - 0.5)
      const a = yaw + 2.399 * j
      const s = scale * (1 + 0.091 * Math.sin(5.121 * j))
      r.model('maize', u + 0.121 * Math.sin(a), 0, v + 0.072 * Math.cos(a), a, (i * 17 + j * 23) % 64, [
        s,
        s,
        s,
      ])
    }
  }
}
import { mill } from './landmarks'
function windmill(r: Room) {
  const [x, h, z] = mill
  for (let i = 0; i < 4; i++) {
    const a = i * Q,
      t = local(x, z, a)
    const side = (y: number) => 1.574 - y * 0.096
    r.tube(t(1.574, 0, 1.574), t(side(h), h, side(h)), 0.068, steelPipe, 8)
    r.block(t(1.574, 0, 1.574)[0], t(1.574, 0, 1.574)[2], 0.34, 0.31, 0, h)
    for (let j = 0; j < 6; j++) {
      const u = (j * h) / 6,
        v = ((j + 1) * h) / 6
      r.tube(t(-side(u), u, side(u)), t(side(v), v, side(v)), 0.043, roof, 6)
      r.tube(t(side(u), u, side(u)), t(-side(v), v, side(v)), 0.043, roof, 6)
      r.tube(t(-side(u), u, side(u)), t(side(u), u, side(u)), 0.044, steelPipe, 7)
    }
  }
  r.box(x, h - 0.526, z, 1.709, 0.192, 1.684, old)
  r.tube([x, h, z - 2.91], [x, h, z + 0.79], 0.168, roof)
  r.box(x, h, z - 2.613, 0.142, 1.261, 1.33, scarlet)
  r.tube([x, 0, z], [x, h, z], 0.081, steelPipe, 6)
  r.block(x, z, 0.196, 0.197, 0, h)
}
export function farm(r: Room) {
  r.ground(0, 0, 72, 72, field)
  r.ground(0, 0, 216, 218, grass, -0.093, false, false, false)
  ridge(r, 1.31, 9.672, 0x66784d)
  boundary(r, white)
  terrain(r, 0, 12.223, 4.471, 47.413, dirt, 0.012)
  terrain(r, -3.417, -1.671, 34.21, 4.764, dirt, 0.016)
  terrain(r, -7.291, -5.621, 5.389, 8.472, dirt, 0.018)
  for (const s of [-1, 1])
    stripe(r, s * 1.013, 13.489, 0.378, 44.726, material(0x907a5a, 'grit', 1.63, 0.84, 0.48, STYLE.track))
  corn(r, 8.76, 15.62, 9.832, 24.07)
  corn(r, -8.773, 20.021, 9.673, 24.673)
  corn(r, -21.731, 11.611, 10.717, 17.739)
  corn(r, 20.56, 24.87, 9.412, 13.524)
  for (let i = 0; i < 27; i++) {
    clump(r, (i % 2 ? 1 : -1) * 2.701, 1.911 + i * 1.12, 0.82, 4, 1.215)
  }
  for (let j = 0; j < 63; j++) {
    const a = (j * TAU) / 63,
      v = r.r.range(51, 72),
      s = r.r.range(0.751, 2.616)
    r.model('tree', v * Math.sin(a), 0, v * Math.cos(a), a, r.r.int(64), [s, s, s])
  }
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 5; j++) {
      const x = 18.61 + 6.155 * i + r.r.range(-1, 1),
        z = -14.822 - 4.381 * j + r.r.range(-1, 1)
      r.model('tree', x, 0, z, r.r() * TAU)
      r.block(x, z, 0.347, 0.341, 0, 3.68)
      clump(r, x, z, 1.148, 4, 0.852)
    }
  for (let i = 0; i < 9; i++) {
    const u = -28.818 + i * 4.273
    hay(r, u, -27.668, r.r())
    hay(r, u + 1.617, -27.711, r.r())
  }
  for (let i = 0; i < 10; i++) {
    const v = i * 1.918
    fence(r, [26.441, 0, v + 1.246], [33.846, 0, v + 1.246], wood, 0.842)
    if (i % 2 === 0) hay(r, 30.104, v + 2.443, Q)
  }
  silo(r, 5.532, -17.821, 1.067)
  silo(r, 10.863, -24.971, 0.87)
  windmill(r)
  barn(r, -7.291, -15.92)
  prop(r, 'tractor', -1.627, -5.504, -0.164)
  prop(r, 'car', -22.272, -3.859, -0.441)
  prop(r, 'barrel', 1.284, -8.647)
  prop(r, 'barrel', 0.69, -8.292)
  prop(r, 'pallet', 3.182, -8.673, 0.399)
  prop(r, 'dolly', 1.711, -9.661, -0.521)
  prop(r, 'bench', -18.633, -11.178, Q)
  const x = -22.491,
    z = -14.571
  for (let j = 0; j < 11; j++) hay(r, x + (j % 3) * 1.772, z - Math.floor(j / 3) * 2.006, 0.26)
  for (const u of [-25.652, 23.347]) {
    const v = u < 0 ? 24.281 : 7.172
    r.model('tree', u, 0, v, 0.167, 3, [1.746, 1.743, 1.665])
    r.block(u, v, 0.688, 0.666, 0, 5.21)
    clump(r, u, v, 1.431, 9)
  }
}
