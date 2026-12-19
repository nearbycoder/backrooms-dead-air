import { around, black, bulb, ivory, ruby, type Design, type Kit } from './stage'
import { brass, cloth, leather, marble, paint, timber } from '../surfaces'
const { sin, cos, PI } = Math
const wood = timber(0x543621),
  red = cloth(0x722529),
  bag = leather(0x995228),
  trim = paint(0xa68445)
function suitcase(m: Kit, x: number, y: number, z: number, turn: number, index: number) {
  const body = [bag, leather(0x392c23), leather(0x1e4a3f), leather(0x6d2314)][index % 4]
  const at = (dx: number, dy: number, dz: number) =>
    m.at(x + dx * cos(turn) + dz * sin(turn), y + dy, z + dz * cos(turn) - dx * sin(turn))
  m.box(x, y + 0.124, z, 0.788, 0.248, 0.484, body, turn)
  for (const sign of [-1, 1])
    m.room.box(...at(0.235 * sign, 0.125, 0), 0.053, 0.254, 0.489, trim, turn + m.yaw, false, false)
  for (const sign of [-1, 1])
    m.room.box(...at(0.087 * sign, 0.125, 0.263), 0.024, 0.04, 0.057, brass, turn + m.yaw, false, false)
  m.room.box(...at(0, 0.125, 0.288), 0.193, 0.042, 0.032, black, turn + m.yaw, false, false)
}

export const hotel: Design[] = [
  // A lift shaft with a bed on every landing.
  (s) => {
    s.block(2.894, 2.643)
    s.box(0, 0.083, 0, 2.912, 0.171, 2.632, wood, 0, true)
    for (const x of [-1.345, 1.345])
      for (const z of [-1.142, 1.142]) {
        s.rod([x, 0.166, z], [x, 6.433, z], 0.067, brass)
        for (let j = 0; j < 5; j++) s.disc(x, 0.294 + j * 1.298, z, 0.119, 0.082, trim)
      }
    for (let i = 0; i < 5; i++) {
      const y = 0.269 + i * 1.298
      s.move(
        (t) => [0, y + 0.132 * sin(1.343 * t - i * 0.832), 0, 0.083 * sin(t * 0.542 + 2 * i)],
        (m) => {
          m.box(0, 0, 0, 2.301, 0.128, 2.206, wood)
          m.part('bed', 0, 0.064, 0, 0, 0.945)
          m.box(0, 0.013, 1.107, 1.828, 0.032, 0.012, bulb)
        },
      )
    }
    s.box(0, 6.418, 0, 2.881, 0.12, 2.619, wood, 0, true)
    s.lamp(0, 6.29, 0.06, 1.816, 0.742, 0xffd08d, 14, false)
    s.lamp(0, 2.324, 0.619, 1.527, 0.41, 0xffc888, 7, false)
  },
  // The chandelier has a key to every room. Some are still turning.
  (s) => {
    s.block(2.364, 2.364)
    s.disc(0, 0.104, 0, 1.147, 0.206, marble)
    s.disc(0, 0.253, 0, 1.073, 0.108, wood)
    s.part('rack', 0, 0.31, 0, 0, 0.956)
    s.rod([0, 3.228, 0], [0, s.room.h, 0], 0.049, brass)
    for (let j = 0; j < 3; j++) {
      const r = 1.366 - 0.327 * j,
        y = 3.363 + j * 1.018
      s.move(
        (t) => [0, y, 0, t * (j % 2 ? -0.344 : 0.239)],
        (m) => {
          m.hoop([0, 0, 0], r, 0.058, brass)
          m.hoop([0, 0.074, 0], r, 0.016, bulb)
          around(15 - 3 * j, (a, i) => {
            const x = r * sin(a),
              z = r * cos(a),
              len = 0.467 + 0.211 * sin(i * 2.45)
            if (i % 3 === 0) m.rod([0, 0.798, 0], [x, 0, z], 0.026, brass)
            m.rod([x, 0, z], [x, -len, z], 0.009, brass, 5)
            m.hoop([x, -len - 0.081, z], 0.085, 0.021, brass, true, 10)
            m.box(x, -len - 0.345, z, 0.04, 0.419, 0.046, trim, a)
            for (let n = 0; n < 2; n++)
              m.box(x + 0.042, -len - 0.442 - 0.067 * n, z, 0.114, 0.034, 0.054, brass)
            m.box(x, -0.168, z, 0.138, 0.19, 0.034, i % 3 ? red : ivory, a)
          })
        },
      )
    }
    s.lamp(0, 3.313, 0, 1.737, 1.739, 0xffc071, 7, false)
  },
  // A private cage lift travels between two floors that are not there.
  (s) => {
    s.block(2.858, 2.225)
    for (const x of [-1.308, 1.308]) {
      s.box(x, 3.378, -0.534, 0.179, 6.756, 0.266, wood, 0, true)
      s.box(x, 3.378, -0.391, 0.067, 6.756, 0.061, brass)
    }
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.402
      s.rod([x, 0, -0.526], [x, 6.888, -0.526], 0.018, black)
      s.disc(x, 6.619, -0.485, 0.269, 0.18, brass, true)
    }
    s.move(
      (t) => [0, 1.837 + 1.688 * sin(t * 0.588), 0],
      (m) => {
        for (const y of [0, 2.82]) m.box(0, y, 0, 2.248, 0.196, 2.168, wood)
        m.box(0, 1.41, -0.974, 2.244, 2.64, 0.151, red)
        m.part('stool', 0, 0.1, -0.32, 0, 1.012)
        m.part('phone', 0, 0.786, -0.313, 0, 1.22)
        for (const sign of [-1, 1])
          for (let i = 0; i < 10; i++) {
            const z = -0.973 + 0.216 * i
            m.rod([sign * 1.072, 0.068, z], [sign * 1.072, 2.74, z], i === 9 ? 0.071 : 0.019, brass)
          }
        for (let i = 0; i < 10; i++) {
          const x = -1.019 + i * 0.225
          for (const k of [-1, 1]) m.rod([x, 0.07, 1.041], [x + 0.204 * k, 2.742, 1.041], 0.015, trim)
        }
        m.disc(0, 2.72, 0, 0.424, 0.107, bulb)
        m.box(0, 1.409, 1.099, 2.156, 0.119, 0.064, brass)
      },
    )
    s.lamp(0, 4.029, 0, 1.533, 0.935, 0xffdc9f, 8, false)
  },
  // The cut ropes are perfectly straight until the piano swings past.
  (s) => {
    s.block(3.156, 1.992)
    s.part('stool', 0, 0, 0.896, -0.186, 1.323)
    s.box(0, 5.871, 0, 3.291, 0.266, 0.342, wood, 0, true)
    for (const x of [-1.512, 1.512]) {
      s.box(x, 2.895, 0, 0.209, 5.79, 0.233, wood, 0, true)
      s.box(x, 0.176, 0, 0.36, 0.352, 1.756, marble, 0, true)
      s.disc(x, 5.877, 0.102, 0.144, 0.221, brass, true)
    }
    s.move(
      (t) => [0, 5.798, 0, 0.11 * sin(t * 0.723), 0.126 * cos(1.337 * t), 0.114 * sin(t * 1.654)],
      (m) => {
        m.part('piano', 0, -4.707, 0, 0, 1.229)
        for (const x of [-0.844, 0.844])
          for (const z of [-0.278, 0.278]) m.rod([0.612 * x, 0, 0], [x, -4.704, z], 0.017, black)
        m.box(0, -4.73, 0, 2.019, 0.086, 0.932, wood)
        m.box(0, -4.723, 0.471, 1.96, 0.034, 0.017, trim)
      },
    )
    for (let i = 0; i < 7; i++)
      s.wire([1.528, 5.842, 0.109], [1.324 - i * 0.474, 0.291 + 0.078 * i, 0], 0.3, 0.009)
    s.lamp(0, 5.664, 0.067, 2.691, 0.284, 0xffc179, 11)
  },
  // Three empty perambulators wait at a revolving hotel door.
  (s) => {
    s.block(3.067, 3.067)
    s.disc(0, 0.073, 0, 1.746, 0.146, wood)
    s.disc(0, 3.178, 0, 1.771, 0.296, wood)
    s.hoop([0, 3.143, 0], 1.78, 0.056, brass)
    s.hoop([0, 3.034, 0], 1.713, 0.032, bulb)
    s.rod([0, 0, 0], [0, 3.329, 0], 0.132, brass)
    s.move(
      (t) => [0, 0.148, 0, 0.318 * t + 0.088 * sin(2 * t)],
      (m) =>
        around(3, (a) => {
          m.part('pram', 0.987 * sin(a), 0, 0.987 * cos(a), a, 0.917)
          const p = a + PI / 3,
            x = sin(p),
            z = cos(p)
          m.box(0.781 * x, 1.436, 0.781 * z, 0.117, 2.782, 1.537, red, p)
          m.rod([1.557 * x, 0.071, 1.557 * z], [1.557 * x, 2.835, 1.557 * z], 0.053, brass)
          for (const y of [0.131, 1.168, 2.725]) m.box(0.792 * x, y, 0.792 * z, 0.149, 0.039, 1.559, brass, p)
        }),
    )
    s.lamp(0, 2.974, 0, 2.333, 2.333, 0xffca96, 3.8, false)
  },
  // A luggage arch. The top case wheels in place, handle facing the guest.
  (s) => {
    s.block(3.161, 1.516)
    for (const k of [-1, 1]) {
      s.box(1.16 * k, 0.126, 0, 0.952, 0.252, 1.496, marble, 0, true)
      for (let i = 0; i < 12; i++) {
        const x = k * (1.183 - 0.111 * Math.max(0, i - 7))
        suitcase(s, x, 0.254 + i * 0.251, 0.12 * sin(i), 0.219 * sin(i * 1.927 + k), i + (k + 1))
      }
    }
    for (let j = 0; j < 3; j++)
      s.move(
        (t, look) => [
          0,
          3.335 + 0.032 * sin(t * 1.962 + j) + 0.277 * j,
          0,
          look + 0.316 * sin(t * 1.141 + 1.986 * j),
        ],
        (m) => suitcase(m, 0, 0, 0, 0, j),
      )
    s.part('dolly', 0, 0, 0.092, 0.604, 1.133)
    s.lamp(0, 3.184, 0.156, 1.416, 0.302, 0xffbe6b, 14, false)
    s.rod([-0.681, 3.213, 0.184], [0.681, 3.213, 0.184], 0.019, bulb)
  },
  // The bellhop trolley keeps trying to cross its own red velvet rope.
  (s) => {
    s.block(3.402, 1.628)
    for (const k of [-1, 1]) {
      s.disc(k * 1.493, 0.061, 0.807, 0.21, 0.122, brass)
      s.rod([k * 1.493, 0.082, 0.807], [k * 1.493, 1.041, 0.807], 0.032, brass)
      s.disc(k * 1.493, 1.037, 0.807, 0.071, 0.087, brass)
    }
    s.wire([-1.497, 1.024, 0.812], [1.497, 1.024, 0.812], 0.344, 0.049, red)
    s.move(
      (t) => [0.619 * sin(t * 0.938), 0, 0.237 * sin(t * 1.876) - 0.216, 0.382 * cos(0.938 * t)],
      (m) => {
        m.box(0, 0.241, 0, 1.731, 0.124, 0.884, red)
        for (const k of [-1, 1]) {
          for (const z of [-0.33, 0.33]) m.disc(k * 0.714, 0.107, z, 0.108, 0.087, black, true)
          m.rod([k * 0.787, 0.282, 0], [k * 0.787, 2.149, 0], 0.046, brass)
          m.rod([k * 0.787, 2.149, 0], [k * 0.322, 2.53, 0], 0.049, brass)
        }
        m.rod([-0.327, 2.53, 0], [0.327, 2.53, 0], 0.048, brass)
        for (let i = 0; i < 6; i++)
          suitcase(m, 0.286 * cos(i), 0.308 + i * 0.251, 0.031 * sin(i), i * 0.062, i)
      },
    )
    s.lamp(0, 2.955, -0.328, 1.937, 0.282, 0xffc880, 8)
  },
  // A table for two. The descending shade snuffs out the candles.
  (s) => {
    s.block(3.228, 1.769)
    s.part('table', 0, 0, 0, 0, 1.411)
    for (const k of [-1, 1]) {
      s.part('chair', 1.215 * k, 0, 0, (-k * PI) / 2, 1.202)
      s.disc(k * 0.573, 1.071, 0, 0.234, 0.043, ivory)
      s.part('mug', k * 0.623, 1.097, 0.115, 0.316 * k, 1.221)
      s.rod([k * 0.241, 1.075, 0], [k * 0.241, 1.512, 0], 0.044, brass)
      s.disc(k * 0.241, 1.531, 0, 0.036, 0.123, ruby)
    }
    s.rod([0, 1.616, 0], [0, s.h + 0.371, 0], 0.029, black)
    s.move(
      (t) => [0, 1.997 + 0.464 * cos(0.92 * t), 0, 0.263 * t],
      (m) => {
        m.rod([0, 0.643, 0], [0, 0, 0], 0.441, red, 20, 1.012)
        for (const h of [0, 0.63]) m.hoop([0, h, 0], h ? 0.452 : 1.014, 0.029, trim)
        around(20, (a, i) => {
          const x = 1.007 * sin(a),
            z = 1.007 * cos(a)
          m.rod([x, 0, z], [x, -(i % 2 === 0 ? 0.11 : 0.17), z], 0.012, brass)
        })
        m.disc(0, 0.19, 0, 0.173, 0.244, bulb)
      },
    )
    s.lamp(0, 1.827, 0, 1.265, 0.651, 0xffa34d, 9, false)
  },
]
