import { hash } from '../math'
import type { Zone } from '../room'
export const districts = ['yellow', 'garage', 'pipes', 'office', 'hotel', 'pool', 'arcade', 'night'] as const
export type District = (typeof districts)[number]
export const perDistrict = 256
export const familyCount = 32
export function annexId(index: number) {
  return 'wing-' + String(index).padStart(4, '0')
}
export const wings = Array.from({ length: perDistrict * districts.length }, (_, i) => annexId(i))
export function districtOf(index: number): District {
  return districts[Math.floor(index / perDistrict)]
}
export function annexIndex(id: string) {
  return id.startsWith('wing-') ? Number(id.slice(5)) : -1
}

// Offset each 16 x 16 region by both region coordinates in opposite
// directions. Each region, row and column is a permutation of 256 plans.
// A straight 6.144 km walk no longer cycles every sixteen sections.
export function planAt(seed: number, x: number, z: number, zone: Zone) {
  const d = districts.indexOf(zone as District)
  if (d < 0) return
  const mask = hash(seed, d, 31)
  const u = (x - (z >> 4)) & 15,
    v = (z + (x >> 4)) & 15
  let value = (u + 16 * v + (mask & 255)) & 255
  value ^= value >>> 4
  value = Math.imul(value, (mask >>> 5) | 1) & 255
  value ^= (value << 3) & 255
  value ^= value >>> 5
  return wings[d * 256 + value]
}
