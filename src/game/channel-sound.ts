import type { Session } from './session'
import { locate } from './acoustics'
import { focusPoint } from './framing'
import { clamp } from '../world/math'

// A separate small acoustic signature for each mechanism. Pick one audible
// source from the already streamed rooms. Never expand the map for a sound.
const rhythm = [
  1.001, 0.833, 3.24, 2.2, 1.732, 2.64, 1.568, 0.829, 1.618, 0.759, 1.142, 1.899, 1.381, 2.68, 1.939, 0.769,
  1.201, 0.87, 1.592, 0.817, 2.207, 0.975, 2.186, 1.578, 0.663, 2.414, 1.944, 0.803, 3.562, 1.692, 1.228,
  2.243, 1.331, 0.969, 2.321, 1.896, 2.12, 1.232, 0.814, 2.239, 1.631, 2.429, 1.492, 1.172, 1.816, 1.938,
  1.148, 2.431, 1.061, 0.567, 1.321, 0.749, 2.141, 1.091, 0.979, 0.71, 1.895, 1.512, 2.89, 2.471, 1.029,
  1.381, 1.371, 2.969,
]
export class ChannelSound {
  next = 0
  note = 0
  tick(g: Session) {
    if (!g.prefs.audio || g.time < this.next) return
    this.next = g.time + 0.421
    let gain = 0.009,
      slot = -1,
      pan = 0
    const p = g.player
    for (const { plate } of g.exploration.decorations.values()) {
      const s = g.stream.atlas.sections.get(plate.place.key)
      if (!s?.room.installation) continue
      const at = focusPoint(s)
      const r = Math.hypot(p.x - at.x, p.z - at.z)
      if (r > 18) continue
      const f = Math.min(0.883, 2.23 / Math.max(0.01, r))
      const a = locate(p, g.world, at.x + (p.x - at.x) * f, at.y, at.z + (p.z - at.z) * f, 16)
      if (a.amount > gain) {
        gain = a.amount
        pan = a.pan
        slot = s.room.installation.slot
      }
    }
    if (slot < 0) return
    const n = this.note++ % 8
    const { sound } = g
    this.next = g.time + rhythm[slot]
    const v = clamp(gain) * 0.05
    const f = [219, 164, 195, 293, 246, 174, 329, 123][slot % 8]
    const note = f * [1, 1.498, 1.188, 1.121, 1.498, 1, 0.748, 0.891][n]
    const noise = (hz: number, end: number, duration: number, k = 1, delay = 0) =>
      sound.one('noise', hz, end, k * v, duration, pan, delay)
    const ring = (hz: number, end: number, duration: number, k = 1, delay = 0) =>
      sound.one('sine', hz, end, k * v, duration, pan, delay, 1, 0.018)
    if (slot === 0) {
      noise(n % 2 ? 2320 : 1670, 343, 0.082, 1.529)
      ring(n % 2 ? 1054 : 865, 816, 0.089, 0.37)
    } else if (slot === 16 || slot === 50 || slot === 35) {
      ring(note, note * 0.998, 1.51, 0.93)
      ring(note * 2, note * 2.005, 1.33, 0.37, 0.056)
      if (slot === 35) noise(453, 83, 0.226, 0.71)
    } else if (slot === 57 || slot === 38 || slot === 5) {
      sound.one('triangle', 516, 818, v * 0.411, 0.381, pan, 0, 1, 0.051)
      noise(2600, 970, 0.333, 1.089)
      ring(148, 73, 0.172, 0.682, 0.326)
    } else
      switch (Math.floor(slot / 8)) {
        case 0:
          noise(1218 + f, 192, 0.39)
          ring(f * 3, f * 2.976, 0.5, 0.44, 0.121)
          break
        case 1:
          ring(f * 0.463, 64, 0.824, 1.14)
          noise(901, 437, 0.667, 1.72)
          noise(424, 211, 0.194, 1, 0.391)
          break
        case 2:
          noise(f * 2, 176, 0.382, 1.92)
          ring(f * 0.69, f * 0.32, 0.732, 1.44)
          noise(1764, 406, 0.554, 1.41, 0.193)
          break
        case 3:
          noise(f * 7, 643, 0.158, 1.51)
          noise(1981, 416, 0.184, 1.033, 0.104)
          ring(f * 2, f * 2, 0.081, 0.39, 0.249)
          break
        case 4:
          ring(note * 2, note * 2.005, 1.36, 0.559)
          ring(note * 3.003, note * 2.993, 1.079, 0.207, 0.101)
          break
        case 5:
          ring(281, 697, 0.224, 0.49)
          noise(1196, 471, 0.775, 1.134)
          ring(f, 2.14 * f, 0.134, 0.479, 0.204)
          break
        case 6:
          sound.one('triangle', note, note * 1.012, v * 0.736, 0.34, pan)
          ring(note * 1.5, note * 1.5, 0.41, 0.336, 0.196)
          break
        case 7:
          noise(463, 972, 0.894, 1.098)
          ring(f, f * 0.946, 1.477, 0.94)
          ring(f * 0.508, f * 0.49, 1.81, 0.736, 0.081)
          break
      }
  }
}
