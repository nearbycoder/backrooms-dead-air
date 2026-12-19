import { around, black, bulb, crimson, ivory, pipe, ruby, zinc, type Design } from './stage'
import { paint, steel, light } from '../surfaces'
import { Q, TAU } from '../math'
const { sin, cos, PI } = Math
const hazard = paint(0xe6a32b),
  teal = steel(0x2e6569, 0.54),
  amber = light(0xff9422, 2.77, 0),
  mint = light(0x2dffb3, 2.04, 0)

export const garage: Design[] = [
  // The two-post lift hoists the sedan by its rear axle.
  (s) => {
    s.block(2.772, 1.986)
    for (const sign of [-1, 1]) {
      s.box(sign * 1.28, 0.077, 0, 0.517, 0.154, 1.92, teal, 0, true)
      s.box(sign * 1.28, 3.12, -0.27, 0.263, 6.24, 0.34, teal, 0, true)
      s.box(sign * 1.28, 3.12, -0.084, 0.074, 6.24, 0.042, pipe)
      for (let i = 0; i < 7; i++)
        s.box(sign * 1.28, 0.35 + i * 0.29, -0.049, 0.232, 0.127, 0.033, i % 2 ? black : hazard)
      s.wire([1.28 * sign, 5.97, -0.21], [0.79 * sign, 5.513, 0.095], 0.136, 0.021)
    }
    s.box(0, 6.183, -0.254, 2.842, 0.293, 0.389, teal, 0, true)
    s.move(
      (t) => [0, 2.952 + 0.262 * sin(t * 0.782), -0.566, 0.087 * sin(t * 0.74), Q + 0.059 * cos(t * 0.962)],
      (m) => {
        m.part('car', 0, 0, 0, 0, 0.966)
        for (const k of [-1, 1]) {
          m.box(k * 0.601, 0.747, 2.143, 0.244, 0.117, 0.063, bulb)
          m.rod([k * 0.856, 0.421, -1.374], [k * 1.279, 0.284, -1.32], 0.084, hazard)
        }
      },
    )
    s.lamp(0, 6.015, 0.416, 1.964, 0.379, 0xffd489, 13)
    s.lamp(0, 0.77, 0.1, 1.041, 0.427, 0xff6542, 19, false)
  },
  // The phases of the intersection drift out of sync.
  (s) => {
    s.block(2.884, 1.354)
    const lamps = [ruby, amber, mint]
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.592,
        h = 3.147 + 1.259 * (2 - Math.abs(i))
      s.rod([x, 0, 0], [x, h + 0.47, 0], 0.049, pipe)
      s.box(x, 0.261, 0, 0.291, 0.522, 0.39, hazard, 0, true)
      for (let j = 0; j < 2; j++) {
        const y = h - 1.366 * j
        s.box(x, y, 0.14, 0.511, 1.273, 0.317, hazard, 0, true)
        s.box(x, y, 0.304, 0.469, 1.227, 0.049, black)
        for (let n = 0; n < 3; n++) {
          s.disc(x, y + 0.392 * (1 - n), 0.343, 0.161, 0.046, paint([0x582314, 0x694c19, 0x0a3a26][n]), true)
          s.box(x, y + 0.173 + 0.392 * (1 - n), 0.392, 0.353, 0.033, 0.182, black)
        }
        s.move(
          (t) => {
            const k = Math.floor(t * 1.32 + i * 3.5 + j * 1.381)
            return [x, y + 0.392 * (1 - (((k % 3) + 3) % 3)), 0.375, 0, 0, 0]
          },
          (m) => m.disc(0, 0, 0, 0.144, 0.014, lamps[(i + j + 3) % 3], true),
        )
      }
      s.wire([x, h + 0.4, 0], [0, s.h, 0], 0.48, 0.015)
    }
    s.lamp(0.59, 4.577, 0.052, 0.572, 0.56, 0xff460e, 11, false)
    s.lamp(-0.59, 4.577, 0.052, 0.572, 0.56, 0x57d7bb, 11, false)
  },
  // A wheel made of bicycle wheels.
  (s) => {
    s.block(3.241, 1.144)
    for (const sign of [-1, 1]) {
      s.rod([sign * 1.24, 0.016, -0.44], [0, 2.831, -0.44], 0.063, hazard)
      s.box(sign * 1.24, 0.104, -0.44, 0.437, 0.21, 1.24, zinc, 0, true)
    }
    s.move(
      (t) => [0, 2.831, 0, 0, 0, t * 0.324],
      (m) => {
        m.hoop([0, 0, -0.31], 1.461, 0.045, pipe, true, 32)
        m.disc(0, 0, 0, 0.286, 0.711, crimson, true)
        m.disc(0, 0, 0.386, 0.114, 0.061, bulb, true)
        around(9, (a) => {
          m.rod([0, 0, -0.31], [1.46 * sin(a), 1.46 * cos(a), -0.31], 0.019, pipe)
          m.part('cycle', 1.442 * sin(a), 1.442 * cos(a), 0, 0, 0.616, 0, -a)
        })
      },
    )
    s.lamp(0, 5.226, 0.46, 1.27, 0.256, 0xb8d6ff, 22)
  },
  // Barrier booms repeatedly close over a solitary parking bay.
  (s) => {
    s.block(2.712, 2.31)
    for (let i = 0; i < 7; i++) {
      const k = i % 2 === 0 ? 1 : -1,
        z = 0.979 - i * 0.327,
        y = 1.19 + i * 0.228
      s.box(1.255 * k, y / 2, z, 0.34, y, 0.298, i % 2 ? hazard : crimson, 0, true)
      s.box(1.255 * k, y, z, 0.342, 0.171, 0.293, black)
      s.disc(1.255 * k, y, z + 0.169, 0.102, 0.071, ruby, true)
      s.move(
        (t) => [k * 1.243, y, z, 0, 0, -k * (0.098 + 1.275 * (0.5 + 0.5 * sin(0.813 * t + 0.674 * i)))],
        (m) => {
          m.box(-1.127 * k, 0, 0, 2.253, 0.098, 0.079, ivory)
          for (let j = 0; j < 6; j++) m.box(-k * (0.231 + 0.356 * j), 0, 0, 0.157, 0.107, 0.083, crimson)
          m.box(-k * 2.233, 0, 0, 0.074, 0.126, 0.09, bulb)
        },
      )
    }
    s.lamp(0, 4.31, -0.261, 1.699, 0.461, 0xff7a37, 10, false)
  },
  // A trolley conveyor passes through the concrete and returns overhead.
  (s) => {
    s.block(2.434, 1.45)
    s.box(0, 0.101, 0, 2.96, 0.203, 1.581, black, 0, true)
    s.box(0, 2.28, -0.6, 2.247, 4.56, 0.239, teal, 0, true)
    for (const x of [-1.157, 1.157]) s.rod([x, 0.156, 0], [x, 4.587, 0], 0.045, pipe)
    for (const y of [1.108, 3.503]) {
      s.hoop([0, y, -0.343], 1.118, 0.063, hazard, true)
      s.disc(0, y, -0.391, 0.53, 0.208, zinc, true)
    }
    around(10, (a, i) =>
      s.move(
        (t) => {
          const v = (a + 0.45 * t) % TAU
          return [1.068 * sin(v), 2.272 + 1.954 * cos(v), 0.109, 0, 0, 0.164 * sin(t * 1.87 + i)]
        },
        (m) => {
          m.rod([0, 0.453, -0.49], [0, 0.453, 0], 0.031, zinc)
          m.part('cart', 0, -0.099, 0, 0, 0.614)
        },
      ),
    )
    s.lamp(0, 4.634, 0.09, 2.614, 0.314, 0xffdf89, 14)
  },
  // The cones wind up into a suspended yield sign.
  (s) => {
    s.block(2.18, 2.18)
    s.part('hydrant', 0, 0, 0, 0, 1.66)
    s.hoop([0, 0.068, 0], 1.274, 0.033, ivory)
    for (let n = 0; n < 3; n++)
      s.move(
        (t) => [0, 0.161 + 0.067 * sin(t * 2.9 + n), 0, t * (0.397 + 0.187 * n) + n * 2.094],
        (m) => {
          for (let j = 0; j < 9; j++) {
            const r = 1.35 - 0.094 * j,
              a = j * 1.293
            m.part('cone', r * sin(a), j * 0.41, r * cos(a), a, 0.81, 0.43 - j * 0.113)
          }
        },
      )
    for (let i = 0; i < 3; i++) {
      const p = (i * TAU) / 3,
        u = ((i + 1) * TAU) / 3
      s.rod(
        [0.674 * sin(p), 4.213 - 0.674 * cos(p), 0],
        [0.674 * sin(u), 4.213 - 0.674 * cos(u), 0],
        0.062,
        ruby,
      )
    }
    s.lamp(0, 4.124, 0, 1.14, 1.14, 0xfe6029, 8, false)
  },
  // A car crusher, carefully compacting one floor lamp.
  (s) => {
    s.block(2.74, 1.975)
    s.box(0, 0.208, 0, 2.765, 0.418, 2.043, teal, 0, true)
    s.box(0, 4.496, 0, 2.765, 0.434, 2.047, teal, 0, true)
    s.part('lamp', 0, 0.421, 0, 0.14, 1.091)
    for (const x of [-1, 1]) for (const z of [-0.767, 0.767]) s.rod([x, 0.418, z], [x, 4.29, z], 0.071, pipe)
    s.move(
      (t) => [0, 2.913 + 0.493 * cos(t * 0.8), 0],
      (m) => {
        m.box(0, 0, 0, 2.509, 0.244, 1.901, hazard)
        m.rod([0, 0.115, 0], [0, 1.782, 0], 0.256, pipe, 16)
        for (let j = 0; j < 9; j++) m.box(-1.132 + j * 0.28, 0, 0.951, 0.103, 0.247, 0.021, black)
      },
    )
    s.lamp(0, 2.171, 0, 0.52, 0.419, 0xffc457, 31, false)
    s.wire([-1.2, 4.393, 0.962], [1.24, 3.872, -0.53], 0.52, 0.041)
  },
  // The receipt never runs out of paper.
  (s) => {
    s.block(2.713, 1.21)
    for (const x of [-1.012, 1.012]) {
      s.part('vendor', x, 0.021, -0.14, 0, 0.83)
      s.box(x, 1.786, -0.141, 0.783, 0.233, 0.763, hazard)
    }
    s.part('register', 0, 0.868, 0, 0, 1.268)
    s.box(0, 0.437, 0, 1.085, 0.874, 0.996, teal, 0, true)
    s.rod([-1.014, 2.493, -0.093], [1.014, 2.493, -0.093], 0.054, pipe)
    for (const x of [-1.012, 1.012]) s.rod([x, 1.867, -0.09], [x, 2.494, -0.09], 0.031, pipe)
    for (let i = 0; i < 9; i++)
      s.move(
        (t) => {
          const u = (i / 9 + t * 0.169) % 1
          return [0, 1.208 + 1.319 * u, 0.244 + 0.35 * sin(u * PI), 0, 0, 0.036 * sin(22 * u + t)]
        },
        (m) => {
          m.box(0, 0, 0, 0.413, 0.18, 0.019, ivory)
          m.box(-0.026, 0, 0.012, 0.291, 0.013, 0.004, black)
          m.box(0.025, 0.034, 0.012, 0.209, 0.009, 0.004, black)
          m.box(0.11, -0.047, 0.013, 0.071, 0.023, 0.004, crimson)
        },
      )
    s.disc(0, 2.512, 0.044, 0.251, 0.433, ivory, true)
    s.lamp(0, 2.628, 0.162, 0.927, 0.142, 0xedcf8f, 16)
  },
]
