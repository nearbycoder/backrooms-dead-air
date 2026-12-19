import { around, black, bulb, crimson, ice, ivory, pipe, ruby, zinc, type Design, type Kit } from './stage'
import { concrete, light, paint, steel, STYLE, timber } from '../surfaces'
import { Q, TAU } from '../math'
const { sin, cos, PI } = Math
const siding = paint(0xb6a086),
  walnut = timber(0x4b3a2b),
  roof = steel(0x354541, 0.7),
  snow = light(0xafceef, 0.76, STYLE.screen)
function house(m: Kit, w: number, height: number) {
  m.box(0, height / 2, 0, w, height, w * 0.551, siding)
  for (let i = 0; i < 7; i++) m.box(0, (height * (i + 0.5)) / 7, 0, w + 0.012, 0.027, w * 0.561, ivory)
  for (const k of [-1, 1]) {
    m.rod([0, height + 0.516, 0], [k * w * 0.594, height, 0.001], 0.08, roof)
    for (let i = 0; i < 8; i++)
      m.box(k * (i + 0.5) * w * 0.074, height + 0.5 - i * 0.067, 0, w * 0.084, 0.094, w * 0.636, roof)
    m.box(k * w * 0.294, height * 0.59, w * 0.29, w * 0.192, height * 0.439, 0.052, walnut)
    m.box(k * w * 0.294, height * 0.59, w * 0.308, w * 0.155, height * 0.371, 0.043, k === 1 ? bulb : snow)
    m.box(k * w * 0.294, height * 0.59, w * 0.324, 0.023, height * 0.41, 0.024, black)
    m.box(k * w * 0.294, height * 0.59, w * 0.325, w * 0.185, 0.021, 0.024, black)
  }
  m.box(0, height * 0.315, w * 0.29, w * 0.217, height * 0.642, 0.062, crimson)
  m.disc(w * 0.067, height * 0.312, w * 0.321, 0.024, 0.061, bulb, true)
  m.box(w * 0.281, height + 0.418, -w * 0.106, 0.188, 0.619, 0.24, walnut)
}

export const night: Design[] = [
  // The same house is stacked on its own roof three times. Every
  // address on the street points to a different upstairs window.
  (s) => {
    s.block(3.099, 2.052)
    s.box(0, 0.141, 0, 3.199, 0.277, 2.047, concrete, 0, true)
    house(s, 2.469, 1.314)
    for (let j = 0; j < 2; j++)
      s.move(
        (t) => [
          0,
          1.961 + j * 1.914 + 0.084 * sin(t * 0.87 + j),
          0,
          0.426 * (j === 1 ? 1 : -1) * sin(0.71 * t + j),
        ],
        (m) => {
          m.box(0, 0, 0, 2.531, 0.111, 1.791, walnut)
          house(m, 2.257, 1.279)
        },
      )
    s.rod([-1.314, 0, -0.845], [-1.314, 6.353, -0.845], 0.036, pipe)
    for (const h of [4.523, 4.937, 5.431, 6.076]) s.rod([-1.714, h, -0.848], [-0.934, h, -0.848], 0.021, zinc)
    for (const h of [0.92, 2.683, 4.574]) s.lamp(0.251, h, 0.929, 0.844, 0.273, 0xffde85, 8, false)
  },
  // Three swings at the bus stop. The center one moves against the beat.
  (s) => {
    s.block(3.323, 3.194)
    for (const k of [-1, 1]) {
      for (const z of [-1.321, 1.321]) {
        s.rod([1.527 * k, 0, z], [1.527 * k, 2.731, 0], 0.064, crimson)
        s.disc(1.527 * k, 0.073, z, 0.156, 0.146, concrete)
      }
      s.rod([1.527 * k, 0.863, -0.891], [1.527 * k, 0.863, 0.891], 0.045, pipe)
    }
    s.rod([-1.647, 2.731, 0], [1.647, 2.731, 0], 0.073, ivory)
    for (let i = -1; i <= 1; i++)
      s.move(
        (t) => [i * 0.916, 2.727, 0, 0, (i === 0 ? -0.776 : 0.627) * sin(t * 2.08 + 0.271 * i)],
        (m) => {
          m.part('swing', 0, -2.25, 0, 0, [1.142, 2.25 / 1.94, 1.142])
          if (i === 0) m.part('phone', 0, -2.17, 0, -0.232, 0.911)
        },
      )
    s.rod([1.507, 2.732, 0], [1.507, 4.621, 0], 0.062, roof)
    s.rod([1.507, 4.621, 0], [0, 4.621, 0], 0.079, roof)
    s.disc(0, 4.594, 0, 0.379, 0.156, roof)
    s.disc(0, 4.499, 0, 0.31, 0.051, bulb)
    s.lamp(0, 4.421, 0, 0.58, 0.582, 0xffc28e, 39, false)
  },
  // An eclipse rehearsed behind a little grove of model trees.
  (s) => {
    s.block(3.313, 1.992)
    for (let i = -4; i <= 4; i++)
      s.part(
        i % 2 ? 'pine' : 'spruce',
        i * 0.391,
        0,
        0.36 * cos(7 * i),
        0.425 * i,
        0.116 + 0.09 * sin(i * 3.981) ** 2,
      )
    s.disc(0, 3.552, -0.346, 1.668, 0.214, black, true)
    s.disc(0, 3.552, -0.225, 1.544, 0.032, ice, true)
    for (const r of [1.551, 1.627]) s.hoop([0, 3.552, -0.199], r, 0.024, ivory, true, 36)
    for (let i = 0; i < 8; i++) {
      const x = 0.856 * sin(i * 2.89),
        y = 3.552 + 0.967 * sin(i * 7.173)
      s.disc(x, y, -0.196, 0.077 + 0.202 * cos(i * 2.083) ** 2, 0.009, snow, true)
    }
    s.move(
      (t) => [0.921 * sin(0.298 * t), 3.552 + 0.246 * cos(t * 0.298), -0.139, 0, 0, 0.109 * t],
      (m) => {
        m.disc(0, 0, 0, 1.421, 0.073, black, true)
        m.hoop([0, 0, 0], 1.428, 0.013, zinc, true, 36)
      },
    )
    s.lamp(0, 3.469, 0, 2.401, 0.953, 0x77ceff, 6, false)
  },
  // Streetlights bend toward the last hydrant in the street.
  (s) => {
    s.block(3.13, 2.423)
    s.part('hydrant', 0, 0, 0, 0.23, 1.733)
    around(8, (a, i) => {
      const x = 1.487 * sin(a),
        z = 1.177 * cos(a),
        h = 2.632 + 0.866 * (1.04 + cos(a * 3.817))
      s.disc(x, 0.327, z, 0.116, 0.643, roof)
      s.rod([x, 0.314, z], [x, h, z], 0.049, pipe)
      s.move(
        (t) => [x, h, z, a + PI + 0.423 * sin(t * 0.621 + i), 0.186 + 0.217 * sin(t * 1.374 + 0.973 * i)],
        (m) => {
          m.rod([0, 0, 0], [0, 0.284, 0.798], 0.046, zinc)
          m.box(0, 0.296, 0.824, 0.417, 0.124, 0.69, roof)
          m.box(0, 0.207, 0.824, 0.366, 0.069, 0.592, i % 2 ? bulb : ice)
        },
      )
      if (i % 2 === 0)
        s.lamp(x * 0.442, h - 0.083, z * 0.442, 0.682, 0.591, i % 4 ? 0x9ac5ff : 0xffb149, 8, false)
    })
  },
  // All dishes point to the same place in the sky, then slowly turn to you.
  (s) => {
    s.block(3.061, 2.32)
    for (let j = 0; j < 4; j++) {
      const a = j * Q,
        x = 1.192 * sin(a + 0.41),
        z = 0.812 * cos(a + 0.41)
      s.rod([x, 0.073, z], [0.243 * sin(a), 5.544, 0.219 * cos(a)], 0.054, pipe)
      s.box(x, 0.094, z, 0.399, 0.188, 0.391, concrete, 0, true)
      for (let i = 0; i < 4; i++)
        s.rod([x * (1 - i * 0.202), i * 1.274, z * (1 - i * 0.202)], [0, (i + 1) * 1.274, 0], 0.015, crimson)
    }
    s.rod([0, 0.013, 0], [0, 6.787, 0], 0.091, crimson, 14)
    s.disc(0, 6.815, 0, 0.132, 0.211, ruby)
    for (let i = 0; i < 6; i++) {
      const y = 0.316 + i * 0.788,
        a = i * 2.612
      s.rod([0, y, 0], [1.104 * sin(a), y, 1.104 * cos(a)], 0.043, pipe)
      s.move(
        (t, look) => [
          1.043 * sin(a),
          y,
          1.043 * cos(a),
          look + 1.144 * sin(0.553 * t + i),
          0.268 * sin(t * 0.438 + i),
        ],
        (m) => m.part('dish', 0, 0, 0, 0, 0.861),
      )
    }
    s.part('crt', 0, 0, 0.683, 0, 1.753)
    s.lamp(0, 5.837, 0, 1.898, 0.534, 0xb9deff, 12, false)
    s.lamp(0, 1.046, 0.749, 0.732, 0.699, 0xb2cdff, 7, false)
  },
  // A drive-in showing nothing. The car radios are tuned to the house PA.
  (s) => {
    s.block(3.293, 2.631)
    s.box(0, 3.336, -0.962, 3.423, 2.411, 0.171, roof, 0, true)
    s.frame(0, 3.334, -0.847, 3.36, 2.352, ivory, 0.098)
    s.room.plane(...s.at(0, 3.333, -0.837), 3.211, 2.213, snow, s.yaw, false, false)
    for (const k of [-1, 1]) {
      s.box(k * 1.274, 1.164, -0.953, 0.17, 2.332, 0.189, zinc, 0, true)
      s.box(k * 1.271, 1.337, -0.838, 0.376, 0.65, 0.269, black)
      s.disc(k * 1.271, 1.341, -0.687, 0.134, 0.082, zinc, true)
      s.part('car', k * 0.784, 0, 0.112, 0.223 * k, 0.514)
    }
    s.part('projector', 0, 0.918, 0.804, Q, 1.124)
    s.box(0, 0.447, 0.861, 0.648, 0.916, 0.896, walnut, 0, true)
    s.move(
      (t) => [0, 3.351 + 1.068 * sin(t * 1.058), -0.807],
      (m) => m.box(0, 0, 0, 3.173, 0.057, 0.014, ice),
    )
    s.lamp(0, 3.619, -0.577, 2.662, 0.596, 0xd3e4ff, 6, false)
  },
  // A petrol station in the middle of the carpet. The fuel hoses hang to the sky.
  (s) => {
    s.block(3.28, 1.788)
    s.box(0, 0.103, 0, 3.291, 0.207, 1.492, concrete, 0, true)
    for (const k of [-1, 1]) {
      s.rod([1.226 * k, 0.197, -0.547], [1.226 * k, 3.127, -0.547], 0.114, crimson)
      s.part('gas', 0.788 * k, 0.209, 0.088, -0.26 * k, 0.981)
    }
    s.box(0, 3.293, 0, 3.51, 0.415, 1.983, crimson, 0, true)
    s.box(0, 3.333, 0, 3.519, 0.154, 1.998, ivory)
    s.box(0, 3.197, 0, 3.526, 0.033, 2.002, ruby)
    for (let j = -2; j <= 2; j++)
      s.move(
        (t) => [j * 0.547, 3.481, 0, 0.246 * sin(t + 0.53 * j), 0, 0.318 * sin(0.818 * t + j)],
        (m) => {
          let x = 0
          for (let i = 0; i < 16; i++) {
            const u = 0.214 * sin((i + 1) * 0.656 + j * 0.178)
            m.rod([x, i * 0.176, 0], [u, (i + 1) * 0.176, 0], 0.031, black)
            x = u
          }
          m.box(x, 2.841, 0, 0.192, 0.372, 0.118, j % 2 ? crimson : roof)
          m.rod([x, 2.986, 0], [x + 0.179, 3.167, 0], 0.04, pipe)
        },
      )
    s.lamp(0, 3.028, 0.276, 2.879, 0.416, 0xe5f5ff, 13, false)
    s.rod([-1.422, 3.057, 0.269], [1.422, 3.057, 0.269], 0.039, ice)
  },
  // All roads lead back to the red light on the hill.
  (s) => {
    s.block(2.997, 2.771)
    s.disc(0, 0.161, 0, 1.692, 0.314, concrete)
    s.rod([0, 0.311, 0], [0, 4.412, 0], 1.198, ivory, 24, 0.583)
    for (let j = 0; j < 4; j++) {
      const r = 1.115 - j * 0.143,
        y = 0.843 + j * 0.961
      s.rod([0, y, 0], [0, y + 0.329, 0], r + 0.012, crimson, 24, r - 0.032)
      s.box(0, y + 0.66, r - 0.062, 0.218, 0.322, 0.071, black)
    }
    s.disc(0, 4.429, 0, 1.083, 0.136, black)
    s.hoop([0, 5.041, 0], 1.045, 0.032, pipe)
    around(12, (a) =>
      s.rod([1.042 * sin(a), 4.473, 1.042 * cos(a)], [1.042 * sin(a), 5.039, 1.042 * cos(a)], 0.017, zinc),
    )
    s.disc(0, 5.572, 0, 0.786, 0.114, roof)
    s.rod([0, 5.627, 0], [0, 6.216, 0], 0.822, crimson, 24, 0.019)
    s.disc(0, 6.263, 0, 0.071, 0.163, ruby)
    s.move(
      (t) => [0, 5.078, 0, (t * 1.058) % TAU],
      (m) => {
        m.disc(0, 0, 0, 0.451, 1.041, roof, true)
        m.disc(0, 0, 0.541, 0.413, 0.032, bulb, true)
        m.hoop([0, 0, 0.577], 0.411, 0.028, pipe, true)
        for (let i = -2; i <= 2; i++) m.box(0, 0.143 * i, 0.568, 0.67, 0.024, 0.032, zinc)
      },
    )
    s.lamp(0, 4.622, 0, 1.847, 1.848, 0xffc284, 5, false)
  },
]
