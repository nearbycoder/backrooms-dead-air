import { yellowIDs } from './ids'
import { Room, place, aperture } from './room'
import { profiles } from './profiles'
import { TAU } from './math'
import { steelPipe, black, dark, plaster, wood, recolor, carpet, paper } from './surfaces'
import {
  chairStack,
  droppedPanel,
  fluorescents,
  landing,
  prop,
  payphone,
  sockets,
  tapeTable,
  vent,
} from './details'
export const ARRIVAL = { x: -0.67, z: 8.15, yaw: 0.012, pitch: -0.027 }
export function yellow(id: string) {
  const n = yellowIDs.indexOf(id)
  const r = new Room(id, { ...profiles.yellow })
  const a = r.r
  if (n === 0) {
    r.spec.h = 3.03
    r.ground(0, 0, 24, 24)
    aperture(r, 2.4, 1.2, 1.8, 1.2, r.h, r.spec.top)
    r.ground(2.4, 1.2, 1.92, 1.31, black, r.h + 1.48, true)
    for (const s of [-1, 1]) {
      r.box(2.4 + s * 0.93, r.h + 0.72, 1.2, 0.06, 1.5, 1.26, dark)
      r.box(2.4, r.h + 0.72, 1.2 + s * 0.63, 1.82, 1.5, 0.06, dark)
      r.wire([2.43 + s * 0.81, r.h + 0.02, 1.35], [2.27 + s * 1.1, r.h - 0.62, 0.95], 0.42, 0.009)
      r.box(2.4, r.h - 0.013, 1.2 + s * 0.59, 1.85, 0.034, 0.046, steelPipe)
    }
    r.rim(3, 2.83, r.spec.wall, -1, 11)
    // The southern edge is the stockroom. The jamb straddles both floors.
    for (const side of [-1, 1]) {
      r.wall(6.333 * side, 11.874, 11.334, 0.248)
      r.box(0.713 * side, 1.172, 11.789, 0.106, 2.344, 0.136, wood)
      r.box(0.675 * side, 1.142, 11.733, 0.031, 2.285, 0.041, steelPipe)
    }
    r.wall(0, 11.874, 1.344, 0.248, r.spec.wall, 0, r.h - 2.27, 2.27)
    r.box(0, 2.3, 11.789, 1.529, 0.092, 0.136, wood)
    r.box(0, 0.009, 11.808, 1.348, 0.018, 0.136, steelPipe)
    r.shade(0, 11.687, 1.12, 0.23, 0.5, 0.012)

    r.wall(-3.91, 5.13, 3.13, 1.94)
    r.wall(-4.05, 2.21, 0.44, 4.02)
    r.wall(-2.43, -0.49, 0.87, 0.84)
    r.wall(-3.76, -4.13, 4.21, 0.55)
    r.wall(1.64, -3.28, 0.85, 0.85)
    r.wall(4.96, -2.21, 3.74, 0.31)
    r.wall(6.97, 1.74, 0.54, 4.94)
    r.wall(4.84, 6.24, 0.73, 1.54)
    r.wall(7.49, 8.88, 4.82, 0.38)
    r.wall(-7.13, 8.14, 4.86, 0.37)
    r.wall(-8.1, 2.06, 0.36, 6.48)
    r.wall(-8.63, -4.39, 2.92, 0.29)
    r.wall(-7.1, -8.1, 0.59, 3.2)
    r.wall(-1.95, -8.5, 1.29, 1.26)
    r.wall(3.74, -8.57, 3.23, 0.48)
    r.wall(8.71, -7.14, 0.39, 5.44)
    r.wall(9.28, 4.34, 0.91, 1.09)
    r.wall(-3.05, 9.39, 0.46, 2.14)
    // Arrival landing. The door into the video store is just to the right
    // when stepping out on the last trip.
    landing(r, -2.609, 9.394, Math.PI / 2)
    r.wall(2.63, 9.96, 2.93, 0.45)
    for (const [x, z, f] of [
      [0.01, 2.7, 32],
      [-0.65, -2.1, 19],
      [-0.33, -6.9, 25],
      [5.4, -6.3, 7],
      [3.6, 4.5, 9],
      [-5.4, -1.5, 14],
      [-6, 6.9, 17],
      [-9.6, -6.3, 13],
      [9.6, 1.5, 9],
      [9.6, 9.3, 14],
      [-9, 9.9, 12],
      [-4.8, -9.3, 12],
      [10, -9.9, 21],
      [1.2, 8.1, 0.5],
    ])
      r.lamp(x, z, f, 0xffefb7)
    r.lamp(4.2, 0.9, 0.048, 0xb1ac92)
    vent(r, -1.2, 5.7)
    chairStack(r, 2.37, 1.13, 30, 3.45)
    prop(r, 'chair', 3.75, 1.16, -0.4, 0, 2)
    r.box(2.54, 0.025, 2.12, 0.61, 0.03, 0.57, recolor(plaster, 0xc2bda9), 0.39)
    r.box(2.68, 0.056, 2.04, 0.49, 0.03, 0.31, recolor(plaster, 0x9f9b88), -0.14)
    tapeTable(r, -3.37, -3.43, 0.16)
    r.radios.push(place(2.4, 1.2, r.h))
    r.points.push(place(0, 6))
  } else {
    const high = n === 7 || n === 12 || n === 15
    if (high) r.spec.h = n === 15 ? 8.3 : 5.38
    if (n === 8 || n === 14) r.spec.wall = recolor(paper, 0xd8b268)
    if (n === 5) r.spec.floor = recolor(carpet, 0x9b764c)
    r.slab()
    r.rim(3, high ? 2.87 : 2.72)
    if (n === 4 || n === 12) {
      for (let i = -2; i <= 2; i++)
        for (let j = -2; j <= 2; j++) {
          if (Math.abs(i) + Math.abs(j) < 1) continue
          const w = n === 4 ? 0.49 : 0.98
          r.wall(4.14 * i, 4.14 * j, w, w)
          if (n === 12) r.box(i * 4.14, r.h - 0.31, j * 4.14, w + 0.22, 0.6, w + 0.22, wood)
        }
      if (n === 4)
        for (let j = 0; j < 12; j++)
          prop(
            r,
            'plant',
            Math.sin((j * TAU) / 12) * 2.65,
            Math.cos((j * TAU) / 12) * 2.65,
            a() * TAU,
            0,
            j,
            [0.79, 1.15, 1.68][j % 3],
          )
      else {
        chairStack(r, 0, 0, 22, r.h)
        r.scatter(0, 0, 5.4, 640)
      }
    } else if (n === 7) {
      for (let x = -4; x <= 4; x++)
        for (let z = 0; z < 7; z++)
          if (Math.abs(x) !== 1 && a() > 0.1) {
            prop(r, 'chair', x * 1.62, z * 1.43 - 2.72, Math.PI + a.range(-0.04, 0.04), 0, a.int(7))
          }
      r.wall(0, -7.35, 13, 0.61)
      r.wall(-8.47, 1, 0.51, 12)
      r.wall(8.47, 1, 0.51, 12)
      r.mass(0, 0.125, -5.46, 9, 0.25, 2.74, wood, 0, 31, true)
      prop(r, 'piano', 0, -5.87, 0.07, 0.25)
      prop(r, 'stool', 0.65, -4.82, 0, 0.25)
      r.area([0, 3.71, -5], [1.3, 0, 0], [0, 0, 1.2], 0xffcc8c, 28)
    } else if (n === 15) {
      for (const s of [-1, 1]) {
        r.wall(6.8 * s, 0, 0.39, 14)
        for (let i = -3; i <= 3; i++) {
          r.wall(3.5 * s, i * 3, 0.47, 0.41)
          r.mass(4.9 * s, 3.09, i * 3, 3.8, 0.42, 2.92, wood)
          r.model('chair', 4.03 * s, 3.32, i * 3, a() * TAU)
          r.wire([3.54 * s, 7.67, i * 3], [3.46 * s, 4.24, i * 3], 0.51, 0.021)
        }
      }
      r.spec.fog = 0.055
      chairStack(r, -1.39, -6.23, 39, 8.65)
    } else {
      // Offset fins with staggered entryways avoid a single endless sight line.
      for (let z = -2; z <= 2; z++)
        for (let x = -2; x <= 2; x++) {
          const cx = x * 4.08,
            cz = z * 4.08
          if ((x === 0 && z === 0) || a() < 0.18) continue
          const along = n === 5 || n === 14 ? x % 2 === 0 : n === 1 ? z % 2 === 0 : a() > 0.48
          const w = a.pick([0.62, 1.08, 2.28, 3.05, 3.24, 3.36])
          const d = a.pick([0.24, 0.32, 0.43, 0.62])
          const angle = n === 6 ? a.pick([0, 0.18, -0.12, 0.03]) : 0
          r.wall(
            cx + a.range(-0.15, 0.15),
            cz + a.range(-0.15, 0.15),
            along ? w : d,
            along ? d : w,
            r.spec.wall,
            angle,
          )
          if (w < 0.8 && a() < 0.58) r.perches.push(place(cx + 0.52, cz, 1.88))
        }
      if (n === 1) tapeTable(r, 0.67, 0.01, -0.89)
      if (n === 2 || n === 6 || n === 9) payphone(r, -0.67, 0.2, -0.08)
      if (n === 3 || n === 11) landing(r, 0.05, -0.42)
      if (n === 5 || n === 14) {
        for (let i = 0; i < 9; i++) {
          prop(
            r,
            'file',
            -0.53 + (i % 3) * 0.55,
            -0.51 + Math.floor(i / 3) * 0.64,
            a.pick([0, Math.PI]),
            0,
            i,
            1,
            i !== 4,
          )
        }
      }
      if (n === 8) {
        for (let i = 0; i < 13; i++) {
          r.model('clock', -1.27 + a() * 2.55, r.h - 0.28 - a() * 0.65, 0.2 + a() * 0.79, a() * TAU)
        }
        r.lamp(0, 0.3, 0.001)
        r.surprises.push(place(-1, 0.02, 1.7))
      }
      if (n === 10 || n === 13) {
        chairStack(r, -0.4, 0.12, 12)
        droppedPanel(r, -0.45, -0.14)
      }
    }
    const power = high ? 34 : n === 8 ? 8 : n === 5 ? 14 : 19
    fluorescents(r, 4.8, n === 6 ? 0xd7edb6 : 0xffedb2, power, 0.32, n === 8 ? 0.42 : 0.18)
    if (!high && a() < 0.87) droppedPanel(r, a.pick([-6, 6]), a.pick([-6.3, 5.7]))
    if (!high && a() < 0.8) r.scatter(-6, -6, 2.2, 175, 1)
  }
  sockets(r)
  return r
}
