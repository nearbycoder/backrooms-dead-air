import { poolIDs } from './ids'
import { tileFalls } from './rubble'
import { Room, place, aperture } from './room'
import { profiles } from './profiles'
import { Q, TAU } from './math'
import {
  material,
  light,
  concrete,
  steelPipe,
  dark,
  plaster,
  STYLE,
  stone,
  brass,
  recolor,
  ivory,
  marble,
  tarnish,
  wet,
} from './surfaces'
import { prop, landing, payphone, tapeTable } from './details'
import { arch, colonnade, skylight, local, rail, windowBank, stepsWithRails } from './architecture'
const azure = recolor(ivory, 0x227b91),
  ice = recolor(ivory, 0xbfdcdb)
export function poolLadder(r: Room, x: number, z: number, a: number, y = 0, depth = 1.48) {
  const t = local(x, z, a)
  for (const s of [-1, 1]) {
    const dx = s * 0.29
    r.tube(t(dx, y, -0.28), t(dx, y + 0.56, -0.28), 0.028, steelPipe)
    for (let i = 0; i < 10; i++) {
      const curve = (i: number) =>
        t(dx, y + 0.56 + 0.27 * Math.sin((i * Math.PI) / 10), -0.014 - 0.27 * Math.cos((i * Math.PI) / 10))
      r.tube(curve(i), curve(i + 1), 0.029, steelPipe)
    }
    r.tube(t(dx, y + 0.56, 0.256), t(dx, y - depth, 0.256), 0.029, steelPipe)
    r.tube(t(dx, y + 0.003, -0.28), t(dx, y + 0.035, -0.28), 0.082, steelPipe)
  }
  for (let y0 = y - 0.18; y0 > y - depth; y0 -= 0.302)
    r.box(...t(0, y0, 0.256), 0.58, 0.038, 0.082, steelPipe, a)
}
function skylitPool(r: Room, n: number) {
  const antique = n === 14
  const t = antique ? marble : ivory
  r.spec.h = antique ? 8.25 : 6.1
  r.spec.wall = t
  r.rim()
  r.spec.sun = antique ? [-0.16, 0.97, 0.21] : [-0.52, 0.81, 0.42]
  r.ground(0, 0, 24, 24, r.spec.floor)
  skylight(
    r,
    antique ? -0.6 : -1.71,
    -1,
    antique ? 10.6 : 9.1,
    antique ? 10.6 : 11.26,
    r.spec.top,
    antique ? brass : plaster,
    2.61,
    antique,
  )
  if (antique) {
    for (let i = 0; i < 16; i++) {
      const a = (TAU * i) / 16,
        x = 8.4 * Math.sin(a),
        z = 8.4 * Math.cos(a)
      r.tube([x, 0.55, z], [x, r.h - 0.63, z], 0.421, marble, 18, 0.311)
      r.block(x, z, 0.896, 0.896)
      for (const [y, w, h] of [
        [0.29, 1.138, 0.58],
        [0.68, 1.028, 0.23],
        [r.h - 0.18, 1.238, 0.36],
        [r.h - 0.45, 1.034, 0.22],
        [r.h - 0.62, 0.907, 0.16],
      ]) {
        r.box(x, y, z, w, h, w, t, a, true, true)
        r.box(x, y + h * 0.45, z, w + 0.038, 0.052, w + 0.038, brass, a)
      }
    }
    for (let i = 0; i < 4; i++) {
      const t = local(0, 0, Q * i)
      rail(r, t(-1.8, 0, -6.33), t(1.8, 0, -6.33), 0.76, 3, brass)
    }
    r.floats.push(place(-1.24, 1.98, 0.23, 0.51), place(3.06, -2.38, 0.23, 0.1))
    tapeTable(r, 5.5, 4.27, -0.74)
  } else {
    colonnade(r, -4.68, 0, 4.46, 4, 0.84, 1.01, 2.48, 1.94, Q)
    colonnade(r, 4.68, 0, 4.46, 4, 0.84, 1.01, 2.48, 1.94, Q)
    colonnade(r, 0, -7.83, 4.14, 2, 1.08, 0.91, 2.16, 2.18)
    for (const side of [-1, 1]) {
      const x = side * 6.7
      r.mass(x, 0.123, 0, 3.32, 0.246, 13.6, ice, 0, 31, true)
      r.box(x - side * 1.626, 0.237, 0, 0.112, 0.027, 13.6, azure)
      for (let i = -2; i <= 2; i++) {
        const t = local(side * 8.51, i * 2.65, -side * Q)
        r.tube(t(0, 0.64, -0.23), t(0, 2.51, -0.23), 0.031, steelPipe)
        r.tube(t(0, 2.49, -0.23), t(0, 2.49, 0.46), 0.032, steelPipe)
        r.tube(t(0, 2.37, 0.46), t(0, 2.48, 0.46), 0.117, steelPipe, 10, 0.039)
        if (i % 2 === 0) r.leaks.push(place(t(0, 0, 0.46)[0], t(0, 0, 0.46)[2], 2.37))
        r.tube(t(0, 1.35, -0.215), t(0, 1.35, -0.084), 0.062, steelPipe)
      }
      r.wall(side * 9.064, 0, 0.66, 13.31)
    }
    r.floats.push(place(-1.29, 0.5, 0.254, 0.37), place(1.46, -3.372, 0.24, -0.31))
    poolLadder(r, 4.881, 2.113, -Q, 0.257, 0.16)
    tapeTable(r, -7.33, -4.68, Q)
  }
}
export function drained(r: Room, yard = false) {
  r.worn = true
  r.spec.h = 7.13
  r.spec.water = -1.584
  r.spec.wall = ice
  r.spec.floor = wet(recolor(ivory, 0xc2bfb1), 0.41)
  r.spec.sun = [-0.81, 0.439, 0.32]
  r.spec.sky = [0.41, 0.56, 0.65]
  r.rim(3, 2.65, r.spec.wall, 1, yard ? 13 : 15)
  aperture(r, 0, 0, 11, 15, 0, r.spec.floor, false)
  r.pits.push({ x: 0, z: 0, w: 11, d: 15, y: -1.62 })
  r.ground(0, 0, 11, 15, wet(recolor(ivory, 0x93a094), 0.92), -1.62)
  for (const a of [0, Q, 2 * Q, 3 * Q]) {
    const horizontal = a % Math.PI === 0,
      w = horizontal ? 11 : 15,
      d = horizontal ? 7.5 : 5.5
    const t = local(0, 0, a)
    r.plane(...t(0, -0.81, -d), w, 1.62, ice, a)
    r.box(...t(0, -0.21, -d + 0.012), w, 0.167, 0.018, azure, a)
    r.box(...t(0, 0.014, -d - 0.035), w, 0.032, 0.088, azure, a)
    const [x, , z] = t(0, 0, -d - 0.125)
    r.block(x, z, w, 0.247, -1.66, 0, a, true)
    if (!horizontal)
      for (const i of [-1, 1]) {
        r.sign('1.60 M', ...t(i * 4, 0.033, -d - 0.289), 0.763, 0.185, a)
        poolLadder(r, ...([t(i * 4, 0, -d)[0], t(i * 4, 0, -d)[2]] as [number, number]), a)
      }
  }
  for (let i = -1; i <= 1; i++) {
    const x = i * 3.44
    r.box(x, -1.61, -0.17, 0.227, 0.012, 13.74, azure)
    for (const s of [-1, 1]) r.box(x, -1.606, s * 6.81, 1.04, 0.014, 0.21, azure)
  }
  stepsWithRails(r, 0, 4.35, 3.1, 10, 1.62, 3.15, r.spec.floor, Math.PI, -1.62)
  for (let j = 0; j < 5; j++) {
    const x = -7.9,
      z = -8 + j * 4
    r.wall(x, z, 1.03, 1.12, concrete)
    r.scatter(x + 0.6, z, 2.17, 485, 0)
    if (j < 4) {
      arch(r, x, z + 2, 1.44, 3.62, 1.66, 1.018, Q, concrete)
      if (!yard) windowBank(r, -8.547, z + 2, 3.71, 4.86, 3.127, Q, 3, true)
      else {
        const t = local(-8.513, z + 2, Q)
        if (j !== 2) {
          r.mass(...t(0, 0.302, 0), 3.13, 0.61, 0.31, concrete, Q)
          r.box(...t(0, 0.641, 0), 3.13, 0.087, 0.56, stone, Q)
          for (let k = -1; k <= 1; k++) {
            r.box(...t(k * 0.793, 3.07, 0.04), 0.051, 5.081, 0.079, tarnish, Q, false, true)
            r.rust(...t(k * 0.793, 0.391, 0.163), 0.401, 0.48, Q)
          }
          for (let k = 0; k < 4; k++)
            r.box(...t(0, 1.63 + k * 0.965, 0.08), 3.13, 0.048, 0.069, tarnish, Q, false, true)
        } else {
          for (let k = 0; k < 7; k++)
            for (const s of [-1, 1]) {
              r.box(
                ...t(s * (1.409 + r.r() * 0.114), k * 0.236 + 0.108, 0.152),
                0.439,
                0.213,
                0.553,
                stone,
                Q + r.r.range(-0.068, 0.074),
              )
            }
          r.wire(t(-1.49, 3.41, 0.056), t(1.51, 3.18, 0.061), 1.338, 0.025)
          r.scatter(-8.391, z + 2, 2.421, 531)
        }
      }
    }
    r.scatter(-4.79, z * 0.83, 1.6, 276, 0, -1.611)
  }
  r.ground(1.783, 0, 20.434, 24, concrete, r.h, true)
  if (!yard) r.ground(-10.218, 0, 3.56, 24, light(0xe4f5ff, 4.2, STYLE.sky), r.h + 0.07, true, false, false)
  for (let j = -2; j <= 2; j++) {
    r.box(0, r.h - 0.372, j * 4.12, 24, 0.745, 0.38, concrete, 0, true, true)
    r.tube([6.75, 5.84, j * 4.12], [6.75, r.h, j * 4.12], 0.018, steelPipe)
    r.tube([6.75, 5.78, j * 4.12], [6.75, 6.16, j * 4.12], 0.356, tarnish, 12, 0.103)
  }
  for (let j = -3; j <= 3; j++) {
    r.wall(8.17, j * 2.9, 0.77, 0.76, concrete)
    if (j < 3) rail(r, [7.75, 2.91, j * 2.9], [7.75, 2.91, (j + 1) * 2.9], 0.94, 3)
  }
  r.mass(8.928, 2.731, -2.056, 2.67, 0.36, 12.84, concrete, 0, 63, true)
  stepsWithRails(r, 9.77, 9.84, 2.24, 17, 2.91, 5.48, stone, 0, 0)
  prop(r, 'bench', 6.72, -5.34, -Q)
  prop(r, 'chair', 3.24, -4.32, -0.78, -1.62)
  r.scatter(3.24, -4.32, 1.6, 499, 0, -1.611)
  r.scatter(2.6, -2.5, 3.1, 426, 1, -1.608)
  r.ground(0, 0, 11, 15, material(0x66949a, 'tile', 1, 0.07, 0.09, STYLE.water), -1.584, false, true, false)
  tapeTable(r, 6.57, -1.2, -0.42)
  r.tag('STILL/HERE', -3.971, 1.618, -11.731, 2.933, 1.918, 0.0, 0x283a32)
  r.tag('ECHO', 4.12, 1.819, -11.733, 2.56, 1.173, 0, 0x941620)
  r.tag('eye', -2.397, -0.898, -7.48, 2.192, 1.089, 0, 0xa92118)
  r.tag('DON’T/DIVE', 0.399, -0.819, -7.477, 2.974, 1.123)
  r.tag('LOW TIDE', 4.052, 1.329, 11.724, 2.826, 1.212, Math.PI)
  for (let j = -2; j <= 2; j++) {
    const z = j * 3.856
    r.rust(-7.372, 1.382, z, 1.026, 2.851, Q)
    r.rust(5.481, -0.867, z, 1.354, 1.386, -Q)
    r.rust(-5.481, -0.864, z - 0.293, 1.025, 1.377, Q)
  }
  r.scatter(1.723, -6.638, 1.36, 781, 1, -1.611)
  tileFalls(r)
  for (let k = 0; k < 81; k++) {
    const x = r.r.range(-4.43, 4.43),
      z = r.r.range(-7.26, -6.162)
    const height = r.r.range(0.021, 0.127)
    r.box(
      x,
      -1.616 + height * 0.5,
      z,
      r.r.range(0.054, 0.246),
      height,
      r.r.range(0.051, 0.294),
      k % 4 ? stone : azure,
      r.r() * TAU,
      true,
      true,
      31,
    )
    r.shade(x, z, 0.231, 0.226, 0.527, -1.613)
  }
  if (yard) {
    r.context.push({ id: 'works-yard', x: -1, z: 0 })
    r.sign('FILTERS  /  02', 0, 3.142, -11.719, 3.786, 0.725, 0, 0.341)
  }
}
export function pool(id: string) {
  const n = poolIDs.indexOf(id)
  const r = new Room(id, { ...profiles.pool })
  const a = r.r
  if (n === 3) {
    drained(r)
    return r
  }
  if (n === 1 || n === 14) skylitPool(r, n)
  else {
    r.spec.h = n === 5 || n === 9 ? 9.22 : n === 11 ? 3.1 : 5.36
    r.spec.water = n === 11 ? 0.056 : n === 0 ? 0.213 : 0.171
    r.spec.sun = n === 0 ? [-0.61, 0.774, 0.22] : [-0.49, 0.86, 0.25]
    r.rim()
    r.ground(0, 0, 24, 24)
    const wide = n === 0 || n === 8 || n === 13
    if (n === 5 || n === 15 || n === 9) {
      r.ground(0, 0, 24, 24, recolor(plaster, 0x888f89), r.h, true)
      r.spec.daylight = [0, 0, 0]
      r.spec.sky = [0.024, 0.087, 0.131]
      r.spec.tint = 0x3a97a8
      for (let i = -2; i <= 2; i++)
        for (const s of [-1, 1]) {
          const x = s * a.range(2.4, 6.76)
          r.lamp(x, i * 4.25, 21, 0x9cedf5, r.h * 0.55, 0, 1.56, 0.37)
          r.tube([x, r.h * 0.55, i * 4.25], [x, r.h, i * 4.25], 0.016, dark)
        }
    } else
      skylight(
        r,
        wide ? -1.67 : a.range(-4, 4),
        wide ? -1.9 : a.range(-3, 3),
        wide ? 7.71 : 5.19,
        wide ? 11.44 : 5.27,
        ivory,
        plaster,
        2.3,
      )
    if (n === 0) {
      colonnade(r, -4.12, 0, 4.87, 4, 1.06, 1.23, 2.09, 1.916, Q)
      colonnade(r, 4.9, 0, 4.87, 4, 1.06, 1.23, 2.09, 1.916, Q)
      colonnade(r, 0.39, -6.95, 4.46, 2, 0.86, 0.937, 1.84, 1.71)
      r.mass(2.61, 0.133, 1.32, 3.2, 0.266, 3.79, ivory, 0, 31, true)
      r.mass(2.9, 0.328, 0.78, 2.57, 0.134, 2.43, ice, 0, 31, true)
      r.mass(3.1, 0.463, 0.4, 2.17, 0.141, 1.91, ivory, 0, 31, true)
      poolLadder(r, 1.943, 0.23, -Q, 0.525, 0.427)
      r.floats.push(place(-1.08, 2.95, 0.249, 0.25), place(2.38, -5.45, 0.245, 0.14))
      r.wall(-8.52, -2, 0.61, 9.36)
      for (let i = -1; i <= 1; i++) r.wall(8.124, i * 5.1, 2.31, 1.34)
      r.area([6.01, 3.9, -5.4], [3.2, 0, 0], [0, 0, 2.12], 0xb5ffff, 3.54, false)
      tapeTable(r, -6.73, -2.06, Q)
    } else if (n === 4 || n === 8 || n === 9) {
      const count = n === 4 ? 4 : 3
      for (let i = 0; i < count; i++) {
        const z = (i - (count - 1) * 0.5) * 5.87
        colonnade(r, 0, z, 4.54, 4, 0.94, 0.756, 1.95, 1.31, 0, n === 9 ? recolor(ivory, 0x678e89) : ivory)
        if (i % 2 === 1) r.wall(a.pick([-2.2, 2.2]), z + 1.41, 0.73, 2.084)
      }
      if (n === 9) payphone(r, 1.1, 1.14)
      else r.floats.push(place(0.6, 1.7, 0.194, 0.64))
    } else if (n === 6 || n === 7 || n === 10 || n === 12) {
      r.mass(-5.42, 1.08, -2.27, 3.64, 2.16, 11.35, ivory, 0, 31, true)
      stepsWithRails(r, -5.42, 7.52, 3.46, 13, 2.16, 4.115, ice)
      rail(r, [-3.63, 2.16, 3.3], [-3.63, 2.16, -7.91], 0.847, 8)
      prop(r, 'chair', -4.65, -6.38, 1.43, 2.16)
      for (let j = -2; j <= 2; j++) {
        const x = 4.38,
          z = j * 4.147
        r.wall(x, z, 2.4, 1.134)
        r.box(x, 1.014, z, 2.41, 0.161, 1.15, azure)
        if (n === 6 || n === 7) poolLadder(r, 3.135, z, -Q, 2.36, 2.35)
      }
      for (let i = 0; i < 6; i++) {
        const x = a.range(-2.6, 3.04),
          z = a.range(-8.8, 8.8)
        if (n === 12) r.leaks.push(place(x, z, r.h - 0.4))
        else r.floats.push(place(x, z, 0.19, a() * TAU))
      }
      if (n === 7 || n === 12) tapeTable(r, -1.67, -4.01, 0.23)
      else if (n === 10) landing(r, 0.32, -4.936)
    } else {
      for (let i = -2; i <= 2; i++)
        for (let j = -2; j <= 2; j++) {
          if ((i === 0 && j === 0) || a() < 0.29) continue
          const x = i * 4.18,
            z = j * 4.18
          if (n === 5) {
            const rad = a.range(0.54, 1.11)
            r.tube([x, 0, z], [x, r.h, z], rad, ivory, 18)
            r.block(x, z, rad * 1.86, rad * 1.86)
          } else r.wall(x, z, a.pick([0.74, 1.53, 2.23, 3.28]), a.pick([0.74, 1.53, 2.23]))
        }
      if (n === 13) {
        for (let j = -1; j <= 1; j++) {
          r.tube([-9, 0.26, j * 2.92], [9, 0.26, j * 2.92], 0.021, dark)
          for (let i = -15; i <= 15; i++) {
            r.tube(
              [i * 0.529 - 0.22, 0.25, j * 2.92],
              [i * 0.529 + 0.22, 0.25, j * 2.92],
              0.059,
              i % 2 ? azure : ivory,
            )
          }
        }
      } else if (n === 15 || n === 2) tapeTable(r, 0, 0)
      else if (n === 11) payphone(r, 0, 0)
      else {
        r.tube([0, 0, 0], [0, r.h, 0], 1.15, azure, 22)
        r.block(0, 0, 2.16, 2.16)
      }
    }
  }
  r.ground(
    0,
    0,
    23.998,
    23.998,
    material(0x579fa5, 'tile', 1, 0.071, 0.12, STYLE.water),
    r.spec.water,
    false,
    true,
    false,
  )
  return r
}
