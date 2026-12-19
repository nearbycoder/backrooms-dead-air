import placements from './locations.json'
import { annexId, annexIndex, districtOf } from '../annex/library'
import { Q } from '../math'
import { place } from '../room'

// Heights refer to the subject, not its power cables, rigging or the ceiling.
// Aim between the angles to the foot and crown from standing eye level.
const tops = [
  5.91, 6.55, 4.03, 5.08, 3.79, 2.78, 2.68, 2.36, 6.37, 6.29, 5.12, 4.21, 4.71, 4.63, 4.73, 2.69, 6.41, 5.97,
  5.83, 6.31, 5.17, 4.56, 5.01, 4.54, 5.75, 5.04, 4.63, 4.13, 4.22, 3.23, 3.61, 3.24, 6.49, 5.92, 6.77, 6.01,
  3.34, 4.28, 2.52, 2.82, 6.27, 6.81, 5.19, 4.68, 6.62, 3.37, 4.57, 2.46, 6.22, 6.19, 4.51, 4.49, 5.47, 4.48,
  2.6, 3.46, 5.98, 3.42, 5.24, 4.73, 6.91, 4.54, 6.49, 6.26,
]
export const channels = placements.map(([index, x, z, turn, view], slot) => {
  const a = (turn * Q) / 2
  const distance = Math.min(view - 0.178, Math.max(4.42, 1.55 + tops[slot] * 0.831))
  const center = (Math.atan2(tops[slot] - 1.6, distance) - Math.atan2(1.6, distance)) * 0.5
  return {
    index,
    slot,
    id: annexId(index),
    x,
    z,
    a,
    zone: districtOf(index),
    distance,
    mark: place(x, z, 1.6 + distance * Math.tan(center), a),
  }
})
const lookup = new Map(channels.map((c) => [c.index, c]))
export const channelAt = (id: string) => lookup.get(annexIndex(id))
export type Channel = (typeof channels)[number]
