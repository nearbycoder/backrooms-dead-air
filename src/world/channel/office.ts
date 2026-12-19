import { around, black, bulb, ice, ivory, ruby, zinc, type Design } from './stage'
import { brass, cloth, paint, steel, timber } from '../surfaces'
import { Q } from '../math'
const { sin, cos, abs } = Math
const oak = timber(0x713f2c),
  grey = steel(0x66675b, 0.52),
  manila = paint(0xd3ad64),
  linen = paint(0xdcd5bb),
  green = cloth(0x284731)

export const office: Design[] = [
  // File drawers extend in a wandering wave, exposing the folders inside.
  (s) => {
    s.block(3.194, 1.424)
    for (let i = -2; i <= 2; i++) {
      const x = 0.609 * i,
        n = 15 - abs(i) * 2,
        h = 0.369 * n
      s.box(x, h * 0.5, -0.347, 0.593, h, 0.711, grey, 0, true)
      for (let j = 0; j < n; j++)
        if ((j + i + 8) % 3 !== 1) {
          const y = 0.188 + 0.369 * j
          s.box(x, y, 0.023, 0.57, 0.353, 0.043, ivory)
          s.box(x, y + 0.041, 0.06, 0.175, 0.061, 0.032, grey)
          s.box(x, y - 0.073, 0.058, 0.143, 0.043, 0.041, brass)
        }
    }
    for (let group = 0; group < 6; group++)
      s.move(
        (t) => [0, 0, 0.463 * (0.5 + 0.5 * sin(t * 1.582 - group * 1.047)) ** 3],
        (m) => {
          for (let i = -2; i <= 2; i++)
            for (let j = 0; j < 15 - abs(i) * 2; j++) {
              if ((j + i + 8) % 3 !== 1 || (2 * i + j + 24) % 6 !== group) continue
              const x = i * 0.609,
                y = 0.188 + 0.369 * j
              m.box(x, y, 0.023, 0.57, 0.353, 0.043, linen)
              m.box(x, y - 0.105, -0.273, 0.533, 0.109, 0.576, grey)
              m.box(x, y + 0.041, 0.06, 0.175, 0.061, 0.032, black)
              m.box(x, y - 0.073, 0.058, 0.143, 0.043, 0.041, brass)
              for (let k = 0; k < 4; k++)
                m.box(x, y + 0.043, -0.082 - 0.101 * k, 0.481, 0.223, 0.045, k === 1 ? green : manila)
            }
        },
      )
    s.lamp(0, 5.693, 0.56, 2.593, 0.301, 0xffdea2, 23)
  },
  // The photocopier writes its own power cord onto a strip of paper.
  (s) => {
    s.block(2.295, 1.672)
    s.box(0, 0.526, 0, 1.553, 1.051, 1.041, linen, 0, true)
    for (let j = 0; j < 3; j++) s.box(0, 0.23 + j * 0.26, 0.526, 1.421, 0.049, 0.02, zinc)
    s.box(0, 1.247, 0, 1.704, 0.39, 1.117, black)
    s.box(0, 1.506, 0, 1.757, 0.133, 1.176, linen, 0, true)
    for (const x of [-0.707, 0.707]) s.rod([x, 1.553, -0.307], [x, 4.824, -0.307], 0.051, zinc)
    for (const y of [1.728, 4.83]) {
      s.rod([-0.731, y, -0.268], [0.731, y, -0.268], 0.152, black, 18)
      s.rod([-0.682, y, -0.242], [0.682, y, -0.242], 0.166, linen, 24)
    }
    s.box(0, 3.269, -0.199, 1.314, 3.203, 0.021, ivory)
    for (let i = 0; i < 13; i++) {
      const p = i * 0.478
      s.rod(
        [0.371 * sin(p), 1.73 + i * 0.238, -0.172],
        [0.371 * sin(p + 0.478), 1.968 + i * 0.238, -0.172],
        0.031,
        black,
      )
    }
    s.wire([0.553, 1.186, 0.164], [1.081, 0, 0.583], 0.052, 0.039)
    s.move(
      (t) => [0, 3.263 + 1.491 * sin(1.311 * t), -0.044],
      (m) => {
        m.box(0, 0, 0, 1.588, 0.185, 0.171, grey)
        m.box(0, -0.043, 0.087, 1.427, 0.047, 0.041, ice)
        for (const x of [-0.706, 0.706]) m.rod([x, 0, -0.336], [x, 0, 0], 0.083, manila)
      },
    )
    s.lamp(0, 4.664, 0.113, 1.207, 0.276, 0x9cfbff, 18)
  },
  // A full board meeting is reflected above an empty conference table.
  (s) => {
    s.block(3.026, 2.747)
    s.rod([0, 0.01, 0], [0, 4.8, 0], 0.147, brass)
    for (const y of [0.79, 3.681]) {
      s.disc(0, y, 0, 0.891, 0.115, oak)
      s.hoop([0, y, 0], 0.899, 0.021, brass)
    }
    around(7, (a) => {
      s.part('officechair', 1.26 * sin(a), 0, 1.26 * cos(a), a + Math.PI, 0.947)
      s.part('mug', 0.688 * sin(a), 0.849, 0.688 * cos(a), a, 1.057)
    })
    s.move(
      (t) => [0, 4.577, 0, t * 0.212],
      (m) =>
        around(7, (a) => {
          m.part('officechair', 1.26 * sin(a), 0, 1.26 * cos(a), a + Math.PI, 0.947, Math.PI)
          m.part('mug', 0.688 * sin(a), -0.959, 0.688 * cos(a), a, 1.057, Math.PI)
        }),
    )
    s.hoop([0, 2.266, 0], 0.47, 0.043, bulb)
    s.lamp(0, 2.272, 0, 0.782, 0.782, 0xffc98d, 13, false)
  },
  // The paper stairway types on its own.
  (s) => {
    s.block(3.413, 1.859)
    for (let j = 0; j < 13; j++) {
      const x = (j - 6) * 0.249,
        y = 0.157 + j * 0.286,
        z = 0.574 - j * 0.108
      s.box(x, y / 2, z, 0.246, y, 1.034, ivory, 0, true)
      for (let k = 0; k < 4; k++)
        s.box(x, y * (0.08 + 0.222 * k), z + 0.523, 0.244, 0.024, 0.023, k % 2 ? manila : zinc)
      s.move(
        (t) => [x, y + 0.124 + 0.118 * sin(t * 2.131 - j * 0.807), z],
        (m) => {
          m.box(0, 0, 0, 0.237, 0.181, 1.024, black)
          m.box(0, 0.108, 0, 0.206, 0.035, 0.934, linen)
          m.box(0, 0.129, 0.299, 0.06, 0.009, 0.114, grey)
        },
      )
      if (j % 3 === 0) s.box(x, y - 0.094, z + 0.535, 0.166, 0.025, 0.018, bulb)
    }
    s.lamp(0.82, 4.174, -0.14, 1.364, 0.41, 0xfff2ce, 14)
  },
  // Switchboard cords hang over an outsize receiver. No two lines ring together.
  (s) => {
    s.block(3.068, 1.391)
    s.box(0, 2.109, -0.356, 2.84, 4.216, 0.437, oak, 0, true)
    s.frame(0, 2.159, -0.098, 2.58, 3.881, brass)
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.361
      for (let j = 0; j < 6; j++) {
        const y = 0.59 + j * 0.574
        s.box(x, y, -0.106, 0.314, 0.469, 0.085, green)
        s.disc(x, y + 0.053, -0.049, 0.071, 0.056, brass, true)
        s.disc(x, y + 0.053, -0.012, 0.051, 0.036, black, true)
        s.disc(x, y - 0.114, -0.012, 0.031, 0.043, (i + j + 8) % 3 ? ruby : bulb, true)
      }
      s.wire([x, 3.512, 0], [-x * 0.72, 1.211, 0.442], 0.65 + 0.397 * cos(i), 0.015, i % 2 ? black : manila)
      s.move(
        (t) => [x, 2.594, 0.278, 0, 0, 0.053 * sin(t * 14 + i) * Math.max(0, sin(0.71 * t + 2.006 * i)) ** 8],
        (m) => {
          m.part('phone', 0, 0, 0, 0, 1.127, Q)
        },
      )
    }
    s.part('phone', 0, 0, 0.325, 0.011, 4.176)
    s.lamp(0, 4.127, 0.233, 2.472, 0.369, 0xfabe79, 14)
  },
  // A flock of desk lamps searches a very small patch of green.
  (s) => {
    s.block(2.784, 2.369)
    s.box(0, 0.146, 0, 2.584, 0.28, 2.137, oak, 0, true)
    s.box(0, 0.294, 0, 2.503, 0.01, 2.021, green)
    s.part('plant', 0, 0.301, 0, 0, 1.317)
    around(9, (a, i) => {
      const x = 1.156 * sin(a),
        z = 0.968 * cos(a),
        y = 1.691 + 0.48 * cos(3 * a)
      s.rod([x, 0.259, z], [x, y, z], 0.039, brass)
      s.disc(x, 0.34, z, 0.199, 0.071, black)
      s.move(
        (t, look) => [
          x,
          y,
          z,
          a + Math.PI + 0.223 * sin(t + i) + 0.25 * sin(look - a),
          0.23 * cos(0.782 * t + i),
        ],
        (m) => {
          m.disc(0, 0, 0, 0.107, 0.145, brass, true)
          m.rod([0, 0, 0], [0, 0.413, 0.568], 0.043, black)
          m.rod([0, 0.413, 0.568], [0, 0.395, 0.77], 0.042, black)
          m.rod([0, 0.449, 0.749], [0, 0.147, 0.749], 0.085, i % 3 ? green : manila, 16, 0.237)
          m.disc(0, 0.144, 0.749, 0.19, 0.028, bulb)
        },
      )
    })
    s.lamp(0, 2.721, 0, 1.313, 1.101, 0xffce82, 6, false)
  },
  // A coffee break trapped in free fall. The room has no coffee machine.
  (s) => {
    s.block(2.349, 1.577)
    s.part('desk', 0, 0, 0, 0, 1.383)
    s.part('mug', 0.69, 1.051, -0.05, 0.46, 2.283)
    s.disc(-0.404, 1.077, 0.172, 0.319, 0.017, oak)
    s.rod([-0.404, 1.084, 0.172], [-0.404, 3.361, 0.172], 0.021, oak, 8, 0.041)
    s.move(
      (t) => [
        -0.416,
        3.294 + 0.049 * sin(t * 1.481),
        0.179,
        0.283 * sin(t * 0.6),
        0.059,
        0.412 * sin(t * 1.044) + 1.392,
      ],
      (m) => m.part('mug', 0, -0.517, 0, 0, 5.03),
    )
    for (let i = 0; i < 8; i++)
      s.move(
        (t) => {
          const f = (i * 0.125 + t * 0.223) % 1,
            a = f * 9.423 + t * 0.469,
            r = 0.221 + 0.65 * sin(f * 3.142)
          return [-0.37 + r * sin(a), 1.242 + 1.739 * f, 0.047 + r * cos(a), a, 1.865 * f, 0.792 * cos(a)]
        },
        (m) => m.part('mug', 0, 0, 0, 0, 1.767),
      )
    s.lamp(0, 3.764, -0.56, 1.272, 0.194, 0xffdbac, 13)
  },
  // The employee waiting room slowly stacks its furniture into a corner.
  (s) => {
    s.block(3.187, 1.966)
    s.box(0, 0.063, 0, 3.242, 0.126, 1.943, oak, 0, true)
    s.box(0, 0.131, 0, 3.14, 0.019, 1.761, green)
    s.part('sofa', 0, 0.145, -0.274, 0, 1.18)
    for (const k of [-1, 1]) {
      s.part('file', k * 1.302, 0.143, -0.418, 0, 0.927)
      s.part('carton', k * 1.302, 1.479, -0.418, 0.219 * k, 0.884)
    }
    for (let j = 0; j < 5; j++)
      s.move(
        (t) => {
          const v = 0.5 + 0.5 * sin(t * 0.751 + j * 0.136)
          return [
            (j - 2) * 0.587 * (1 - 0.864 * v),
            1.149 + 0.365 * j + 0.11 * cos(t + j),
            0.353 - 0.161 * v,
            0.173 * j + 0.286 * sin(t * 0.71 + j),
            0.266 * sin(j + v),
            0.038 * j,
          ]
        },
        (m) => m.part('chair', 0, 0, 0, 0, 0.714),
      )
    s.lamp(0, 3.272, -0.768, 2.108, 0.233, 0xffd987, 8)
  },
]
