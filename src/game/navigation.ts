import type { Body, Physics } from './physics'
import { clamp } from '../world/math'

const side = 77,
  radius = (side - 1) / 2,
  cell = 0.456,
  total = side * side
const neighbors = [0, 1, 1, 0, 0, -1, -1, 0, 1, 1, 1, -1, -1, 1, -1, -1]
const start = Math.floor(total / 2)

// Local A* for one moving hunter. A search only runs when direct walking
// would hit something. Heights are sampled along edges so stairs are valid.
export class Pathfinder {
  private open: number[] = []
  private costs = new Float32Array(total)
  private scores = new Float32Array(total)
  private prev = new Int32Array(total)
  private heights = new Float32Array(total)
  private closed = new Uint8Array(total)
  private push(n: number) {
    let i = this.open.length
    while (i) {
      const parent = (i - 1) >> 1,
        old = this.open[parent]
      if (this.scores[old] <= this.scores[n]) break
      this.open[i] = old
      i = parent
    }
    this.open[i] = n
  }
  private pop() {
    const result = this.open[0],
      last = this.open.pop()!
    if (this.open.length) {
      let i = 0
      while (i * 2 + 1 < this.open.length) {
        let j = i * 2 + 1
        if (j + 1 < this.open.length && this.scores[this.open[j + 1]] < this.scores[this.open[j]]) j++
        if (this.scores[this.open[j]] >= this.scores[last]) break
        this.open[i] = this.open[j]
        i = j
      }
      this.open[i] = last
    }
    return result
  }
  route(physics: Physics, from: Body, to: Body, height = 1.65, budget = 520) {
    const x0 = from.x - radius * cell,
      z0 = from.z - radius * cell
    const tx = clamp((to.x - x0) / cell, 1, side - 2),
      tz = clamp((to.z - z0) / cell, 1, side - 2)
    const heuristic = (x: number, z: number, y: number) => {
      const a = Math.abs(tx - x),
        b = Math.abs(tz - z)
      return Math.max(a, b) + 0.4142 * Math.min(a, b) + Math.abs(y - to.y) * 1.9
    }
    this.open.length = 0
    this.closed.fill(0)
    this.costs.fill(Infinity)
    this.costs[start] = 0
    this.scores[start] = 0
    this.heights[start] = from.y
    this.push(start)
    let best = start,
      lowest = heuristic(radius, radius, from.y)
    const sample = (x: number, z: number, y: number) => {
      const floor = physics.floor(x, z, y, 0.205)
      return floor > y + 0.26 || floor < y - 0.64 || !physics.free(x, z, floor, 0.213, height)
        ? -Infinity
        : floor
    }
    while (this.open.length && budget-- > 0) {
      const at = this.pop()
      if (this.closed[at]) continue
      this.closed[at] = 1
      const cx = at % side,
        cz = Math.floor(at / side),
        y = this.heights[at]
      const h = heuristic(cx, cz, y)
      if (h < lowest) {
        best = at
        lowest = h
      }
      if (h < 0.84) break
      for (let i = 0; i < neighbors.length; i += 2) {
        const dx = neighbors[i],
          dz = neighbors[i + 1],
          nx = cx + dx,
          nz = cz + dz,
          nb = nx + nz * side
        if (nx < 0 || nz < 0 || nx >= side || nz >= side || this.closed[nb]) continue
        const cost = this.costs[at] + (i < 8 ? 1 : 1.41421)
        if (cost >= this.costs[nb] - 0.0001) continue
        const x = x0 + nx * cell,
          z = z0 + nz * cell
        const half = sample(x - dx * cell * 0.5, z - dz * cell * 0.5, y)
        if (!isFinite(half)) continue
        const floor = sample(x, z, half)
        if (!isFinite(floor)) continue
        this.costs[nb] = cost
        this.heights[nb] = floor
        this.scores[nb] = cost + 1.13 * heuristic(nx, nz, floor)
        this.prev[nb] = at
        this.push(nb)
      }
    }
    const path: Body[] = []
    for (let n = best; n !== start; n = this.prev[n]) {
      path.push({ x: x0 + (n % side) * cell, z: z0 + Math.floor(n / side) * cell, y: this.heights[n] })
    }
    return path.reverse()
  }
}
