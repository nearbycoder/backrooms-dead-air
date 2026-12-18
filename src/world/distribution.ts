import { planAt } from './annex/library'
import { bathsAt, bathZone, landmarkAt, sites } from './sites'
import { byZone } from './ids'
import { hash, randomAt } from './math'
import type { Zone } from './room'
export const zones: Zone[] = ['yellow', 'garage', 'pipes', 'office', 'hotel', 'pool', 'arcade', 'night']
const bands: Zone[] = [...zones, 'yellow', 'yellow']
export function zoneAt(seed: number, x: number, z: number): Zone {
  const bath = bathsAt(x, z)
  if (bath) return bathZone(bath)
  const big = landmarkAt(seed, x, z)
  if (big) return sites[big.id].zone
  return neighborhood(seed, x, z)
}
function neighborhood(seed: number, x: number, z: number): Zone {
  const first = Math.max(Math.abs(x), Math.abs(z))
  if (first <= 1) return 'yellow'
  if (first <= 4) {
    const side = (Math.round((Math.atan2(x, -z) * 4) / Math.PI) + 8) % 8
    const ring: Zone[] = ['garage', 'office', 'pool', 'hotel', 'night', 'arcade', 'pipes', 'yellow']
    const band = ring[(side + (hash(seed, 713) % 7)) % 8]
    return first === 2 && hash(seed, x, z) % 4 === 0 ? 'yellow' : band
  }
  // A jittered Voronoi field creates recognizable neighborhoods. The scatter
  // along its edges lets a stray lobby or pump room interrupt a district.
  let best = Infinity
  let chosen: Zone = 'yellow'
  const px = x / 4.7,
    pz = z / 4.7
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++) {
      const i = Math.floor(px) + a,
        j = Math.floor(pz) + b
      const r = hash(seed, i, j, 43)
      const dx = i + (0.08 + (0.92 - 0.08) * randomAt(r, 0)) - px,
        dz = j + (0.08 + (0.92 - 0.08) * randomAt(r, 1)) - pz
      const d = dx * dx + dz * dz
      if (d < best) {
        best = d
        chosen = bands[Math.floor(randomAt(r, 2) * bands.length)]
      }
    }
  const bleed = hash(seed, x, z, 170)
  return bleed % 14 === 0 ? zones[(bleed >> 8) & 7] : chosen
}
export function identify(seed: number, x: number, z: number) {
  const id = hash(seed, x, z, 17),
    big = landmarkAt(seed, x, z)
  const bath = bathsAt(x, z)
  if (bath) return { name: bath, turn: 0, seed: id }
  if (big) return { name: big.name, seed: id, turn: 0 }
  const zone = neighborhood(seed, x, z)
  const list = byZone[zone] || byZone.yellow!
  const distance = Math.max(Math.abs(x), Math.abs(z))
  // Keep the video return and its eight immediate neighbors legible. Farther
  // out, feed in the larger floor plan library and occasional familiar spaces.
  const expanded = distance >= 2 && hash(seed, x, z, 369) % 100 < (distance < 5 ? 52 : 86)
  // Phase-shift each district so crossing a distribution boundary
  // doesn't put an unusual concentration of small rooms on either axis.
  const h = hash(seed, zones.indexOf(zone), 88)
  const u = x + ((h >>> 6) & 15),
    v = z + ((h >>> 10) & 15)
  // Across region corners only two coordinate differences can reuse a
  // blueprint in a sliding 16 x 16 window. At those boundaries reserve the
  // second placement for a classic room if the two districts also coincide.
  const conflict =
    expanded &&
    (((u & 15) === 0 && (v & 15) < 15 && neighborhood(seed, x - 1, z - 15) === zone) ||
      ((v & 15) === 15 && (u & 15) < 15 && neighborhood(seed, x - 15, z + 1) === zone))
  const wing = expanded && !conflict ? planAt(seed, u, v, zone) : undefined
  const stride = list.length === 15 ? 3 : 4
  const dx = x - 1,
    dz = z
  const across = dx - Math.floor((dz + 1) / stride)
  const along = dz + Math.floor((dx + 2) / stride)
  const offset = across * (h & 1 ? 1 : -1) + stride * along * (h & 2 ? 1 : -1)
  const slot = hash(seed, 1, 0, 34) + offset * [1, 7, 11, 13][(h >> 2) & 3]
  const classic = list[((slot % list.length) + list.length) % list.length]
  const name = distance === 0 ? 'threshold' : (wing ?? classic)
  return { name, turn: x === 0 && z === 0 ? 0 : id % 4, seed: id }
}
