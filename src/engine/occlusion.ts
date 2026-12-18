import type { Obstacle } from '../world/room'
import type { Plate } from './plate'
import type { Vector3 } from 'three'

// Shadow-map depth cannot see around the edge of a partition. Include the
// nearest pieces of actual architecture in the one-bounce visibility query.
export const blockerLimit = 32
export class BeamBlockers {
  data = new Float32Array(blockerLimit * 8)
  private scores = new Float32Array(blockerLimit)
  private nearby: Obstacle[] = []
  gather(plates: Iterable<Plate>, center: Vector3, samples: number) {
    const limit = Math.min(samples, blockerLimit)
    const { scores, nearby } = this
    nearby.length = 0
    for (const p of plates) {
      if (p.distance > 14) continue
      for (const b of p.blockers) {
        const dx = center.x - b.x,
          dz = center.z - b.z
        const x = Math.max(0, Math.abs(dx * b.c - dz * b.s) - b.sx)
        const z = Math.max(0, Math.abs(dx * b.s + dz * b.c) - b.sz)
        const y = Math.max(0, center.y - b.top, b.bottom - center.y)
        const distance = x * x + y * y + z * z
        if (distance > 115) continue
        // Distance to the closest point, with priority for long dividers.
        const score = distance / (1 + 0.07 * Math.min(8, b.sx + b.sz))
        if (nearby.length === limit && score >= scores[limit - 1]) continue
        let i = Math.min(nearby.length, limit - 1)
        while (i > 0 && scores[i - 1] > score) {
          scores[i] = scores[i - 1]
          nearby[i] = nearby[i - 1]
          i--
        }
        nearby[i] = b
        scores[i] = score
      }
    }
    let i = 0
    const a = this.data
    for (const b of nearby) {
      a[i++] = b.x - center.x
      a[i++] = b.z - center.z
      a[i++] = b.c
      a[i++] = b.s
      a[i++] = b.sx
      a[i++] = b.sz
      a[i++] = b.bottom
      a[i++] = b.top
    }
    return nearby.length
  }
}
