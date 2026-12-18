import { lantern } from './landmarks'
import type { Room } from '../room'
import { local, rail, beam } from '../architecture'
import { Q, TAU } from '../math'
import { concrete, light, wood, material, steel, steelPipe, plaster, brass, STYLE, stone } from '../surfaces'
import { prop } from '../details'
import {
  fence,
  cabin,
  gable,
  card,
  stand,
  flight,
  boulder,
  windowPane,
  terrain,
  clump,
  water,
  grass,
  woodgrain,
  white,
  navy,
  charcoal,
} from './common'

const plank = material(0xa6a18d, 'wood', 2.86, 0.745, 0.376, STYLE.plank)
const jacket = material(0xd7d5c8, 'cement', 2.351, 0.739, 0.475)
const vermilion = material(0xa52c19, 'cement', 2.35, 0.727, 0.487)

function lighthouse(r: Room, x: number, z: number) {
  const t = local(x, z, 0)
  const band = 2.59
  for (let i = 0; i < 5; i++) {
    const bottom = i * band
    const R = 2.634 - i * 0.159
    r.tube(t(0, bottom, 0), t(0, bottom + band, 0), R, i % 2 ? vermilion : jacket, 48, R - 0.159)
    r.tube(t(0, bottom, 0), t(0, bottom + 0.082, 0), R + 0.029, steelPipe, 48, R + 0.033)
    for (let k = 0; k < 4; k++) {
      const a = k * Q + (i % 2) * 0.54
      const w = local(x, z, a)
      windowPane(r, ...w(0, bottom + 1.45, R - 0.075), 0.54, 0.927, a, charcoal, i > 3)
    }
  }
  for (let j = 0; j < 12; j++) {
    const [u, , v] = local(x, z, (TAU * j) / 12)(0, 0, 2.338)
    r.block(u, v, 1.242, 0.499, 0, 13, (TAU * j) / 12)
  }
  r.box(x, 6.5, z, 3, 13, 3, plaster, 0, false, true)
  r.rects.slice(-6).forEach((f) => (f.back = true))
  r.tube(t(0, 0, 0), t(0, 0.373, 0), 2.793, concrete, 48, 2.713)
  r.shade(x, z, 4.22, 4.22, 0.72, 0.014)
  const lamp = light(0xffdc91, 6.68, 0)
  r.tube(t(0, 12.896, 0), t(0, 13.36, 0), 2.193, charcoal, 40, 2.825)
  r.tube(t(0, 13.348, 0), t(0, 13.49, 0), 2.834, vermilion, 40)
  r.tube(t(0, 13.484, 0), t(0, 13.882, 0), 1.857, white, 40)
  r.tube(t(0, 13.866, 0), t(0, 16.064, 0), 0.633, lamp, 20)
  r.tube(t(0, 15.995, 0), t(0, 16.249, 0), 2.174, charcoal, 32)
  r.tube(t(0, 16.242, 0), t(0, 17.817, 0), 2.078, vermilion, 32, 0.211)
  r.tube(t(0, 17.43, 0), t(0, 19.63, 0), 0.061, brass)
  for (let j = 0; j < 16; j++) {
    const a = (TAU * j) / 16,
      w = local(x, z, a),
      pt = local(x, z, a + TAU / 16)
    r.tube(w(0, 13.47, 1.878), w(0, 16.128, 1.878), 0.062, charcoal, 7)
    r.tube(w(0, 13.4, 2.746), w(0, 14.556, 2.746), 0.039, steelPipe, 6)
    for (const h of [13.556, 14.028, 14.558]) r.tube(w(0, h, 2.746), pt(0, h, 2.746), 0.033, charcoal, 6)
    r.tube(w(0, 15.319, 1.884), pt(0, 15.319, 1.884), 0.028, charcoal, 6)
    if (j % 2 === 0) r.tube(w(0, 16.258, 2.153), w(0, 17.834, 0.122), 0.038, charcoal, 6)
  }
  // Four flights turn around the tower. A separate suspended walkway at
  // the top passes above the first landing, ending at the keeper's desk.
  const rise = 2.632,
    top = rise * 4
  const runs = [
    [4, 10.8, 0],
    [2.8, 4, Q],
    [-4, 2.8, 0],
    [-2.8, -4, -Q],
  ]
  for (const [i, [u, v, a]] of runs.entries()) {
    flight(r, x + u, z + v, i * rise, a, 2.4, 15, rise, 5.6, plank)
    const nx = x + (i === 0 || i === 3 ? 4 : -4),
      nz = z + (i < 2 ? 4 : -4),
      h = rise * (i + 1)
    stand(r, nx, nz, h, 2.4, 2.4, plank)
    const sx = i === 0 || i === 3 ? 1 : -1,
      sz = i < 2 ? 1 : -1
    rail(r, [nx + sx * 1.166, h, nz - 1.185], [nx + sx * 1.166, h, nz + 1.185], 0.974, 3)
    const side = i === 0 ? -1 : sz
    rail(r, [nx - 1.18, h, nz + side * 1.163], [nx + 1.18, h, nz + side * 1.163], 0.974, 3)
  }
  r.mass(...t(4, top - 0.117, 1.087), 2.4, 0.234, 7.774, plank, 0, 63, true)
  for (const s of [-1, 1]) {
    rail(r, t(4 + s * 1.164, top, -2.816), t(4 + s * 1.164, top, 4.935), 1.013, 7)
    beam(
      r,
      t(4 + s * 0.794, top - 0.306, 4.96),
      t(4 + s * 0.794, top - 0.306, -2.937),
      0.149,
      0.127,
      charcoal,
    )
    r.tube(t(4 + s * 1.124, top, 4.93), t(0, 12.79, 1.46), 0.03, steelPipe)
  }
  rail(r, t(2.817, top, 4.937), t(5.179, top, 4.937), 1.013, 3)
  card(r, x + 4, z + 4.023, Math.PI, top)
  r.box(...t(5.287, 1.653, 10.766), 2.01, 0.626, 0.136, navy)
  r.sign('VIEWING DECK', ...t(5.291, 1.651, 10.845), 1.819, 0.42, 0, 0.16)
  r.tube(t(5.97, 0, 10.766), t(5.97, 1.421, 10.766), 0.059, steelPipe)
  r.block(x + 5.97, z + 10.77, 0.139, 0.154, 0, 1.6)
  prop(r, 'barrel', x + 0.79, z + 3.153)
}
function keeper(r: Room) {
  const x = 6.962,
    z = -12.477
  const t = cabin(r, x, z, 10.66, 8.36, 3.02, 0, plank, navy, 2.17)
  gable(r, x, z, 10.66, 8.36, 3.021, 2.33, 0, steel(0x42505a, 0.54))
  terrain(r, x, z, 10.41, 8.082, woodgrain, 0.027)
  for (const s of [-1, 1]) {
    windowPane(r, ...t(3.143 * s, 1.72, 4.332), 2.49, 1.39)
    for (let i = -1; i <= 1; i++) windowPane(r, ...t(5.49 * s, 1.718, i * 2.476), 1.717, 1.348, s * Q)
    prop(r, 'bookcase', x + s * 3.541, z - 3.626)
    prop(r, 'chair', x + 2.376, z + 0.81 * s, s > 0 ? Math.PI : 0.143)
  }
  r.mass(...t(2.844, 3.167, -2.13), 0.832, 6.334, 0.792, concrete)
  r.box(...t(2.844, 6.301, -2.13), 1.012, 0.241, 0.997, charcoal)
  r.sign('HOLLOW  POINT', ...t(0, 2.828, 4.322), 2.762, 0.349, 0, 0.15, 0x213649)
  prop(r, 'desk', x, z - 3.53)
  r.model('phone', ...t(0.499, 0.781, -3.514), 0.49)
  r.model('crt', ...t(-0.327, 0.781, -3.603), 0.034)
  r.model('clock', ...t(0, 2.271, -3.999))
  prop(r, 'table', x + 2.318, z)
  prop(r, 'lamp', x - 4.521, z + 3.474)
  prop(r, 'sofa', x - 4.544, z + 1.56, Q)
  prop(r, 'rack', x + 4.315, z + 3.39, Math.PI)
  prop(r, 'case', x - 1.44, z + 2.21, -0.122)
  prop(r, 'bench', x + 3.521, z + 4.85)
  prop(r, 'cycle', x - 3.021, z + 4.712, 0.132)
  r.shade(x, z, 9.31, 7.921, 0.45, 0.011)
}
function dock(r: Room) {
  const deck = material(0x977d62, 'wood', 3.111, 0.659, 0.427, STYLE.plank)
  const end = 34.64
  r.ground(25.32, 3.4, 18.64, 5, deck, 0.036)
  r.box(25.32, -0.071, 3.4, 18.64, 0.207, 5, wood, 0, false, true, 15)
  for (let j = 0; j <= 53; j++) r.box(16.113 + j * 0.3486, 0.038, 3.4, 0.012, 0.008, 4.992, navy)
  for (const v of [0.989, 5.815]) {
    for (let j = 0; j < 7; j++) {
      const u = 16.323 + 2.997 * j
      r.tube([u, -4.711, v], [u, 0.916, v], 0.124, wood)
      r.box(u, 0.952, v, 0.29, 0.086, 0.276, steelPipe)
      r.block(u, v, 0.249, 0.242, 0, 1.07)
      if (j < 6) r.wire([u, 0.818, v], [u + 2.997, 0.818, v], 0.276, 0.038, wood, 9)
    }
    r.block(25.241, v, 18.71, 0.171, 0, 1.01)
  }
  rail(r, [end, 0, 0.972], [end, 0, 5.752], 0.942, 4)
  for (let i = 0; i < 5; i++) {
    prop(r, 'carton', 25.377 + r.r() * 3.032, 0.911 + r.r() * 0.728, r.r())
  }
  for (let i = 0; i < 4; i++) prop(r, 'barrel', 19 + i * 1.01, 5.212)
  prop(r, 'bench', 33.748, 3.438, -Q)
  for (const u of [20.346, 29.53]) {
    r.model('skiff', u, -1.589, -1.172, Q, r.r.int(64), [1, 1, 1], 0.025, 0.014, 0x1e7584)
    for (const s of [-1, 1])
      r.wire([u + s * 1.701, -1.102, -0.672], [u + s * 1.89, 0.812, 1.03], 0.127, 0.019, wood)
  }
}
export function coast(r: Room) {
  water(r, -1.459)
  r.ground(-4, 6.52, 40, 59.8, grass)
  r.box(-4, -1.814, 6.52, 40, 3.62, 59.8, stone, 0, false, true, 15)
  terrain(r, 0.092, 12.321, 3.46, 47, recolorStone, 0.012)
  terrain(r, 0.651, -3.412, 23.548, 3.131, recolorStone, 0.014)
  terrain(r, -3.603, -6.65, 3.41, 8.9, concrete, 0.017)
  terrain(r, 7.464, 3.477, 16.811, 3.621, recolorStone, 0.019)
  terrain(r, 7.058, -5.948, 3.687, 6.05, concrete, 0.02)
  fence(r, [-23.82, 0, 34.56], [-23.82, 0, -23])
  fence(r, [-23.82, 0, -23], [15.82, 0, -23])
  fence(r, [-23.82, 0, 34.56], [15.82, 0, 34.56])
  fence(r, [15.82, 0, -23], [15.82, 0, 0.926])
  fence(r, [15.82, 0, 5.867], [15.82, 0, 34.56])
  // Several low sea stacks share a shelf. Leave a stretch of open horizon.
  for (const [x, z, radius, high] of [
    [48, 39, 9, 6],
    [76, -36, 15, 13],
    [-58, -26, 21, 9],
    [-17, -81, 10, 9],
    [-42, 49, 7, 6],
    [86, -91, 19, 8],
  ]) {
    for (let i = 0; i < 26; i++) {
      const a = r.r() * TAU,
        rad = r.r.range(0, radius * 1.24)
      const s = r.r.range(0.12, 0.56) * radius
      boulder(
        r,
        x + rad * Math.sin(a),
        -3,
        z + rad * Math.cos(a),
        s,
        high * r.r.range(0.38, 1.213) * (1.211 - (rad / radius) * 0.741) + 1.5,
        s * r.r.range(0.84, 1.5),
        0x3d4446,
      )
    }
  }
  for (let i = 0; i < 52; i++) {
    const side = i % 2 ? 1 : -1,
      z = -23.6 + (i / 52) * 60
    if (side > 0 && z > -6 && z < 10) continue
    const s = r.r.range(1.1, 3.63)
    boulder(r, side * (21 + s * 0.663) - 4, -3.1, z, s, 2.412 + r.r() * 1.61, s * 1.337)
    clump(r, -4 + side * 18, z, 1.72, 4, 1.421)
    if (i % 3 === 0 && z > 1) {
      const x = -4 + side * r.r.range(9, 16)
      boulder(r, x, -0.11, z, s * 0.412, s * 0.486, s * 0.438, 0x525452, true)
      clump(r, x, z, s, 6, 1.65)
    }
  }
  for (let i = 0; i < 16; i++) boulder(r, -25 + i * 2.852, -3.288, -25.873, 3.539, 3.248, 2.635)
  for (let i = 0; i < 13; i++) clump(r, 2.684 * (i % 2 ? 1 : -1), i * 2.226 + 2.835, 0.981, 9)
  lighthouse(r, lantern[0], lantern[2])
  keeper(r)
  dock(r)
  prop(r, 'skiff', -10.412, 18.393, 0.39)
  prop(r, 'bench', -20.018, 10.397, -Q)
  prop(r, 'bench', -16.683, -19.44, Math.PI)
  for (let i = 0; i < 5; i++) prop(r, 'barrel', -19.522 + r.r() * 2.618, -7 + i * 1.1)
}
const recolorStone = material(0xa49c86, 'grit', 2.646, 0.83, 0.54)
