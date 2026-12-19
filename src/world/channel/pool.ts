import { around, aqua, black, bulb, crimson, ice, ivory, pipe, zinc, type Design } from './stage'
import { light, paint, steel, STYLE, wet } from '../surfaces'
import { Q, TAU } from '../math'
const { sin, cos, PI } = Math
const blue = paint(0x3c6894),
  enamel = wet(paint(0xc9dfeb)),
  chrome = steel(0xa7bcc4, 0.187)
const pour = light(0xa8dcee, 0.394, STYLE.jet)

export const pool: Design[] = [
  // A stack of boats hoisted from an empty basin. They rock on
  // different waves despite sharing a pair of identical davits.
  (s) => {
    s.block(3.226, 1.874)
    for (const k of [-1, 1]) {
      s.box(1.446 * k, 3.124, -0.76, 0.138, 6.244, 0.164, aqua, 0, true)
      s.box(1.446 * k, 6.176, 0, 0.139, 0.135, 1.732, aqua, 0, true)
      s.box(1.446 * k, 0.104, 0, 0.361, 0.211, 2.086, zinc, 0, true)
      s.disc(1.446 * k, 6.141, 0.056, 0.16, 0.12, black, true)
      s.rod([k * 1.446, 6.14, 0.061], [k * 1.047, 0.432, 0.041], 0.013, black)
    }
    for (let i = 0; i < 5; i++) {
      const y = 0.437 + i * 1.091
      s.move(
        (t) => [
          0,
          y + 0.136 * sin(1.013 * t + i * 1.224),
          0,
          Q + 0.134 * sin(0.66 * t + 0.628 * i),
          0.13 * sin(1.172 * t + i),
          0.083 * cos(1.424 * t + i),
        ],
        (m) => {
          m.part('skiff', 0, 0, 0, (i % 2) * PI, 0.732)
          for (const k of [-1, 1]) m.rod([-0.459, 0.39, 0.941 * k], [0.459, 0.39, 0.941 * k], 0.039, ivory)
        },
      )
    }
    s.part('lifering', 0.824, 0, 0.69, 0, 0.827)
    s.lamp(0, 6.14, 0.037, 2.382, 0.229, 0xbde9ff, 13)
  },
  // No diver ever comes down from this lifeguard stand.
  (s) => {
    s.block(2.276, 2.369)
    for (const k of [-1, 1]) {
      for (const z of [-1, 1]) {
        s.rod([1.068 * k, -0.01, 1.098 * z], [0.602 * k, 4.927, 0.622 * z], 0.051, chrome)
        s.disc(1.068 * k, 0.066, 1.098 * z, 0.147, 0.135, ivory)
      }
      s.rod([0.625 * k, 4.679, -0.622], [0.625 * k, 5.886, -0.622], 0.038, chrome)
      s.rod([0.625 * k, 5.82, -0.622], [0.625 * k, 5.82, 0.622], 0.038, chrome)
    }
    for (let j = 0; j < 15; j++) {
      const h = 0.207 + 0.314 * j,
        w = 1.076 - 0.094 * h
      s.rod([-w, h, w], [w, h, w], 0.049, j % 3 ? ivory : crimson)
    }
    s.box(0, 4.949, 0, 1.413, 0.126, 1.541, crimson, 0, true)
    s.part('chair', 0, 5.017, -0.061, 0, 1.267)
    s.part('lifering', 0, 2.782, 1.057, 0, 1.453, Q)
    s.move(
      (t, look) => [0, 6.344, 0, look + 0.466 * sin(t * 0.593)],
      (m) => {
        m.rod([0, 0.419, 0], [0, 0, 0], 0.051, crimson, 12, 1.783)
        around(12, (a) => m.rod([0, 0.392, 0], [1.779 * sin(a), 0, 1.779 * cos(a)], 0.038, ivory))
        m.disc(0, -0.112, 0.824, 0.158, 0.158, bulb, true)
        m.box(0, -0.112, 0.537, 0.381, 0.38, 0.449, black)
      },
    )
    s.lamp(0, 4.851, 0, 1.367, 0.981, 0xffdbc4, 9, false)
  },
  // The lane markers reach all the way to the ceiling, weaving a
  // funnel around a small tiled drain.
  (s) => {
    s.block(2.276, 2.241)
    s.disc(0, 0.132, 0, 1.169, 0.261, enamel)
    s.disc(0, 0.285, 0, 0.683, 0.045, black)
    for (let i = -5; i <= 5; i++) s.box(0, 0.319, 0.113 * i, 1.108 - 0.014 * i * i, 0.028, 0.054, pipe)
    s.hoop([0, 5.138, 0], 1.582, 0.077, aqua)
    around(4, (a) =>
      s.rod([1.579 * sin(a), 5.153, 1.579 * cos(a)], [1.579 * sin(a), s.room.h, 1.579 * cos(a)], 0.02, pipe),
    )
    for (let i = 0; i < 4; i++)
      s.move(
        (t) => [0, 0.382, 0, i * Q + t * 0.734, 0, 0],
        (m) => {
          for (let j = 0; j < 27; j++) {
            const f = j / 26,
              a = f * 6.874,
              r = 0.216 + 1.292 * f * f
            const x = r * sin(a),
              y = 4.725 * f,
              z = r * cos(a)
            m.disc(x, y, z, 0.102, 0.143, (j + 2 * i) % 6 < 3 ? ivory : i % 2 ? crimson : blue)
            if (j > 0) {
              const l = (j - 1) / 26,
                v = 0.216 + 1.292 * l * l
              m.rod([v * sin(l * 6.874), 4.725 * l, v * cos(l * 6.874)], [x, y, z], 0.018, ivory)
            }
          }
        },
      )
    s.lamp(0, 4.985, 0, 1.765, 1.716, 0x89d9ff, 6, false)
  },
  // The two faces of a rescue buoy turn around perpendicular axes.
  (s) => {
    s.block(2.609, 2.241)
    for (const k of [-1, 1]) {
      s.box(k * 1.107, 0.142, 0, 0.456, 0.289, 2.19, aqua, 0, true)
      s.rod([k * 1.107, 0.217, -0.671], [0, 2.561, -0.671], 0.067, chrome)
      s.rod([k * 1.107, 0.217, 0.671], [0, 2.561, 0.671], 0.067, chrome)
    }
    for (let j = 0; j < 3; j++)
      s.move(
        (t) => [0, 2.563, 0, j * Q + t * (j === 1 ? -0.35 : 0.579), 0.676 * j, 0.089 * sin(t)],
        (m) => {
          const r = 1.823 - 0.41 * j
          m.hoop([0, 0, 0], r, 0.072, chrome, true, 32)
          around(8 - j * 2, (a) => {
            m.part('lifering', r * sin(a), r * cos(a), 0, 0, 0.622, Q)
            m.rod([r * sin(a), r * cos(a), -0.1], [r * sin(a), r * cos(a), 0.083], 0.026, ivory)
          })
        },
      )
    s.disc(0, 2.561, 0, 0.309, 0.809, ice, true)
    s.lamp(0, 2.629, 0, 0.902, 0.889, 0x9ce0ff, 15, false)
  },
  // A screw lift from the small pool consists entirely of ladder rungs.
  (s) => {
    s.block(2.678, 2.662)
    s.disc(0, 0.113, 0, 1.497, 0.311, blue)
    s.hoop([0, 0.224, 0], 1.437, 0.069, ivory)
    s.rod([0, 0.192, 0], [0, 6.114, 0], 0.107, chrome)
    for (let rail = 0; rail < 2; rail++)
      s.move(
        (t) => [0, 0.424, 0, PI * rail + 0.441 * t],
        (m) => {
          for (let i = 0; i < 39; i++) {
            const a = 0.189 * i,
              b = a + 0.189,
              h = 0.134 * i
            const outer = 1.246
            m.rod(
              [outer * sin(a), h, outer * cos(a)],
              [outer * sin(b), h + 0.134, outer * cos(b)],
              0.042,
              chrome,
            )
            if (i % 2 === 0) {
              m.rod(
                [0.05 * sin(a), h, 0.05 * cos(a)],
                [outer * sin(a), h, outer * cos(a)],
                0.053,
                i % 6 ? enamel : crimson,
              )
              m.box(0.718 * sin(a), h, 0.718 * cos(a), 0.35, 0.05, 1.046, ivory, a)
            }
          }
        },
      )
    s.part('lifering', 0, 5.953, 0, 0, 2.961)
    s.lamp(0, 5.944, 0, 1.226, 1.214, 0xe0efff, 12, false)
    s.hoop([0, 5.907, 0], 0.82, 0.021, ice)
  },
  // Two synchronized lanes of recliners tilt upright like dominoes.
  (s) => {
    s.block(3.194, 2.976)
    for (const k of [-1, 1]) {
      s.box(0, 0.156, k * 0.725, 3.239, 0.348, 1.363, enamel, 0, true)
      s.box(0, 0.342, k * 0.725, 3.171, 0.029, 0.098, blue)
      for (let j = -2; j <= 2; j++)
        s.move(
          (t) => [
            (j + 0.023 * k) * 0.639,
            0.426 + 0.417 * (0.5 + 0.5 * sin(t * 1.331 - j * 0.808 + k)),
            k * 0.779,
            k === 1 ? 0 : PI,
            0.943 * (0.5 + 0.5 * sin(t * 1.331 - j * 0.808 + k)),
          ],
          (m) => m.part('lounger', 0, 0, 0, 0, 0.752),
        )
    }
    for (let j = -2; j <= 2; j++) {
      s.rod([0.633 * j, 1.891, 0], [0.633 * j, 3.313, 0], 0.016, chrome)
      s.rod([0.633 * j, 2.567, 0], [0.633 * j, 1.618, 0], 0.019, j % 2 ? blue : crimson, 4, 0.262)
    }
    for (const k of [-1, 1]) s.rod([1.563 * k, 0.298, 0], [1.563 * k, 3.322, 0], 0.033, pipe)
    s.rod([-1.564, 3.311, 0], [1.564, 3.311, 0], 0.021, ivory)
    s.lamp(0, 3.796, 0, 2.321, 0.319, 0xf1f7fa, 9)
  },
  // A public shower points up. Brass heads follow the viewer.
  (s) => {
    s.block(3.022, 2.487)
    s.disc(0, 0.058, 0, 1.598, 0.228, enamel)
    s.hoop([0, 0.218, 0], 1.517, 0.107, blue)
    s.rod([0, 0.138, 0], [0, 4.554, 0], 0.139, aqua)
    s.hoop([0, 4.306, 0], 1.204, 0.046, chrome)
    around(7, (a, i) => {
      const x = 1.177 * sin(a),
        z = 1.177 * cos(a)
      s.rod([x, 0.211, z], [x, 1.366, z], 0.041, chrome)
      s.rod([x, 1.224, z], [x, 1.364, z], 0.067, ivory, 12, 0.195)
      s.rod([0, 4.26, 0], [x, 4.26, z], 0.053, pipe)
      s.move(
        (t, look) => [x, 4.242, z, look + 0.254 * sin(t + i), 0.23 * cos(t * 1.328 + i)],
        (m) => {
          m.rod([0, 0, 0], [0, -0.266, 0], 0.061, pipe, 12, 0.226)
          m.disc(0, -0.277, 0, 0.209, 0.032, black)
          m.disc(0, -0.302, 0, 0.134, 0.038, ice)
        },
      )
      around(4, (u) =>
        s.rod(
          [x + 0.107 * sin(u), 1.369, z + 0.107 * cos(u)],
          [x + 0.054 * sin(u), 3.941, z + 0.054 * cos(u)],
          0.012,
          pour,
          5,
          0.019,
        ),
      )
    })
    s.lamp(0, 3.969, 0, 1.728, 1.711, 0xb5e5ff, 5, false)
  },
  // A bath toy the size of a car watches over a little floating brood.
  (s) => {
    s.block(3.042, 3.043)
    s.move(
      (t, look) => [
        0,
        -0.11 + 0.072 * sin(t * 1.199),
        0,
        look + 0.266 * sin(t * 0.676),
        0.057 * cos(t * 0.761),
        0.069 * sin(t * 0.85),
      ],
      (m) => m.part('duck', 0, 0, 0, 0, 3.058, 0, 0, 0xffd234),
    )
    s.move(
      (t) => [0, -0.014, 0, (t * 0.31) % TAU],
      (m) =>
        around(7, (a, i) => {
          m.part(
            'duck',
            1.586 * sin(a),
            0.043 * cos(i),
            1.586 * cos(a),
            a + Q,
            0.509,
            0,
            0,
            i % 2 ? 0xefe4bc : 0xf5bf26,
          )
        }),
    )
    s.lamp(0, 4.109, 0, 1.846, 0.356, 0xffefc5, 14)
  },
]
