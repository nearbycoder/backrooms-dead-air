import { Room, place } from './room'
import { profiles } from './profiles'
import { Q, TAU, rot, add } from './math'
import { paint, material, light, timber, concrete, steelPipe, dark, stone, wood } from './surfaces'

const ink = paint(0x14262d),
  teal = paint(0x177d82),
  peach = paint(0xf06040),
  cream = paint(0xd8cdb2),
  melamine = timber(0xa17245)
export const STORE_START = { x: 0.72, z: 6.25, yaw: 0.043, pitch: -0.035 }
function shelf(r: Room, x: number, z: number, w: number, heading: string, a = 0, tall = false) {
  const t = (dx: number, y: number, dz: number) => add([x, 0, z], rot([dx, y, dz], a))
  const H = tall ? 2.05 : 1.39,
    n = tall ? 5 : 3
  r.block(x, z, w, 0.59, 0, H, a)
  r.shade(x, z, w * 0.71, 0.68, 0.8, 0.006, a)
  r.box(x, H * 0.5, z, w, H, 0.114, ink, a, false, true)
  for (const dx of [-w / 2, w / 2])
    r.box(...t(dx, H * 0.5, 0), 0.053, H + 0.04, 0.61, melamine, a, false, true)
  for (let j = 0; j <= n; j++) {
    const y = 0.18 + j * 0.34
    r.box(...t(0, y, 0), w, 0.036, 0.576, melamine, a, false, j === 0 || j === n)
    for (const side of [-1, 1]) {
      r.box(...t(0, y + 0.025, 0.284 * side), w, 0.068, 0.017, j === n ? peach : ink, a)
      if (j < n) {
        const count = Math.floor((w - 0.07) / 0.174)
        for (let i = 0; i < count; i++) {
          if (r.r() < 0.088) continue
          const pos = t((i - (count - 1) / 2) * 0.174, y + 0.158, side * r.r.range(0.16, 0.23))
          const yaw = a + (side < 0 ? Math.PI : 0)
          const k = r.r.int(48)
          r.box(...pos, 0.15, 0.25, 0.045, k % 3 === 0 ? cream : dark, yaw, false, false, 31)
          r.sign('box:' + k, ...add(pos, rot([0, 0, 0.023], yaw)), 0.146, 0.244, yaw)
        }
      }
    }
  }
  r.box(...t(0, H - 0.093, 0), w, 0.2, 0.12, teal, a)
  for (const side of [-1, 1])
    r.sign(
      heading,
      ...t(0, H - 0.088, 0.067 * side),
      Math.min(w - 0.08, 1.65),
      0.17,
      a + (side < 0 ? Math.PI : 0),
      0.16,
    )
}
function counter(r: Room) {
  const x = 4.24,
    z = 1.6
  r.mass(x, 0.495, z, 4.37, 0.99, 0.92, teal)
  r.box(x, 1.04, z, 4.49, 0.106, 1.01, cream, 0, true, true)
  r.box(x, 0.13, z, 4.41, 0.2, 0.94, ink)
  for (let i = 0; i < 4; i++) r.box(x, 0.72 + i * 0.055, z + 0.467, 4.37, 0.024, 0.013, i % 2 ? peach : cream)
  r.sign('return', 3.22, 0.49, z + 0.47, 1.42, 0.29)
  r.box(3.22, 0.32, z + 0.48, 0.78, 0.12, 0.05, ink)
  r.shade(x, z, 3.23, 1.24, 0.78)
  r.model('register', 4.11, 1.096, 1.64, 0.15, 0)
  r.model('crt', 5.98, 1.096, 1.73, -0.38, 3).station = 'stockroom'
  r.model('phone', 4.86, 1.096, 1.78, -0.17, 2)
  r.model('mug', 3.54, 1.096, 1.62, 0.28, 13)
  for (let j = 0; j < 6; j++) {
    const a = r.r.range(-0.24, 0.24)
    r.box(2.55, 1.12 + j * 0.046, 1.62, 0.32, 0.045, 0.196, j === 2 ? peach : dark, a)
    r.box(2.55, 1.121 + j * 0.046, 1.627, 0.245, 0.027, 0.2, cream, a)
  }
  for (let i = 0; i < 3; i++) r.wire([4.02 + i * 0.19, 1.19, 1.21], [5.9, 0.91, 0.99], 0.43 + i * 0.04, 0.009)
  r.wall(6.07, -1.27, 3.62, 0.43, ink, 0, 1.04)
  r.box(6.07, 1.071, -1.27, 3.79, 0.074, 0.65, melamine)
  r.model('officechair', 4.06, 0, 0.38, Math.PI - 0.19, 9)
  const stations = ['store', 'snow', 'bars', 'stockroom', 'standby'] as const
  for (let i = 0; i < stations.length; i++) {
    r.model('crt', 4.65 + i * 0.66, 1.111, -1.23, r.r.range(-0.09, 0.09), i).station = stations[i]
    r.shade(4.65 + i * 0.66, -1.23, 0.43, 0.35, 0.65, 1.117)
  }
  r.area([5.83, 1.42, -0.87], [2.2, 0, 0], [0, 0.42, 0], 0x5cceff, 2.8, false)
  r.model('bin', 6.99, 0, 1.24, 0, 5)
  r.model('bookcase', 7.48, 0, 4.68, -Q, 17)
  r.block(7.48, 4.68, 0.48, 1.22, 0, 1.93)
  r.model('plant', 2.46, 0, 2.88, -0.04, 16)
  r.shade(2.46, 2.88, 0.46, 0.49, 0.8)
  r.block(2.46, 2.88, 0.41, 0.41, 0, 0.73)
  // Hanging aisle lightbox.
  for (const dx of [-1, 1]) r.tube([4.36 + dx, 2.64, 1.65], [4.36 + dx, r.h, 1.65], 0.009, steelPipe, 6)
  r.box(4.36, 2.58, 1.65, 2.78, 0.47, 0.13, ink, 0, false, true)
  r.sign('checkout', 4.36, 2.58, 1.725, 2.68, 0.395, 0, 0.68)
  r.area([4.36, 2.32, 1.65], [2.51, 0, 0], [0, 0, 0.25], 0xffedc8, 4.2, false)
}
function exterior(r: Room) {
  const tar = material(0x565659, 'road', 4, 0.79, 0.85)
  const stripe = paint(0xe7cb8a)
  r.ground(-24, 3, 32, 49, tar, -0.13)
  r.ground(-9.08, 0.1, 2.16, 18, stone, -0.018)
  r.box(-10.26, -0.088, 0, 0.21, 0.17, 18, concrete)
  for (let i = -6; i <= 6; i++) {
    r.box(-14.3, -0.121, i * 3.25, 6, 0.012, 0.105, stripe)
    r.box(-11.2, -0.042, i * 3.25 + 1.61, 0.22, 0.19, 1.7, concrete)
  }
  for (let i = -4; i < 5; i++) {
    const x = -29 - r.r() * 5,
      z = i * 5.3,
      h = r.r.range(3.1, 5)
    r.box(
      x,
      h * 0.5,
      z,
      5,
      h,
      5.26,
      material(r.r.pick([0xa86850, 0x88786c, 0xb4aea0, 0x944c38]), 'brick', 3.47, 0.8, 0.56),
      0,
      false,
      true,
    )
    r.box(x + 2.52, h - 0.4, z, 0.12, 0.74, 5.25, teal)
    for (let j = -1; j <= 1; j++) {
      r.box(x + 2.534, 1.46, z + j * 1.49, 0.063, 1.76, 1.4, paint(0x243943))
      r.box(x + 2.562, 2.02, z + j * 1.49, 0.042, 0.029, 1.36, light(0xfac896, 1.3))
    }
    r.model('tree', -22.6 + r.r.range(-1, 1), -0.1, z, r.r() * TAU, r.r.int(64), [1.1, 1.22, 1.1])
  }
  for (let i = -3; i <= 3; i++) {
    const z = i * 7.6 + 0.2
    r.tube([-20.3, 0, z], [-20.3, 6.1, z], 0.075, wood)
    r.box(-20.3, 5.84, z, 1.78, 0.11, 0.16, wood)
    for (const dx of [-0.76, -0.17, 0.67])
      r.wire([-20.3 + dx, 5.93, z], [-20.3 + dx, 5.93, z + 7.6], 0.41, 0.022)
  }
  for (const [z, k] of [
    [-5, 2],
    [4.85, 7],
    [11.38, 17],
  ]) {
    r.model('car', -13.98, -0.12, z, Q, k)
    r.shade(-13.98, z, 3.43, 1.43, 0.95, -0.115)
  }
  for (const z of [-4.1, 5.35]) r.tube([-9.51, 0, z], [-9.51, 0.92, z], 0.079, paint(0xdcb137))
}
export function videoStore() {
  const r = new Room('store', { ...profiles.store })
  const h = r.h
  r.ground(0, 1.5, 16, 13)
  r.ground(0.12, 1.5, 16.5, 13.68, r.spec.top, h, true)
  r.wall(8.06, 1.5, 0.14, 13)
  r.wall(0, 8.06, 16, 0.14)
  for (const side of [-1, 1]) {
    r.wall(4.55 * side, -5.06, 6.9, 0.14)
    r.box(4.55 * side, 2.76, -4.974, 6.9, 0.41, 0.042, teal)
    for (let i = 0; i < 3; i++)
      r.box(4.55 * side, 2.47 - i * 0.056, -4.968, 6.9, 0.029, 0.045, i === 1 ? ink : peach)
    r.box(1.09 * side, 1.26, -5, 0.135, 2.54, 0.32, ink, 0, true, true)
    r.box(1.06 * side, 1.26, -4.83, 0.055, 2.55, 0.03, steelPipe)
    r.wall(side * 1.17, -8.56, 0.15, 6.88, paint(0xb0aca1), 0, 2.59)
    r.box(1.073 * side, 0.078, -8.56, 0.049, 0.156, 6.88, ink)
    r.box(0.926 * side, 1.134, -11.94, 0.502, 2.31, 0.135, paint(0xb0aca1))
    r.box(0.724 * side, 1.17, -11.932, 0.126, 2.34, 0.183, ink)
    r.box(0.688 * side, 1.126, -11.829, 0.048, 2.251, 0.027, steelPipe)
    r.block(0.898 * side, -11.924, 0.47, 0.18, 0, 2.6)
    for (let k = 0; k < 4; k++)
      r.box(1.082 * side, 1.7 + k * 0.024, -10.85, 0.044, 0.013, 2.1, k === 0 ? teal : peach)
  }
  r.wall(0, -5.06, 2.2, 0.14, r.spec.wall, 0, h - 2.47, 2.47)
  r.box(0, 2.47, -5, 2.33, 0.113, 0.32, ink, 0, true, true)
  r.box(0, 2.86, -4.93, 1.94, 0.41, 0.099, ink, 0, false, true)
  r.sign('staff', 0, 2.86, -4.872, 1.87, 0.35, 0, 0.48)
  r.ground(0, -8.5, 2.2, 7, stone, 0.001)
  r.ground(0, -8.5, 2.34, 7.05, ink, 2.55, true)
  for (const side of [-1, 1]) r.box(1.084 * side, 2.513, -8.5, 0.042, 0.083, 7.018, ink)
  r.box(0, 2.43, -11.949, 2.23, 0.329, 0.12, paint(0xb0aca1))
  r.box(0, 2.301, -11.925, 1.55, 0.097, 0.194, ink)
  r.box(0, 0.009, -11.936, 1.34, 0.018, 0.132, steelPipe)
  r.lamp(0, -8.89, 10.8, 0xffe1b8, 2.48, Q, 1.37, 0.31)
  r.box(1.067, 1.61, -10.63, 0.082, 0.189, 0.112, cream)
  r.box(1.01, 1.628, -10.63, 0.041, 0.075, 0.03, ink)
  r.tube([1.055, 1.631, -10.63], [1.055, 2.58, -10.63], 0.013, steelPipe)
  for (let i = 0; i < 4; i++) {
    r.model('carton', -0.77, i * 0.318, -6.37, 0.024 * i, 4 + i, [0.83, 0.81, 0.84])
  }
  r.sign('rewind', -2.18, 1.61, -4.975, 0.98, 1.32)
  r.sign('club', 2.22, 1.61, -4.975, 0.98, 1.32)
  r.sign('brand', -4.62, 2.78, -4.935, 4.1, 0.34, 0, 0.21)
  r.sign('brand', 4.62, 2.78, -4.935, 4.1, 0.34, 0, 0.21)
  // Shopfront with transoms, stickers and a street beyond the glass.
  r.block(-8, -0.308, 0.18, 9.384)
  r.block(-8, 7.038, 0.18, 1.924)
  for (const z of [-5, -3.14, -1.28, 0.58, 2.44, 4.3, 6.16, 8]) {
    r.box(-8, h / 2, z, 0.137, h, 0.083, ink, 0, false, true)
  }
  for (const [y, h1] of [
    [0.18, 0.36],
    [0.62, 0.045],
    [2.56, 0.091],
    [3.29, 0.5],
  ]) {
    if (y < 1) {
      r.box(-8, y, -0.35, 0.12, h1, 9.3, ink, 0, true, true)
      r.box(-8, y, 7.08, 0.12, h1, 1.84, ink, 0, true, true)
    } else r.box(-8, y, 1.5, 0.12, h1, 13, ink, 0, true, true)
  }
  r.box(-8, 0.009, 5.23, 0.219, 0.018, 1.784, steelPipe)
  for (let i = 0; i < 7; i++) {
    const z = -4.07 + i * 1.86
    r.box(-7.889, 2.85, z, 0.025, 0.27, 1.75, i % 2 ? peach : teal)
    for (let j = 0; j < (i === 0 ? 13 : i === 2 ? 4 : 1); j++)
      r.box(-7.823, 2.69 - j * 0.068, z, 0.109, 0.022, 1.804, cream, 0, false, true)
  }
  for (let x = -6; x < 8; x += 4.2)
    for (let z = -3; z < 8; z += 4.2) {
      r.lamp(x, z, x < 0 ? 2.4 : 5.2, 0xe3f9ff, h - 0.043, 0, 1.756, 0.556)
    }
  shelf(r, -4.62, -4.32, 3.38, 'horror', 0, true)
  shelf(r, 5.31, -4.32, 4.02, 'thriller', 0, true)
  for (let i = 0; i < 3; i++) shelf(r, -3.86, -1.68 + i * 2.67, 4.17, ['action', 'drama', 'new'][i])
  shelf(r, -4.27, 7.48, 4.9, 'staffpicks', Math.PI, true)
  shelf(r, 3.53, 7.46, 4.5, 'comedy', Math.PI, true)
  for (const [i, text] of ['poster1', 'poster2', 'poster3', 'poster4'].entries()) {
    r.box(7.9, 1.95, -2.22 + i * 2.48, 0.16, 1.73, 1.19, ink)
    r.sign(text, 7.805, 1.95, -2.22 + i * 2.48, 1.09, 1.63, -Q)
  }
  counter(r)
  exterior(r)
  r.model('plant', -7.45, 0, -4.32, 0, 28, [1.26, 1.24, 1.26])
  r.model('bench', -7.24, 0, 1.11, Q, 41)
  r.block(-7.24, 1.11, 0.58, 1.9, 0, 0.82)
  r.model('rack', -1.95, 0, 6.69, 0.28, 2)
  r.block(-1.95, 6.69, 0.77, 0.63, 0, 1.42, 0.28)
  r.model('bin', -7.27, 0, 7.23, 0, 18)
  r.radios.push(place(4.11, 1.64, 1.5))
  return r
}
