import { around, aqua, black, bulb, crimson, ice, ivory, ruby, zinc, type Design } from './stage'
import { brass, light, paint, steel, STYLE, timber } from '../surfaces'
import { Q, TAU } from '../math'
const { sin, cos, PI } = Math
const walnut = timber(0x4e2d27),
  purple = paint(0x622c84),
  rose = light(0xff3682, 2.01, 0),
  violet = light(0xc68aff, 2.16, 0)
const chrome = steel(0xb1b9c3, 0.199),
  bars = light(0xdaeeff, 1.654, STYLE.broadcast)

export const arcade: Design[] = [
  // The video wall folds in on itself, row by row.
  (s) => {
    s.block(3.253, 1.787)
    s.box(0, 0.244, 0, 3.231, 0.487, 1.871, black, 0, true)
    for (const x of [-1.512, 1.512]) s.box(x, 3.226, -0.411, 0.133, 5.744, 0.442, walnut, 0, true)
    for (let j = 0; j < 9; j++) {
      const y = 0.894 + j * 0.601
      s.rod([-1.547, y, -0.196], [1.547, y, -0.196], 0.055, zinc)
      s.move(
        (t, look) => [
          0,
          y,
          -0.173,
          0.214 * sin(1.043 * t + j * 0.68) + 0.154 * sin(look),
          0.043 * sin(t * 0.82 + j),
        ],
        (m) => {
          for (let i = -2; i <= 2; i++) m.part('crt', 0.583 * i, -0.251, 0.096, 0, 1.004)
          m.box(0, -0.278, 0.081, 2.901, 0.038, 0.681, black)
          m.box(0, -0.28, 0.427, 2.805, 0.014, 0.009, j % 2 ? rose : ice)
        },
      )
      if (j % 2 === 0) s.wire([-1.533, y, -0.433], [1.531, y + 0.614, -0.484], 0.663, 0.019)
    }
    s.lamp(0, 4.414, 0.586, 2.639, 0.594, 0x8dbbff, 5, false)
    s.lamp(0, 1.879, 0.528, 2.674, 0.489, 0xff5289, 6, false)
  },
  // A pair of giant film reels throws the same few feet of film back and forth.
  (s) => {
    s.block(3.194, 1.764)
    s.box(0, 0.696, 0, 2.511, 1.392, 1.639, walnut, 0, true)
    s.box(0, 2.998, -0.514, 1.91, 5.993, 0.294, black, 0, true)
    s.part('projector', 0, 1.396, 0.237, 0.416, 1.892)
    s.disc(-0.693, 0.701, 0.846, 0.298, 0.066, ivory, true)
    s.disc(0.693, 0.701, 0.846, 0.298, 0.066, ivory, true)
    for (let i = 0; i < 2; i++) {
      const x = i ? 0.721 : -0.721,
        y = 3.093 + i * 1.938
      s.disc(x, y, -0.142, 0.956, 0.242, black, true)
      s.move(
        (t) => [x, y, 0.041, 0, 0, t * (i ? 1.712 : -1.238)],
        (m) => {
          m.hoop([0, 0, 0], 1.084, 0.049, chrome, true, 32)
          m.hoop([0, 0, 0], 0.924, 0.027, brass, true, 28)
          m.disc(0, 0, 0, 0.247, 0.226, aqua, true)
          m.disc(0, 0, 0.127, 0.094, 0.038, bulb, true)
          around(6, (a) => m.rod([0, 0, 0], [1.076 * sin(a), 1.076 * cos(a), 0], 0.041, chrome))
        },
      )
      s.rod([x + (i ? 0.862 : -0.862), y, 0], [0.196 * (i ? 1 : -1), 1.726, 0.255], 0.028, walnut)
    }
    s.lamp(0, 5.942, 0.369, 2.491, 0.267, 0xffda99, 13)
  },
  // All the horses have been turned to face the center post.
  (s) => {
    s.block(3.207, 3.183)
    s.disc(0, 0.196, 0, 1.782, 0.391, purple)
    s.disc(0, 0.403, 0, 1.757, 0.061, walnut)
    s.rod([0, 0.218, 0], [0, 4.639, 0], 0.162, brass, 14)
    s.rod([0, 4.514, 0], [0, 3.777, 0], 0.124, crimson, 20, 1.833)
    s.hoop([0, 3.764, 0], 1.817, 0.062, brass)
    around(24, (a) => {
      const x = 1.814 * sin(a),
        z = 1.814 * cos(a)
      s.rod([x, 3.757, z], [0, 4.518, 0], 0.021, ivory)
      s.disc(x, 3.706, z, 0.061, 0.097, bulb)
    })
    around(6, (a, i) =>
      s.move(
        (t) => [0, 0.914 + 0.378 * sin(t * 1.471 + i * 1.041), 0, a + 0.473 * t],
        (m) => {
          m.part('pony', 0, 0, 1.055, Q, 0.814)
          m.rod([0, -0.853, 1.055], [0, 3.214, 1.055], 0.033, brass)
          m.disc(0, 1.164, 1.055, 0.072, 0.131, brass)
        },
      ),
    )
    s.lamp(0, 3.534, 0, 2.404, 2.371, 0xffb979, 4, false)
  },
  // One photo booth prints an empty strip. The other takes the pictures back.
  (s) => {
    s.block(3.18, 1.912)
    for (const k of [-1, 1]) {
      s.part('booth', 0.798 * k, 0, -0.237, -0.021 * k, 0.984)
      s.rod([0.798 * k, 2.071, -0.511], [0.798 * k, 4.146, -0.511], 0.056, brass)
      s.disc(0.798 * k, 4.144, -0.203, 0.264, 0.689, chrome, true)
      s.disc(0.798 * k, 4.145, 0.162, 0.133, 0.073, rose, true)
    }
    s.rod([-0.798, 4.478, 0.061], [0.798, 4.478, 0.061], 0.112, ivory)
    for (let i = 0; i < 16; i++)
      s.move(
        (t) => {
          const a = (i / 16 + t * 0.113) * TAU
          return [-0.826 * cos(a), 2.711 + 1.733 * sin(a), 0.523 + 0.057 * sin(a * 3), 0, 0, -a]
        },
        (m) => {
          m.box(0, 0, 0, 0.344, 0.491, 0.03, ivory)
          m.box(0, 0.024, 0.017, 0.291, 0.359, 0.014, black)
          m.box(0, 0.023, 0.026, 0.258, 0.292, 0.007, i % 5 === 2 ? bars : purple)
        },
      )
    s.lamp(0, 3.921, 0.432, 1.938, 0.526, 0xfca1eb, 6, false)
  },
  // Cabinets pivot overhead like a claw machine trying to grab a single coin.
  (s) => {
    s.block(3.133, 2.984)
    s.disc(0, 0.214, 0, 1.612, 0.428, black)
    s.hoop([0, 0.422, 0], 1.594, 0.032, violet)
    s.move(
      (t) => [0, 0.891 + 0.205 * sin(1.683 * t), 0, 2.496 * t],
      (m) => {
        m.disc(0, 0, 0, 0.196, 0.039, brass, true)
        m.hoop([0, 0, 0.027], 0.163, 0.01, bulb, true)
      },
    )
    around(6, (a, i) => {
      const x = 1.187 * sin(a),
        z = 1.187 * cos(a)
      s.rod([x, 4.046, z], [0, 5.43, 0], 0.077, zinc)
      s.rod([x, 3.762, z], [x, 4.063, z], 0.143, crimson)
      s.move(
        (t) => [x, 3.847, z, a, 0.167 + 0.442 * sin(t * 0.73 + i * 0.412), PI],
        (m) => {
          m.part('arcade', 0, 0, 0, 0, 0.91)
          m.box(0, 1.763, 0, 0.742, 0.089, 0.693, black)
          m.box(0, 1.786, 0.351, 0.522, 0.043, 0.046, rose)
        },
      )
    })
    s.rod([0, 5.362, 0], [0, s.room.h, 0], 0.101, black)
    s.lamp(0, 2.031, 0, 0.737, 0.741, 0xf697ff, 16, false)
  },
  // Two escalators go up. Neither has an upper floor.
  (s) => {
    s.block(3.068, 2.413)
    s.box(0, 0.122, 0, 3.086, 0.244, 2.516, black, 0, true)
    for (const x of [-1.434, 0, 1.434]) {
      s.rod([x, 0.292, 1.186], [x, 3.421, -1.181], 0.141, zinc)
      s.rod([x, 1.25, 1.186], [x, 4.378, -1.181], 0.069, black)
      s.rod([x, 1.133, 1.186], [x, 4.261, -1.181], 0.042, x ? ice : rose)
      for (let i = 0; i < 9; i++)
        s.rod(
          [x, 0.292 + 0.39 * i, 1.186 - 0.296 * i],
          [x, 1.251 + 0.39 * i, 1.186 - 0.296 * i],
          0.022,
          chrome,
        )
    }
    for (let j = 0; j < 13; j++)
      s.move(
        (t) => {
          const k = (j / 13 + t * 0.168) % 1
          return [0, 3.13 * k, -2.368 * k]
        },
        (m) => {
          m.box(0.712, 0.279, 1.177, 1.235, 0.242, 0.211, zinc)
          m.box(0.712, 0.398, 1.273, 1.207, 0.033, 0.036, ivory)
          m.box(-0.712, 0.279, 1.177, 1.235, 0.242, 0.211, zinc)
          m.box(-0.712, 0.398, 1.273, 1.207, 0.033, 0.036, ivory)
          if (j === 2) m.part('case', 0.711, 0.407, 1.162, 0.17, 0.782)
        },
      )
    s.box(0, 3.483, -1.342, 3, 0.271, 0.453, black, 0, true)
    s.lamp(0, 3.317, -1.197, 2.392, 0.211, 0xe2bdff, 13)
  },
  // The ten pins fall and stand up again without a ball.
  (s) => {
    s.block(3.237, 2.849)
    s.box(0, 0.202, 0, 3.226, 0.412, 2.787, walnut, 0, true)
    for (const k of [-1, 1]) {
      s.box(k * 1.47, 0.437, 0, 0.124, 0.273, 2.786, chrome)
      s.rod([k * 1.47, 0.493, -1.319], [k * 1.47, 2.413, -1.319], 0.072, zinc)
    }
    s.box(0, 2.371, -1.276, 3.142, 0.449, 0.256, purple, 0, true)
    for (let i = 0; i < 8; i++)
      s.disc((i - 3.5) * 0.352, 2.37, -1.127, 0.113, 0.069, i % 2 ? rose : bulb, true)
    for (let row = 0; row < 4; row++)
      for (let i = 0; i <= row; i++) {
        const x = (i - row * 0.5) * 0.573,
          z = 0.329 - row * 0.393
        s.move(
          (t) => [x, 0.417, z, 0, -0.992 * Math.max(0, sin(t * 1.314 - row * 0.234 - 0.583 * i)) ** 6],
          (m) => {
            m.rod([0, 0.015, 0], [0, 0.323, 0], 0.098, ivory, 10, 0.148)
            m.rod([0, 0.323, 0], [0, 0.661, 0], 0.148, ivory, 10, 0.061)
            m.disc(0, 0.659, 0, 0.072, 0.094, crimson)
            m.rod([0, 0.722, 0], [0, 0.831, 0], 0.084, ivory, 10, 0.061)
          },
        )
      }
    s.lamp(0, 2.103, -1.118, 2.469, 0.213, 0xff72c9, 12)
  },
  // Prizes disappear into the jaws of a giant ticket counter.
  (s) => {
    s.block(3.343, 1.746)
    s.box(0, 0.576, -0.061, 3.273, 1.149, 1.614, aqua, 0, true)
    s.box(0, 0.616, 0.763, 2.911, 0.67, 0.043, black)
    for (let i = -3; i <= 3; i++) {
      s.box(0.387 * i, 0.621, 0.791, 0.314, 0.446, 0.018, ivory)
      s.box(0.387 * i, 0.635, 0.807, 0.169, 0.051, 0.018, purple)
    }
    for (const x of [-1.501, 1.501]) {
      s.rod([x, 1.137, -0.096], [x, 3.313, -0.096], 0.116, chrome)
      s.disc(x, 2.472, -0.096, 0.189, 0.241, purple)
    }
    s.box(0, 3.24, -0.097, 3.283, 0.293, 0.861, black, 0, true)
    s.move(
      (t) => [0.883 * sin(0.716 * t), 2.683 + 0.18 * cos(t * 1.431), 0],
      (m) => {
        m.box(0, 0, 0, 1.145, 0.31, 0.577, crimson)
        for (let j = 0; j < 5; j++)
          m.rod([-0.435 + 0.211 * j, -0.145, 0], [-0.435 + 0.211 * j, -0.531, 0], 0.084, ivory, 8, 0.01)
        for (const x of [-0.331, 0.331]) m.disc(x, 0.024, 0.302, 0.095, 0.051, ruby, true)
      },
    )
    for (let i = -2; i <= 2; i++)
      s.part('duck', i * 0.516, 1.146, 0.211, i * 0.473, 0.494, 0, 0, i % 2 ? 0xffc520 : 0xebaada)
    s.lamp(0, 3.035, -0.294, 2.664, 0.337, 0xffb654, 9)
  },
]
