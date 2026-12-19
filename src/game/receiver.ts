import { RADIUS, STEP, intersects, type Body } from './physics'
import { beside, type Target } from './records'
import type { Section } from '../world/atlas'
import { key, HALF, SIZE } from '../world/grid'
import { clamp, turn, Q } from '../world/math'
import { channels } from '../world/channel/library'
import { passages } from '../world/gates'

interface Point {
  x: number
  z: number
}
interface Link extends Point {
  mask: number
}
interface Node extends Link {
  cost: number
  rank: number
  prev?: Node
}

// Work only with doorway masks here. A distant reel must never pull hundreds
// of rooms, their furniture or any light maps into memory just to point north.
export function connections(seed: number, from: Point, to: Point) {
  const root: Node = { x: from.x, z: from.z, cost: 0, rank: 0, mask: 0 }
  const best = new Map<string, number>([[key(root.x, root.z), 0]])
  const open = [root]
  let budget = 2048
  while (open.length && budget--) {
    let pick = 0
    for (let i = 1; i < open.length; i++) if (open[i].rank < open[pick].rank) pick = i
    const node = open[pick]
    open[pick] = open[open.length - 1]
    open.pop()
    if (node.x === to.x && node.z === to.z) {
      const path: Link[] = []
      for (let link = node; link.prev; link = link.prev) path.push({ x: link.x, z: link.z, mask: link.mask })
      return path.reverse()
    }
    if (node.cost > best.get(key(node.x, node.z))!) continue
    const cost = node.cost + 1
    for (let i = 0; i < 4; i++) {
      const x = node.x + (i === 0 ? 1 : i === 1 ? -1 : 0),
        z = node.z + (i === 2 ? 1 : i === 3 ? -1 : 0)
      const k = key(x, z)
      if (cost >= (best.get(k) ?? Infinity)) continue
      const mask = passages(seed, node.x, node.z, x, z)
      if (!mask) continue
      best.set(k, cost)
      const estimate = Math.abs(to.x - x) + Math.abs(to.z - z)
      open.push({ x, z, cost, rank: cost + estimate * 1.021, prev: node, mask })
    }
  }
  return []
}

const stride = 0.24,
  H = 50,
  N = 101,
  total = N * N
const steps = [1, -1, N, -N, N + 1, N - 1, 1 - N, -1 - N]
const index = (x: number, z: number) =>
  Math.round(clamp(x / stride + H, 0, N - 1)) + N * Math.round(clamp(z / stride + H, 0, N - 1))
const cx = (n: number) => (n % N) - H
const cz = (n: number) => Math.floor(n / N) - H

// One small reverse flood per section. Keep the radio optional. There is no
// map reveal, no player movement and no waypoint drawn into the world.
export class PassageGuide {
  private next = new Int16Array(total)
  private queue = new Int16Array(total)
  private path: Link[] = []
  private current?: Section
  private source?: Target
  private dx = 0
  private dz = 0
  private last = false
  private limit = 0
  clear() {
    this.current = this.source = undefined
    this.path = []
    this.limit = 0
  }
  private build(seed: number, section: Section, target: Target) {
    const { x, z, room } = section
    const final = target.section === section.key
    if (this.source === target && this.path[0]?.x === x && this.path[0]?.z === z) this.path.shift()
    else {
      const [tx, tz] = target.section.split(',').map(Number)
      this.path = final ? [] : connections(seed, section, { x: tx, z: tz })
    }
    this.source = target
    this.current = section
    this.last = final
    this.limit = 0
    if (!final && !this.path.length) return
    const next = this.next,
      queue = this.queue
    next.fill(-1)
    // Expand each upright blocker by slightly more than the moving disc. The
    // same rectangles and rotations are used by physical collision resolution.
    const r = RADIUS + 0.046
    const project = (
      px: number,
      pz: number,
      w: number,
      d: number,
      solid: (x: number, z: number) => boolean,
    ) => {
      const xmin = Math.max(-H, Math.ceil((px - w) / stride)),
        xmax = Math.min(H, Math.floor((px + w) / stride))
      const zmin = Math.max(-H, Math.ceil((pz - d) / stride)),
        zmax = Math.min(H, Math.floor((pz + d) / stride))
      for (let u = zmin; u <= zmax; u++)
        for (let v = xmin; v <= xmax; v++) {
          if (solid(v * stride, u * stride)) next[(u + H) * N + v + H] = -2
        }
    }
    for (const b of section.solids) {
      if (b.top <= (b.step ? STEP : 0.012) || b.bottom >= 1.74) continue
      const rx = Math.abs(b.c) * b.sx + Math.abs(b.s) * b.sz + r
      const rz = Math.abs(b.s) * b.sx + Math.abs(b.c) * b.sz + r
      project(b.x - x * SIZE, b.z - z * SIZE, rx, rz, (u, v) => intersects(b, x * SIZE + u, z * SIZE + v, r))
    }
    for (const pit of room.pits) {
      const [u, v] = turn(pit.x, pit.z, section.turn * Q)
      const [w, d] = section.turn % 2 ? [pit.d, pit.w] : [pit.w, pit.d]
      project(u, v, w / 2 + 0.032, d / 2 + 0.032, () => true)
    }
    if (section.door && (!final || target.kind !== 'portal')) {
      project(section.door.x - x * SIZE, section.door.z - z * SIZE, 1.26, 1.26, () => true)
    }
    const add = (at: number) => {
      if (next[at] !== -1) return
      queue[this.limit++] = at
      next[at] = at
    }
    if (final) {
      const goal = beside(target.point, target.kind === 'broadcast' ? channels[target.slot!].distance : 1.15)
      const u = goal.x - x * SIZE,
        v = goal.z - z * SIZE
      this.dx = this.dz = 0
      for (const offset of [0, 1, 2, 3]) {
        for (let i = -offset; i <= offset; i++)
          for (let j = -offset; j <= offset; j++) add(index(u + i * stride, v + j * stride))
        if (this.limit) break
      }
    } else {
      const edge = this.path[0]
      const a = (this.dx = edge.x - x),
        b = (this.dz = edge.z - z)
      for (let lane = -1; lane <= 1; lane++)
        if (edge.mask & (1 << (lane + 1))) {
          add(index(a * HALF + Math.abs(b) * lane * 7.2, b * HALF + Math.abs(a) * lane * 7.2))
        }
    }
    for (let front = 0; front < this.limit; front++) {
      const at = queue[front],
        i = at % N
      for (const step of steps) {
        const n = at + step
        if (next[n] !== -1 || Math.abs((n % N) - i) > 1) continue
        if (Math.abs(step) !== 1 && Math.abs(step) !== N) {
          const horizontal = (n % N) - i
          if (next[at + horizontal] === -2 || next[n - horizontal] === -2) continue
        }
        next[n] = at
        queue[this.limit++] = n
      }
    }
  }
  steer(seed: number, room: Section, p: Body, target: Target): Point | undefined {
    if (room.room.spec.exterior || p.y > 0.277 || p.y < -0.11) return
    if (
      room.door &&
      target.kind === 'portal' &&
      room.key === target.section &&
      Math.hypot(p.x - target.point.x, p.z - target.point.z) < 1.44
    )
      return
    if (room !== this.current || target !== this.source) this.build(seed, room, target)
    if (!this.limit) return
    const ox = room.x * SIZE,
      oz = room.z * SIZE
    const x = p.x - ox,
      z = p.z - oz
    const at = index(x, z),
      next = this.next
    let start = at
    if (next[at] < 0) {
      let nearest = Infinity
      for (let a = -2; a <= 2; a++)
        for (let b = -2; b <= 2; b++) {
          const n = index(x + a * stride, z + b * stride)
          if (next[n] < 0) continue
          const d = (cx(n) * stride - x) ** 2 + (cz(n) * stride - z) ** 2
          if (d < nearest) {
            start = n
            nearest = d
          }
        }
      if (next[start] < 0) return
    }
    let aim = start
    // Look around four metres ahead, shortening the bearing at blind corners.
    for (let i = 0; i < 17 && next[aim] !== aim; i++) {
      const n = next[aim]
      const count = Math.max(Math.abs(cx(n) - cx(start)), Math.abs(cz(n) - cz(start))) * 2
      let clear = true
      for (let step = 1; step < count; step++) {
        const f = step / count
        if (next[index(x + (cx(n) * stride - x) * f, z + (cz(n) * stride - z) * f)] < 0) {
          clear = false
          break
        }
      }
      if (!clear && i > 0) break
      aim = n
    }
    const u = ox + cx(aim) * stride,
      v = oz + cz(aim) * stride
    if (next[aim] === aim) {
      if (this.last) {
        if (Math.hypot(p.x - u, p.z - v) < 0.66) return
      } else return { x: u + this.dx * 0.97, z: v + this.dz * 0.97 }
    }
    return { x: u, z: v }
  }
}
