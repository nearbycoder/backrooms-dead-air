import { intersects } from '../src/game/physics'
import type { Room } from '../src/world/room'
// Compare the interior plan at two scales. Exclude the shared door interface,
// furniture, light sources and every choice of finish. The fine mask is a
// walking-clearance test at 65.625 cm intervals, across the central 21 m.
function count(x: number) {
  x -= (x >>> 1) & 0x55555555
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333)
  return Math.imul((x + (x >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24
}
function symmetries(rows: Uint32Array) {
  const masks = new Uint32Array(8 * 32)
  for (let j = 0; j < 32; j++)
    for (let i = 0; i < 32; i++) {
      if (!(rows[j] & (1 << i))) continue
      for (let k = 0; k < 8; k++) {
        const u = k & 1 ? j : i,
          v = k & 1 ? i : j
        masks[k * 32 + (k & 2 ? 31 - v : v)] |= 1 << (k & 4 ? 31 - u : u)
      }
    }
  return masks
}
export function floorprint(r: Room) {
  const structural = r.solids.filter((s) => s.top > 0.268 && s.bottom < 1.72)
  const rows = new Uint32Array(32)
  let area = 0
  for (let j = 0; j < 32; j++)
    for (let i = 0; i < 32; i++) {
      const x = ((i - 15.5) * 21) / 32,
        z = ((j - 15.5) * 21) / 32
      if (structural.some((o) => intersects(o, x, z, 0.367))) rows[j] |= 1 << i
    }
  for (const bits of rows) area += count(bits)
  const masks = symmetries(rows)
  // Repeat at a coarser scale. A 2.625 m block is obstructed if at least
  // four fine samples hit an obstacle. Keep one signature for all D4 images.
  let coarse = ''
  for (let k = 0; k < 8; k++) {
    let key = ''
    for (let z = 0; z < 32; z += 4) {
      let byte = 0
      for (let x = 0; x < 32; x += 4) {
        let n = 0
        for (let j = 0; j < 4; j++) n += count((masks[k * 32 + z + j] >>> x) & 15)
        if (n >= 4) byte |= 1 << (x / 4)
      }
      key += byte.toString(16).padStart(2, '0')
    }
    if (!coarse || key < coarse) coarse = key
  }
  return { id: r.id, area, masks, coarse }
}
export type Floorprint = ReturnType<typeof floorprint>
export class Floorplans {
  previous: Floorprint[] = []
  coarse = new Map<string, string>()
  compare(f: Floorprint) {
    if (f.area < 98 || f.area > 609) return 'coverage'
    const same = this.coarse.get(f.coarse)
    if (same) return same
    for (const p of this.previous) {
      // This is 1 minus the Sørensen-Dice similarity of the clearance masks.
      // No two accepted plans may share more than 75% by that measure.
      const cutoff = Math.max(62, (f.area + p.area) * 0.25)
      if (Math.abs(f.area - p.area) >= cutoff) continue
      for (let side = 0; side < 256; side += 32) {
        let diff = 0
        for (let i = 0; i < 32 && diff < cutoff; i++) diff += count(f.masks[side + i] ^ p.masks[i])
        if (diff < cutoff) return p.id
      }
    }
  }
  accept(f: Floorprint) {
    this.previous.push(f)
    this.coarse.set(f.coarse, f.id)
  }
}
