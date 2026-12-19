import { around, black, bulb, crimson, ice, ivory, pipe, ruby, zinc, type Design } from './stage'
import { brass, paint, timber, material, STYLE } from '../surfaces'

const oak = timber(0x684635),
  gold = paint(0xe7ad41)
const { sin, cos, PI } = Math
export const yellow: Design[] = [
  // The clock wall. All 35 clocks have their own bezels and a shared
  // escapement. The mechanical pendulum is longer than the room below it.
  (s) => {
    const height = 5.87,
      dial = material(0xefe7ca, 'tile', 1, 0.241, 0.02, STYLE.dial, 0, 0, 0.411)
    s.block(2.92, 1.14, 0, -0.13)
    s.box(0, height * 0.5, -0.42, 2.91, height, 0.397, oak, 0, true)
    s.frame(0, 3.437, -0.202, 2.774, 4.26, brass)
    for (let i = -2; i <= 2; i++)
      for (let j = 0; j < 7; j++) {
        const x = i * 0.543,
          y = 1.71 + j * 0.584
        s.disc(x, y, -0.165, 0.252, 0.151, black, true)
        s.room.plane(...s.at(x, y, -0.083), 0.483, 0.483, dial, s.yaw, false, false)
        s.hoop([x, y, -0.068], 0.239, 0.014, brass, true, 20)
      }
    for (const sign of [-1, 1]) {
      s.box(1.131 * sign, 0.56, -0.06, 0.31, 1.12, 0.37, oak)
      s.box(0.991 * sign, 0.56, 0.14, 0.054, 1.07, 0.062, brass)
      s.wire([1.16 * sign, height, -0.33], [0.92 * sign, s.h + 0.34, 0.098], 0.19, 0.026)
    }
    s.move(
      (t) => [0, 5.38, 0.134, 0, 0, 0.222 * sin(t * 2.18)],
      (m) => {
        m.rod([0, 0, 0], [0, -4.73, 0], 0.031, brass)
        m.disc(0, -4.66, 0, 0.332, 0.147, brass, true)
        m.disc(0, -4.66, 0.078, 0.26, 0.033, oak, true)
        m.disc(0, -4.66, 0.104, 0.192, 0.027, brass, true)
      },
    )
    s.lamp(0, 5.86, 0.164, 2.8, 0.207, 0xffd093, 13)
    s.lamp(0, 1.21, 0.029, 1.98, 0.261, 0xffac5d, 9)
  },
  // Two flights share a spine. A wave runs up the hinges and turns the
  // steps into a concertina, leaving the handrails at the old angle.
  (s) => {
    const rise = 5.29
    s.block(2.76, 2.075)
    for (const side of [-1, 1]) {
      s.rod([1.294 * side, 0.016, 1.063], [1.294 * side, rise + 0.174, -1.063], 0.061, zinc)
      s.rod([1.294 * side, 0.922, 1.063], [1.294 * side, rise + 1.08, -1.063], 0.045, crimson)
    }
    for (let i = 0; i < 17; i++) {
      const u = i / 16,
        y = 0.169 + rise * u,
        z = 1.063 - u * 2.126
      if (i % 2 === 0)
        for (const side of [-1, 1]) s.rod([side * 1.294, y, z], [side * 1.294, y + 0.923, z], 0.028, pipe)
      s.move(
        (t) => [0, y, z, 0, 1.362 * (0.5 + 0.5 * cos(t * 1.27 - i * 0.491)), 0],
        (m) => {
          m.box(0, 0, 0.211, 2.514, 0.074, 0.422, ivory)
          m.box(0, 0.003, 0.416, 2.533, 0.084, 0.034, black)
          m.box(0, 0.009, 0.438, 2.35, 0.022, 0.011, i % 2 ? gold : bulb)
        },
      )
    }
    s.box(0, rise + 0.208, -1.299, 2.713, 0.106, 0.639, oak, 0, true)
    s.lamp(0, rise + 0.139, -1.134, 2.4, 0.17, 0xffc788, 16)
  },
  // Switchboard chandelier
  (s) => {
    s.block(1.84, 1.84)
    s.disc(0, 0.093, 0, 0.996, 0.177, oak)
    s.part('phone', 0, 0.185, 0, 0.41, 3.14)
    s.rod([0, s.h + 0.28, 0], [0, 3.14, 0], 0.068, brass)
    s.hoop([0, 3.71, 0], 1.327, 0.054, brass)
    around(10, (a, i) => {
      const x = 1.327 * sin(a),
        z = 1.327 * cos(a)
      s.rod([0, 3.72, 0], [x, 3.72, z], 0.026, brass)
      s.wire([x, 3.72, z], [0, s.h, 0], 0.51, 0.016)
      const drop = 0.578 + (i % 4) * 0.443
      s.move(
        (t) => [x, 3.71, z, a + 0.48 * sin(t * 0.523 + i), 0, 0.181 * sin(t * 1.38 + a)],
        (m) => {
          m.rod([0, 0, 0], [0, -drop, 0], 0.013, black, 6)
          m.part('phone', 0, -drop, 0, 0, 1.12, PI)
          m.disc(0, -drop - 0.215, 0, 0.092, 0.047, i % 4 === 1 ? ruby : bulb)
        },
      )
    })
    s.lamp(0, 3.454, 0, 0.76, 0.76, 0xff9f61, 17)
  },
  // A sequence of nested doors opens in alternating directions.
  (s) => {
    s.block(2.72, 1.66, 0, 0.032)
    for (let i = 0; i < 6; i++) {
      const w = 2.496 - i * 0.329,
        h = 4.932 - i * 0.628,
        z = 0.49 - i * 0.225
      const side = i % 2 ? -1 : 1
      s.frame(0, h / 2, z, w, h, i % 2 ? ivory : oak, 0.122)
      for (const hand of [-1, 1])
        s.move(
          (t) => [
            hand * (w / 2 - 0.053),
            0.062,
            z,
            hand * side * (0.18 + 0.94 * (0.5 + 0.5 * sin(t * 0.91 - i * 0.88))),
            0,
            0,
          ],
          (m) => {
            const width = w * 0.5 - 0.074
            m.box((-hand * width) / 2, h * 0.5, 0, width, h - 0.18, 0.065, i % 2 ? oak : ivory)
            m.box((-hand * width) / 2, h * 0.64, 0.036, width * 0.76, h * 0.488, 0.031, i % 2 ? oak : ivory)
            m.box(-hand * (width - 0.074), h * 0.4, 0.071, 0.077, 0.192, 0.042, brass)
            m.rod(
              [-hand * (width - 0.074), h * 0.41, 0.07],
              [-hand * (width - 0.074), h * 0.41, 0.151],
              0.031,
              brass,
            )
          },
        )
    }
    s.box(0, 0.627, -0.841, 0.793, 1.249, 0.079, ice)
    s.lamp(0, 4.984, 0.54, 2.236, 0.334, 0x9ecfff, 14)
  },
  // The desk fans turn to keep the same visitor in view.
  (s) => {
    s.block(2.962, 1.712)
    s.part('desk', 0, 0, 0.06, PI, 1.29)
    s.part('officechair', 0, 0, -0.632, 0.12, 1.11)
    s.part('mug', -0.32, 1.012, 0.344, 0.074)
    s.part('phone', 0.328, 1.014, 0.206, 0.19)
    for (let i = -3; i <= 3; i++) {
      const x = 0.425 * i,
        y = 1.31 + 0.372 * (3 - Math.abs(i))
      s.rod([x, 0.43, -0.497], [x, y, -0.497], 0.043, brass)
      s.box(x, y, -0.503, 0.41, 0.065, 0.41, oak)
      s.move(
        (t, look) => [x, y + 0.035, -0.485, look + 0.097 * sin(t * 1.283 + i), 0, 0.123 * i],
        (m) => {
          m.part('fan', 0, 0, 0, 0, 0.679)
          m.disc(0, 0.852, 0.175, 0.034, 0.039, ruby, true)
        },
      )
    }
    s.lamp(0, 3.671, -0.61, 1.93, 0.32, 0xffe9a4, 9)
  },
  // A rotating coat room. The room is missing, but the brass rail remains.
  (s) => {
    s.block(2.435, 2.435)
    s.disc(0, 0.111, 0, 1.431, 0.222, black)
    s.disc(0, 0.231, 0, 1.382, 0.044, brass)
    s.rod([0, 0.207, 0], [0, s.h, 0], 0.124, zinc)
    s.hoop([0, 2.684, 0], 1.113, 0.046, brass)
    s.move(
      (t) => [0, 0.277, 0, t * 0.424],
      (m) => {
        around(9, (a, i) => {
          m.part('locker', 0.966 * sin(a), 0.108, 0.966 * cos(a), a, 0.854, 0, i % 2 ? 0.046 : -0.046)
          m.rod([0.966 * sin(a), 1.74, 0.966 * cos(a)], [0.966 * sin(a), 2.423, 0.966 * cos(a)], 0.011, black)
        })
      },
    )
    s.lamp(0, 2.711, 0, 1.39, 1.39, 0x98f4cb, 6, false)
  },
  // A child's scale copy of the very first room, revolving on the counter.
  (s) => {
    s.block(2.563, 1.862)
    s.part('cabinet', 0, 0, 0, 0, [1.73, 1, 1.821])
    s.box(0, 1.032, 0, 2.538, 0.151, 1.816, oak, 0, true)
    s.move(
      (t) => [0, 1.138, 0, 0.441 * t],
      (m) => {
        m.disc(0, 0.045, 0, 1.126, 0.089, black)
        m.box(0, 0.111, 0, 1.72, 0.087, 1.37, gold)
        m.box(0, 0.619, -0.671, 1.71, 0.997, 0.055, gold)
        for (const x of [-0.771, -0.328, 0.734]) m.box(x, 0.62, -0.293, 0.175, 1.006, 0.384, gold)
        m.box(0, 1.177, 0, 1.72, 0.065, 1.38, ivory)
        m.box(0, 1.134, 0.134, 0.416, 0.029, 0.174, bulb)
        for (let i = 0; i < 12; i++)
          m.part(
            'chair',
            0.216 + 0.078 * sin(i * 1.631),
            0.167 + i * 0.067,
            0.179 + 0.036 * cos(i * 2.282),
            i * 2.134,
            0.213,
            0.14 * sin(i),
            0.353 * cos(i),
          )
      },
    )
    s.lamp(0, 2.737, 0.257, 1.55, 0.377, 0xfff097, 8)
  },
  // The empty chairs take turns standing up.
  (s) => {
    s.block(2.62, 2.62)
    s.part('lamp', 0, 0, 0, 0, 1.43)
    s.hoop([0, 0.105, 0], 1.426, 0.024, brass)
    around(13, (a, i) => {
      const x = 1.39 * sin(a),
        z = 1.39 * cos(a)
      s.move(
        (t) => {
          const wave = Math.pow(0.5 + 0.5 * sin(a * 2 - t * 1.379), 3)
          return [x, 0.119 + wave * 0.99, z, a + PI, -0.337 * wave, 0]
        },
        (m) => m.part(i % 4 === 2 ? 'officechair' : 'chair', 0, 0, 0, 0, 0.879),
      )
    })
    s.lamp(0, 2.287, 0, 0.463, 0.463, 0xffaa57, 24)
  },
]
