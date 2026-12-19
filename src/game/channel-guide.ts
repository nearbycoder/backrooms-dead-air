import { channels, channelAt } from '../world/channel/library'
import { districts, planAt } from '../world/annex/library'
import { cell, SIZE } from '../world/grid'
import { hash } from '../world/math'
import type { Body } from './physics'
import { targetAt, type Target } from './records'

// Each 16×16 group contains the plans of a district in a known permutation.
// Invert once per seed. Near the end of an album this saves an expensive
// search over thousands of rooms that cannot contain the last subject.
let previous: number | undefined
const offsets: { u: number; v: number; px: number; pz: number }[] = []
function indexSeed(seed: number) {
  if (previous === seed) return
  previous = seed
  for (const [d, district] of districts.entries()) {
    const h = hash(seed, d, 88),
      px = (h >>> 6) & 15,
      pz = (h >>> 10) & 15
    for (let u = 0; u < 16; u++)
      for (let v = 0; v < 16; v++) {
        const c = channelAt(planAt(seed, u, v, district)!)
        if (c) offsets[c.slot] = { u, v, px, pz }
      }
  }
}
export function findBroadcast(seed: number, body: Body, have: ReadonlySet<number>) {
  if (have.size === channels.length) return
  indexSeed(seed)
  let best: Target | undefined,
    dist = Infinity
  const ox = cell(body.x),
    oz = cell(body.z)
  for (let ring = 0; ring <= 16; ring++) {
    if (ring && (ring - 1) * 16 * SIZE >= dist) break
    for (const c of channels) {
      if (have.has(c.slot)) continue
      const { u, v, px, pz } = offsets[c.slot]
      const rx = (ox + px) >> 4,
        rz = (oz + pz) >> 4
      for (let j = -ring; j <= ring; j++)
        for (let i = -ring; i <= ring; i++) {
          if (Math.abs(i) !== ring && Math.abs(j) !== ring) continue
          const a = rx + i,
            b = rz + j
          const x = a * 16 + ((u + b) & 15) - px,
            z = b * 16 + ((v - a) & 15) - pz
          if (Math.max(Math.abs(body.x - SIZE * x), Math.abs(body.z - SIZE * z)) - 12 > dist) continue
          // District boundaries, landmarks and reserved sections can override
          // a candidate. Confirm it against the same atlas used by streaming.
          const t = targetAt(seed, x, z, 'broadcast')
          if (!t || t.slot !== c.slot) continue
          const d = Math.hypot(t.point.x - body.x, t.point.z - body.z)
          if (d < dist) {
            best = t
            dist = d
          }
        }
    }
  }
  return best
}
