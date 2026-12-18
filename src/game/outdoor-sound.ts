import type { Sound } from './audio'
import { clamp } from '../world/math'

type Mix = (name: string, gain: number, pan?: number) => void
export function outdoorBed(v: Mix, id: string, amount: number, pan: number, time: number) {
  const city = id === 'relay',
    rail = id === 'last-train',
    sea = id === 'hollow-point',
    camp = id === 'camp'
  const field = id === 'farrow' || id === 'innings'
  const tide = Math.sin(time * 0.729) + Math.sin(time * 0.379 + 0.37) * 0.619
  const current = 0.76 + 0.25 * Math.cos(time * 0.631) + 0.1 * Math.cos(time * 0.147)
  v('base', city ? 0.013 : 0.001)
  v('hum', rail ? 0.008 + amount * 0.012 : city ? 0.018 * amount : 0.001, pan)
  v('whine', city ? 0.006 * amount : 0, pan)
  v('ground', camp ? 0.009 : rail ? 0.024 + amount * 0.018 : 0.019)
  v('air', current * (sea ? 0.077 : rail ? 0.062 : field ? 0.044 : 0.031), 0.373 * Math.sin(0.29 * time))
  v('water', sea ? 0.103 + 0.048 * tide : id === 'bell-square' ? 0.014 + 0.153 * amount : 0, sea ? 0.33 : pan)
  v('pumps', rail ? 0.083 * amount : city ? 0.045 : sea ? 0.093 + 0.035 * tide : 0, pan * 0.761)
  v('tubes', camp ? 0.007 + 0.106 * amount : field ? 0.009 : 0.004, camp ? pan : -0.31)
  v('electric', city ? (0.047 + 0.016 * Math.sin(time * 2.174)) * amount : 0, pan)
  v('danger', 0)
  v('pulse', 0)
}
// Inharmonic partials give a slow beating tail without a recorded sample.
function bell(s: Sound, hz: number, pan: number, volume: number, delay = 0) {
  for (const [k, f] of [1, 1.508, 2.016, 2.698, 3.151, 4.273].entries()) {
    const f0 = hz * f
    s.one(
      'sine',
      f0,
      f0 * 0.997,
      volume / (1 + k * 0.73),
      3.261 - 0.271 * k,
      pan,
      delay,
      0.86,
      0.007 + k * 0.003,
    )
  }
  s.one('noise', 2324, 292, 0.33 * volume, 0.253, pan, delay + 0.024)
}
export function outdoorEvent(s: Sound, id: string, amount: number, pan: number) {
  const v = 0.031 + 0.073 * amount
  switch (id) {
    case 'camp':
      for (let i = 0; i < 3; i++)
        s.one('sine', 543, 396, 0.04, i === 1 ? 0.19 : 0.641, -0.687, i * 0.491, 1, 0.09)
      s.onCaption?.('An owl calls beyond the trees.')
      break
    case 'last-train':
      bell(s, 927, pan, v)
      bell(s, 659, pan, v, 0.648)
      s.one('noise', 1611, 565, 0.14, 2.64, pan, 1.72, 2, 0.248)
      s.onCaption?.('Two chimes. Air escapes from the train.')
      break
    case 'hollow-point':
      for (const hz of [127, 128.16, 189.35, 253])
        s.one('sine', hz, hz * 0.996, v * 0.614, 4.21, pan, 0, 1, 1.08)
      s.one('noise', 170, 116, 0.184, 3.531, pan, 0.14, 2, 1.21)
      s.onCaption?.('A foghorn carries across the water.')
      break
    case 'farrow':
      for (let i = 0; i < 4; i++) {
        s.one('sine', 2142 + i * 127, 3481 - i * 114, 0.023, 0.272, 0.42, i * 0.159, 1, 0.082)
        s.one('sine', 3181, 2347 + i * 170, 0.014, 0.183, 0.42, i * 0.159 + 0.084, 1, 0.041)
      }
      s.onCaption?.('Birds call from the corn.')
      break
    case 'innings':
      s.one('noise', 1819, 184, 0.244, 0.293, pan)
      s.one('triangle', 648, 314, 0.108, 0.279, pan)
      s.one('noise', 399, 873, 0.053, 1.751, -pan, 0.279, 0.64, 0.262)
      s.onCaption?.('The crack of a bat. Empty stands.')
      break
    case 'relay':
      for (let i = 0; i < 8; i++) {
        s.one('sine', i === 3 || i > 5 ? 976 : 732, 732, 0.033, 0.084, pan, 0.183 * i)
        s.one('noise', 1147, 478, 0.062, 0.196, pan, 0.172 * i, 0.431)
      }
      s.onCaption?.('The tower repeats a short signal.')
      break
    case 'bell-square':
      bell(s, 318, pan, 0.081)
      bell(s, 317.33, pan, 0.053, 1.718)
      s.onCaption?.('The clock strikes twice.')
      break
    default:
      s.one('noise', 271, 101, 0.189, 3.861, pan, 0, 1.27, 1.513, -pan)
      s.one('triangle', 112, 64, 0.067, 3.632, pan, 0, 1, 1.391, -pan)
      s.onCaption?.('An engine passes on the empty highway.')
  }
}
export function outdoorDetails(s: Sound, id: string, amount: number, pan: number, time: number) {
  if (id === 'camp' && amount > 0.006) {
    const loud = clamp(amount * 1.64)
    s.one('noise', 2100 + 1711 * Math.random(), 517, 0.099 * loud, 0.051 + 0.093 * Math.random(), pan)
    if (Math.random() < 0.36) s.one('noise', 496, 91, 0.151 * loud, 0.218, pan, 0.044, 0.871)
    return time + 0.073 + Math.random() * 0.396
  }
  if (id === 'farrow') {
    s.one('triangle', 491, 248, 0.044 * amount, 0.639, pan, 0, 1, 0.231)
    s.one('noise', 872, 142, 0.116 * amount, 0.712, pan, 0.114, 2, 0.17)
    return time + 4.953
  }
  if (id === 'camp') {
    for (let i = 0; i < 4; i++) s.one('sine', 4132, 4037, 0.005, 0.109, -pan, 0.09 * i, 1, 0.016)
    return time + 1.7 + Math.random() * 1.781
  }
  return time + 1.037
}
