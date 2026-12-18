// An original, sample-accurate score. No recordings or external sample packs.
// Run it with node. The edit list is shared by camera, footsteps and mix.
import { edit, fps, frameCount } from './edit.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
const rate = 48000,
  length = (frameCount * rate) / fps
const { sin, cos, exp, PI, sqrt, tanh } = Math,
  tau = PI * 2
let seed = 972341
const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const noise = () => rand() * 2 - 1
const starts = Object.fromEntries(edit.map((s) => [s.name, s.start / fps]))
const mix = new Float32Array(length * 2),
  send = new Float32Array(length)
function event(at, duration, level, pan, fn, reverb = 0.18) {
  const from = Math.round(at * rate),
    len = Math.round(duration * rate)
  const left = level * cos(((pan + 1) * PI) / 4),
    right = level * sin(((pan + 1) * PI) / 4)
  for (let i = 0; i < len && from + i < length; i++) {
    const t = i / rate,
      u = i / len
    const v = fn(t, u, i) * Math.min(1, i / 47, (len - i) / 132)
    if (from + i < 0) continue
    mix[(from + i) * 2] += v * left
    mix[2 * (from + i) + 1] += v * right
    send[from + i] += reverb * v * level
  }
}
function tone(at, d, hz, v, decay = 4, pan = 0, start = hz, attack = 0.015, wet = 0.2, flutter = 0.003) {
  let phase = rand() * tau
  event(
    at,
    d,
    v,
    pan,
    (t, u) => {
      const f = hz + (start - hz) * exp(-9 * u) + hz * flutter * (sin(t * 15 + at) + 0.42 * sin(t * 47))
      phase += (tau * f) / rate
      return sin(phase) * Math.min(1, t / attack, (1 - u) * 15) * exp(-decay * u)
    },
    wet,
  )
}
// Two-pole high- and low-pass difference, with gain compensation for bandwidth.
function wind(at, d, low, high, v, pan = 0, decay = 0, attack = 0.09, wet = 0.12) {
  const lo = 1 - exp((-tau * low) / rate),
    hi = 1 - exp((-tau * high) / rate)
  let a = 0,
    b = 0
  event(
    at,
    d,
    v * sqrt(2 / hi),
    pan,
    (t, u) => {
      const x = noise()
      a += (x - a) * lo
      b += (x - b) * hi
      return (b - a) * Math.min(1, t / attack, 15 * (1 - u)) * exp(-decay * u) * (0.89 + 0.11 * sin(t * 5.9))
    },
    wet,
  )
}
function bell(at, hz, p, v = 1, d = 2.44) {
  for (const [k, amp] of [
    [1, 0.032],
    [2.009, 0.015],
    [3.99, 0.003],
    [5.861, 0.0025],
    [1.495, 0.007],
  ]) {
    tone(at, d, hz * k, v * amp, 5, p, hz * k * 1.007, 0.008, 0.64)
  }
}
function step(at, p, m = 1) {
  wind(at, 0.205, 68, 434, 0.142 * m, p, 4, 0.015)
  wind(at + 0.042, 0.18, 712, 4011, 0.059 * m, p, 5, 0.011)
  tone(at, 0.208, 66 + rand() * 8, 0.188 * m, 6, p * 0.6, 139, 0.007)
  wind(at + 0.092, 0.206, 156, 458, 0.036 * m, p, 4, 0.013)
}
function click(at, p, v) {
  wind(at, 0.061, 900, 5800, 0.179 * v, p, 4, 0.002)
  tone(at, 0.087, 364, 0.084 * v, 7, p, 690, 0.002)
  wind(at + 0.046, 0.091, 308, 994, 0.111 * v, p, 4.5, 0.004)
}
function hit(at, v = 1, base = 40, d = 2.1) {
  tone(at, d, base, 0.25 * v, 4, 0, base * 2.18, 0.011, 0.2)
  tone(at, d * 0.73, base * 1.522, 0.148 * v, 5, 0.1, base * 1.91, 0.003, 0.31)
  tone(at, d * 1.06, base * 2.014, 0.063 * v, 4, -0.06, base * 3, 0.008)
  wind(at, d, 18, 192, 0.152 * v, 0, 5, 0.019, 0.48)
  wind(at, d * 0.48, 106, 1942, 0.073 * v, 0.28, 8, 0.003, 0.42)
}
function drag(at, d, v, p, base = 1265) {
  for (let i = 1; i <= 4; i++) {
    let phase = 0
    const wobble = rand() * 4
    event(
      at,
      d,
      (v * 0.018) / (i * 0.8),
      p,
      (t, u) => {
        const f =
          base * (0.6 + 0.4 * u + 0.1 * sin(8 * t + wobble) + 0.017 * sin(49 * t) + 0.063 * noise()) * i
        phase += (tau * f) / rate
        return sin(phase) * sin(PI * u) * (0.6 + 0.4 * sin(72 * t))
      },
      0.69,
    )
  }
}
function fluorescent(a, b, level) {
  for (const [hz, v, p] of [
    [59.87, 0.065, -0.21],
    [119.84, 0.032, 0],
    [241.3, 0.011, 0.38],
    [360.2, 0.011, -0.54],
    [479, 0.006, 0.6],
  ])
    tone(a, b - a, hz, v * level, 0, p, hz, 0.24, 0.28, 0.001)
  wind(a, b - a, 2051, 5698, 0.012 * level, 0.5)
  wind(a, b - a, 81, 385, 0.036 * level, -0.53)
}
const s = starts
// Tape transport, chime and a cheap three-note retail jingle that reappears at the end.
click(0.042, -0.27, 1)
click(0.124, 0.38, 0.7)
wind(0.032, 0.66, 201, 9100, 0.106, 0, 2, 0.001)
tone(0.15, 0.69, 233, 0.063, 3, 0.29, 61, 0.01)
bell(s.video + 0.063, 912, -0.57, 1.1)
bell(s.video + 0.27, 721, -0.44)
for (const [i, hz] of [369.99, 554.37, 523.25, 277.18].entries()) bell(0.968 + i * 1.061, hz, 0.512, 0.617)
fluorescent(0.41, s.hinge, 0.84)
tone(2.64, 3.61, 46.25, 0.096, 0, 0, 46.25, 3.03)
wind(3.87, 2.24, 44, 434, 0.131, -0.2, 0, 2.21)
click(s.hinge - 0.081, 0.217, 0.91)
click(s.hinge + 0.01, 0.129, 0.77)
tone(s.hinge + 0.053, 0.793, 293, 0.018, 2, 0.36, 167, 0.158)
drag(s.hinge + 0.031, 0.838, 0.491, 0.389, 563)
wind(s.hinge + 0.071, 0.885, 127, 874, 0.06, 0.367, 3, 0.19)
hit(s.hinge + 2.978, 0.702, 42.1, 1.1)
click(s.hinge + 3.019, -0.11, 0.87)
fluorescent(s.hinge, s.cue, 1.24)
drag(8.827, 1.03, 0.604, 0.53, 2200)
for (const [i, t] of [9.334, 9.697, 10.467, 10.579].entries()) click(t, 0.57 - i * 0.14, 0.33)
wind(s.table, 1.48, 563, 9781, 0.056, -0.23, 0, 1.1)
click(12.66, -0.28, 0.94)
click(12.772, 0.32, 0.91)
tone(s.cue, 1.63, 49, 0.114, 2, 0, 125)
wind(s.cue, 1.41, 91, 536, 0.061, 0.15, 3)
tone(13.626, 0.838, 392, 0.039, 0, 0.65, 440, 0.83, 0.73)
// Long wet reflections in the baths, then the hotel.
for (const p of [-0.75, 0.81]) {
  wind(s.basin - 0.14, 3.88, 135, 4416, 0.023, p)
  tone(s.basin - 0.18, 5.928, 46.25 + p * 0.257, 0.069, 1, p, 46.25, 0.46)
}
for (let i = 0; i < 19; i++) {
  const t = s.basin + rand() * 3.1
  const f = rand() * 402 + 620
  tone(t, 0.125, f, 0.029, 6, 0.7 * noise(), f * 0.67, 0.003, 0.66)
  wind(t, 0.147, 1200, 4142, 0.018, 0.6 * noise(), 4, 0.007, 0.65)
}
for (const [i, hz] of [369.99, 554.37, 523.25, 277.18, 261.63].entries()) {
  bell(s.basin + 0.18 + i * 1.011, hz / 2, i % 2 ? -0.5 : 0.43, 1.5, 3.68)
  bell(s.basin + 0.455 + i * 1.011, hz / 2, -0.53, 0.677)
}
hit(s.stairs, 0.49, 46.25, 2.62)
drag(18.217, 1.537, 0.675, -0.54, 334)
fluorescent(s.door - 0.12, s.highway, 1.11)
for (const [at, hz] of [
  [20.55, 482],
  [20.8, 426],
])
  bell(at, hz, -0.21, 0.876)
for (const p of [-0.5, 0.5]) wind(s.door + 1.04, 3.15, 36, 818, 0.093, p, 0, 0.936)
hit(s.highway, 0.71, 39.89)
wind(s.broadcast - 0.1, 1.69, 215, 8430, 0.044, 0.25)
for (const [i, span] of [0.091, 0.091, 0.251, 0.09, 0.091, 0.25].entries())
  tone(s.broadcast + 0.096 + i * 0.234, span, 877, 0.04, 1, 0.38, 877, 0.002, 0.14, 0)
tone(s.broadcast, 1.71, 52, 0.126, 1, -0.3, 66, 0.039)
// A small answering noise in the ceiling, the flashlight and a stuttering pursuit.
fluorescent(s.waiting, s.run, 0.56)
for (const [i, t] of [25.973, 26.105, 26.37, 27.22, 27.481, 27.588].entries()) {
  click(t, -0.34 + i * 0.084, 0.302 + i * 0.044)
  tone(t, 0.118, 128, 0.036, 4, 0.14, 238, 0.003, 0.52)
}
click(s.waiting + 0.747, -0.157, 1.017)
drag(27.12, 0.928, 1.06, 0.061, 934)
for (const [i, name] of ['run', 'other', 'heart', 'burn', 'rain', 'pursuit'].entries()) {
  const at = s[name]
  hit(at, 0.932, 46.25 + i * 1.42, 1.5)
  tone(at, 0.962, 92.5 + (i % 3) * 5.432, 0.046, 2.2, 0, 184.16, 0.02, 0.387)
  wind(at - 0.277, 0.28, 240, 2069, 0.062, 0.56 * noise(), 0, 0.27)
}
wind(s.burn, 0.71, 72, 2181, 0.081, -0.39)
for (let i = 0; i < 12; i++) click(s.burn + 0.68 * rand(), noise() * 0.5, rand() * 0.33)
bell(s.rain, 554.37, 0.71, 1.2)
for (const shot of edit) {
  if (!shot.walk) continue
  const start = shot.start / fps,
    end = start + shot.frames / fps
  for (let i = Math.ceil(start * shot.walk); i / shot.walk < end - 0.062; i++) {
    step(i / shot.walk, i % 2 ? -0.164 : 0.164, shot.walk >= 2.8 ? 1.17 : 0.756)
  }
}
let t = s.run - 0.02
for (let i = 0; t < s.break; i++) {
  tone(t, 0.197, 44, 0.196, 4, 0, 89, 0.011)
  tone(t + 0.132, 0.172, 54, 0.127, 4, 0, 86, 0.012)
  t += 0.683 - i * 0.0237
}
const chase = s.break - s.pursuit
for (const p of [-0.64, 0.67]) {
  wind(s.pursuit, chase, 52, 742, 0.148, p, 0, 1.63)
  drag(s.pursuit - 0.132, chase + 0.132, 2.15, p, 351 + noise() * 35)
  tone(s.pursuit, chase, 59 + p * 3, 0.122, 0, p, 39, 1.531, 0.31, 0.031)
}
for (let i = 0; i < 17; i++) {
  const t = i / 17
  const at = s.pursuit + t * 1.98 + 0.013 * noise()
  click(at, 0.55 * noise(), 0.315 + 0.73 * t)
  tone(at, 0.213, 181 + t * 39, 0.071, 4, 0, 337, 0.002, 0.311)
}
wind(s.break - 0.125, 0.331, 364, 9900, 0.169, 0, 2, 0.05)
click(s.break + 0.053, 0.12, 0.919)
hit(s.title, 0.87, 46.25, 3.29)
for (const [i, hz] of [369.99, 554.37, 523.25, 277.18].entries()) {
  bell(s.title + 0.014 + i * 0.551, hz / 2, i % 2 ? -0.49 : 0.43, 0.833)
}
click(s.title + 3.315, 0.061, 0.475)
// The same transient is reflected through twelve damped, unequal combs.
for (let j = 0; j < 12; j++) {
  const delay = Math.round((0.031 + rand() * 0.097) * rate)
  const mark = new Float32Array(delay)
  let low = 0
  const fb = 0.86 - (delay / rate) * 1.52
  for (let i = 0; i < length; i++) {
    let k = i % delay
    low += (mark[k] - low) * 0.37
    mark[k] = send[i] + fb * low
    mix[i * 2 + (j % 2)] += 0.224 * low
  }
}
let sum = 0,
  peak = 0
for (let i = 0; i < mix.length; i++) {
  const t = i / (2 * rate)
  const gap = t > s.break + 0.042 && t < s.title ? Math.max(0, 1 - (t - s.break - 0.042) * 10) : 1
  const f = Math.min(1, (length / rate - t) * 3.72)
  const v = (mix[i] = 0.836 * tanh(mix[i] * 2.319) * gap * f)
  sum += v * v
  peak = Math.max(peak, Math.abs(v))
}
console.log(
  'Stereo mix',
  length / rate + 's',
  20 * Math.log10(sqrt(sum / mix.length)) + ' dB RMS',
  'peak',
  peak,
)
mkdirSync('.work/cinema', { recursive: true })
writeFileSync('.work/cinema/mix.f32', new Uint8Array(mix.buffer))
