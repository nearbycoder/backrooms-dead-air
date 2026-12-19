import {
  around,
  aqua,
  black,
  bulb,
  crimson,
  ice,
  ivory,
  pipe,
  ruby,
  zinc,
  type Design,
  type Kit,
} from './stage'
import { brass, paint, steel, tarnish } from '../surfaces'
const { sin, cos, abs } = Math
const enamel = paint(0xf0b035),
  copper = steel(0xac5d31, 0.45)
function wheel(m: Kit, r: number) {
  m.hoop([0, 0, 0.093], r, 0.035, crimson, true)
  m.disc(0, 0, 0.08, 0.106, 0.184, crimson, true)
  m.disc(0, 0, 0.184, 0.06, 0.024, brass, true)
  around(5, (a) => m.rod([0, 0, 0.106], [r * sin(a), r * cos(a), 0.106], 0.026, crimson))
  m.disc(0, r, 0.171, 0.046, 0.187, ivory, true)
}

export const pipes: Design[] = [
  // Compressed air lifts the stops of an organ built from waste pipes.
  (s) => {
    s.block(3.17, 1.527)
    s.box(0, 0.358, 0, 3.228, 0.716, 1.668, aqua, 0, true)
    s.box(0, 0.753, 0.21, 3.18, 0.09, 1.231, black)
    for (let i = -5; i <= 5; i++) {
      const x = i * 0.283,
        h = 6.315 - 0.67 * abs(i) + 0.26 * (i % 2)
      s.rod([x, 0.718, -0.36], [x, h, -0.36], 0.122, i % 2 ? pipe : copper, 16)
      s.rod([x, h - 0.624, -0.36], [x, h - 0.624, -0.089], 0.103, zinc, 18)
      s.disc(x, h - 0.624, -0.088, 0.078, 0.044, black, true)
      for (const y of [1.19, 1.43, h - 0.092]) s.disc(x, y, -0.36, 0.138, 0.073, brass)
      s.move(
        (t) => [x, 0.812 + 0.33 * Math.max(0, sin(t * 2.62 + i * 1.21)) ** 4, 0.314],
        (m) => {
          m.rod([0, -0.371, 0], [0, 0.522, 0], 0.063, pipe)
          m.disc(0, 0.554, 0, 0.129, 0.11, i % 2 ? enamel : crimson)
          m.box(0, 0, 0.286, 0.216, 0.083, 0.736, ivory)
        },
      )
    }
    for (const sign of [-1, 1]) s.wire([0, 5.946, -0.421], [1.414 * sign, 2.906, -0.419], 0.647, 0.025)
    s.lamp(0, 2.187, 0.121, 2.889, 0.221, 0xffc574, 13, false)
    s.box(0, 2.082, -0.126, 3.114, 0.113, 0.147, tarnish)
    s.box(0, 2.046, -0.047, 2.902, 0.019, 0.018, bulb)
  },
  // A nest of valves turning at radically different pressures.
  (s) => {
    s.block(3.14, 1.481)
    for (const j of [-1, 0, 1]) {
      const x = j * 1.07,
        h = 5.82 - 0.692 * abs(j)
      s.rod([x, 0, -0.162], [x, h, -0.162], 0.356, aqua, 18)
      s.disc(x, 0.129, -0.162, 0.462, 0.251, zinc)
      s.disc(x, h, -0.162, 0.456, 0.117, copper)
      for (let i = 0; i < 4; i++) {
        const y = 0.758 + i * 1.201 + 0.594 * (1 - abs(j))
        s.disc(x, y - 0.38, -0.162, 0.414, 0.083, brass)
        s.rod([x, y, -0.162], [x, y, 0.463], 0.158, copper)
        s.move(
          (t) => [
            x,
            y,
            0.451,
            0,
            0,
            (i % 2 ? -1 : 1) * t * (0.221 + 0.186 * (i + j + 2)) + 0.188 * sin(5 * t + j),
          ],
          (m) => wheel(m, 0.438),
        )
      }
    }
    s.rod([-1.069, 4.891, -0.155], [1.069, 4.891, -0.155], 0.15, pipe)
    s.lamp(0, 5.873, 0.34, 2.77, 0.331, 0xa4dbff, 16)
  },
  // Alternating windings slide past each other on a ceiling insulator.
  (s) => {
    s.block(2.367, 2.367)
    s.disc(0, 0.197, 0, 1.279, 0.391, tarnish)
    s.disc(0, 0.456, 0, 1.039, 0.128, black)
    s.rod([0, 0.518, 0], [0, s.h + 0.26, 0], 0.316, ivory, 24)
    for (let i = 0; i < 15; i++) s.disc(0, 0.798 + i * 0.36, 0, 0.453, 0.115, i % 3 ? black : ice)
    for (const k of [-1, 1])
      s.move(
        (t) => [0, 2.991 + k * 0.404 * sin(t * 1.023), 0, k * t * 0.453],
        (m) => {
          for (let i = 0; i < 63; i++) {
            const p = i * 0.37,
              q = p + 0.37,
              r = 1.072 + 0.211 * k
            m.rod(
              [r * sin(p), 0.063 * i - 1.957, r * cos(p)],
              [r * sin(q), 0.063 * (i + 1) - 1.957, r * cos(q)],
              0.049,
              k === 1 ? copper : ice,
              8,
            )
          }
        },
      )
    for (const h of [0.65, 5.73]) {
      s.hoop([0, h, 0], 1.248, 0.087, pipe)
      around(6, (a) => s.rod([0, h, 0], [1.246 * cos(a), h, 1.246 * sin(a)], 0.046, zinc))
    }
    s.lamp(0, 4.45, 0, 1.302, 1.323, 0x76c1ff, 8, false)
  },
  // Three counterweights. A set of smaller rods returns two beats late.
  (s) => {
    s.block(3.152, 1.871)
    for (const h of [0.242, 5.998]) s.box(0, h, 0, 3.23, 0.481, 1.907, crimson, 0, true)
    for (const x of [-1.457, 1.457])
      for (const z of [-0.782, 0.782]) s.rod([x, 0.41, z], [x, 5.805, z], 0.103, zinc)
    for (let i = 0; i < 6; i++) {
      const x = (i % 3) - 1,
        z = i < 3 ? 0.449 : -0.449,
        phase = i * 0.932
      s.disc(x, 5.564, z, 0.377, 0.405, black)
      s.disc(x, 0.758, z, 0.355, 0.538, black)
      s.move(
        (t) => [x, 3.161 + 1.419 * cos(t * 1.91 + phase), z],
        (m) => {
          m.rod([0, -1.377, 0], [0, 1.377, 0], 0.201, pipe, 18)
          m.disc(0, 0, 0, 0.413, 0.83, enamel)
          for (let j = -1; j <= 1; j++) m.disc(0, j * 0.257, 0, 0.427, 0.066, black)
          m.disc(0, -0.506, 0, 0.351, 0.201, bulb)
        },
      )
      s.rod([x, 0.888, z], [x, 5.428, z], 0.114, zinc)
    }
    s.lamp(0, 5.487, 0.842, 2.518, 0.266, 0xffb645, 17)
  },
  // A boiler has grown a mechanical lung with pleated rubber bellows.
  (s) => {
    s.block(3.211, 1.682)
    for (const k of [-1, 1]) {
      s.part('boiler', 1.044 * k, 0, 0, 0, 1.122)
      s.part('boiler', 1.044 * k, 2.226, 0, 0.3 * k, 1.122)
      s.rod([1.044 * k, 1.417, 0], [1.044 * k, 4.994, 0], 0.102, copper)
      s.rod([1.044 * k, 4.994, 0], [0, 4.994, 0], 0.103, copper)
      s.rod([1.044 * k, 0.712, 0], [0, 0.712, 0], 0.148, zinc)
      s.wire([1.044 * k, 4.572, 0.293], [0.31 * k, 1.093, 0.16], 0.851, 0.061, black)
    }
    s.rod([0, 0.261, 0], [0, 5.253, 0], 0.173, pipe)
    s.disc(0, 0.64, 0, 0.441, 0.631, brass)
    for (let i = 0; i < 12; i++)
      s.move(
        (t) => [0, 1.018 + i * (0.18 + 0.102 * sin(t * 1.424)), 0],
        (m) => {
          m.rod([0, -0.117, 0], [0, 0, 0], 0.181, i % 3 ? black : crimson, 18, 0.419)
          m.rod([0, 0, 0], [0, 0.156, 0], 0.419, black, 18, 0.17)
          m.hoop([0, 0, 0], 0.427, 0.012, i % 3 === 0 ? ruby : pipe)
        },
      )
    s.lamp(0, 4.823, 0.191, 1.664, 0.428, 0xff6841, 13)
  },
  // Washer drums crawl around the central drum in a vertical orbit.
  (s) => {
    s.block(3.129, 1.689)
    for (const k of [-1, 1]) {
      s.rod([k * 1.253, 0.155, -0.511], [0, 2.282, -0.511], 0.117, aqua)
      s.part('barrel', 1.081 * k, 0, -0.047, 0.47 * k, 1.182)
    }
    s.disc(0, 2.272, -0.45, 0.989, 0.168, crimson, true)
    s.disc(0, 2.272, -0.23, 0.901, 0.369, ivory, true)
    s.disc(0, 2.272, -0.021, 0.713, 0.07, black, true)
    s.hoop([0, 2.272, 0.097], 0.653, 0.056, pipe, true)
    s.move(
      (t) => [0, 2.272, 0.081, 0, 0, 0.312 * t],
      (m) => {
        around(10, (a) => {
          m.part('washer', 0.998 * sin(a), 0.998 * cos(a), 0, 0, 0.952, 0, -a)
          m.rod([0, 0, 0], [0.649 * sin(a), 0.649 * cos(a), 0], 0.026, pipe)
        })
        m.disc(0, 0, 0, 0.122, 0.224, ice, true)
      },
    )
    s.lamp(0, 4.596, 0.247, 1.914, 0.299, 0xc1eaff, 20)
  },
  // The floodgates open just wide enough to see an empty chair.
  (s) => {
    s.block(3.179, 2.113)
    s.box(0, 2.494, -0.939, 3.159, 4.982, 0.187, aqua, 0, true)
    s.box(0, 0.198, 0, 3.168, 0.388, 2.03, zinc, 0, true)
    s.part('chair', 0, 0.395, -0.134, 0, 1.758)
    for (const k of [-1, 1]) {
      s.box(k * 1.465, 2.51, 0.028, 0.234, 5.02, 1.933, zinc, 0, true)
      s.box(k * 1.475, 2.527, 1.024, 0.046, 4.892, 0.06, pipe)
      s.move(
        (t) => [k * (0.689 + 0.354 * (0.5 + 0.5 * sin(t * 0.737)) ** 3), 2.524, 0.825],
        (m) => {
          m.box(0, 0, 0, 1.353, 4.354, 0.167, aqua)
          for (let i = -3; i <= 3; i++) m.box(0, i * 0.652, 0.107, 1.391, 0.085, 0.082, pipe)
          m.box(-k * 0.661, 0, 0.102, 0.063, 4.358, 0.08, enamel)
          wheel(m, 0.439)
        },
      )
    }
    s.box(0, 4.848, 0.41, 3.186, 0.302, 1.324, crimson, 0, true)
    s.lamp(0, 4.561, 0.16, 1.691, 0.579, 0xffe7ab, 27)
    s.lamp(0, 4.609, 1.131, 2.475, 0.163, 0xff3931, 10, false)
  },
  // Burner iris. Offset overlapping leaves leave a wandering aperture.
  (s) => {
    s.block(3.304, 1.846)
    s.box(0, 0.399, 0, 3.124, 0.79, 1.724, black, 0, true)
    s.disc(0, 2.117, 0, 1.679, 1.152, zinc, true)
    s.disc(0, 2.117, 0.586, 1.452, 0.069, black, true)
    s.disc(0, 2.117, 0.632, 1.244, 0.034, ruby, true)
    s.hoop([0, 2.117, 0.673], 0.745, 0.121, bulb, true)
    around(12, (a, i) => {
      const x = 1.334 * sin(a),
        y = 2.117 + 1.334 * cos(a)
      s.disc(1.552 * sin(a), 2.117 + 1.552 * cos(a), 0.601, 0.061, 0.061, brass, true)
      s.move(
        (t) => [x, y, 0.732 + i * 0.018, 0, 0, -a + 0.527 + 0.398 * cos(t * 0.87)],
        (m) => {
          m.box(0.173, -0.641, 0, 0.744, 1.387, 0.016, i % 2 ? zinc : tarnish)
          m.box(0.498, -0.612, 0.009, 0.04, 1.087, 0.007, black)
        },
      )
    })
    for (const sign of [-1, 1]) s.rod([sign * 0.849, 2.621, 0], [sign * 0.849, 4.577, 0], 0.229, copper, 16)
    s.lamp(0, 2.978, 1.077, 1.842, 0.51, 0xff4711, 20, false)
  },
]
