// A sustained, collision-checked walk. Every east-west boundary on z = 0
// belongs to the spanning tree. The walker still has to find its way to the
// right lane in the room and take real steps around all intervening walls.
import { Atlas } from '../src/world/atlas'
import { turn, hash, Q } from '../src/world/math'
import { passages } from '../src/world/gates'
import { Physics, intersects, RADIUS } from '../src/game/physics'
import { crossPlane } from '../src/world/outside/destinations'
const stride = 0.24,
  steps = 100,
  side = steps + 1
function gate(seed: number, x: number) {
  if (!x) return 0
  const mask = passages(seed, x, 0, x + 1, 0)
  const options = [-1, 0, 1].filter((n) => mask & (1 << (n + 1)))
  if (!options.length) throw Error('Disconnected edge at ' + x)
  return options[hash(seed, x, 810) % options.length] * 30
}
export function walk(seed: number, count: number, sampleEvery = 4) {
  const atlas = new Atlas(seed),
    physics = new Physics(atlas)
  physics.inStore = false
  const body = { x: 12, z: 0, y: 0 },
    seen = new Set<string>()
  const visited: number[][] = []
  let travel = 0,
    frames = 0,
    peakRooms = 0,
    peakSections = 0,
    doors = 0
  const queue = new Int32Array(side * side),
    parent = new Int32Array(side * side)
  for (let x = 1; x <= count; x++) {
    const s = atlas.at(x, 0),
      id = x + ' ' + s.room.id
    const base = x * 24 - 12
    const start = (50 + gate(seed, x - 1)) * side
    const goal = (50 + gate(seed, x)) * side + steps
    const a = Q * s.turn
    const solids = s.solids.filter((b) => b.top > (b.step ? 0.26 : 0.012) && b.bottom < 1.74)
    seen.add(s.room.id)
    if (s.door) doors++
    parent.fill(-1)
    // Project the occupied cells using the same oriented rectangles and
    // walking disc as the real player. Stay clear of pits and active portals.
    for (const b of solids) {
      const cx = (b.x - base) / stride,
        cz = (b.z + 12) / stride
      const rx = (Math.abs(b.c) * b.sx + Math.abs(b.s) * b.sz + RADIUS + 0.04) / stride
      const rz = (Math.abs(b.s) * b.sx + Math.abs(b.c) * b.sz + RADIUS + 0.04) / stride
      for (let j = Math.max(0, Math.floor(cz - rz)); j <= Math.min(steps, cz + rz); j++)
        for (let i = Math.max(0, Math.floor(cx - rx)); i <= Math.min(steps, cx + rx); i++)
          if (intersects(b, base + i * stride, -12 + j * stride, RADIUS + 0.035)) parent[j * side + i] = -2
    }
    if (s.door || s.room.pits.length) {
      for (let j = 0; j < side; j++)
        for (let i = 0; i < side; i++) {
          const nx = base + i * stride,
            nz = -12 + j * stride
          const [u, v] = turn(nx - x * 24, nz, -a)
          if (
            (s.door && Math.hypot(nx - s.door.x, nz - s.door.z) < 1.25) ||
            s.room.pits.some((p) => Math.abs(u - p.x) < p.w / 2 + 0.03 && Math.abs(v - p.z) < p.d / 2 + 0.03)
          )
            parent[j * side + i] = -2
        }
    }
    if (parent[start] === -2 || parent[goal] === -2) throw Error('Lane blocked ' + id)
    let head = 0,
      tail = 1
    queue[0] = start
    parent[start] = start
    while (head < tail && parent[goal] < 0) {
      const at = queue[head++],
        i = at % side
      // Remain inside the current room apart from crossing the chosen gate.
      const enter = (n: number) => {
        if (parent[n] === -1) {
          if (
            n !== goal &&
            (n % side < 2 || n % side > steps - 2 || n < 2 * side || n >= (steps - 1) * side) &&
            !(Math.abs(n - start) < 3 || Math.abs(n - goal) < 3)
          )
            return
          parent[n] = at
          queue[tail++] = n
        }
      }
      if (i < steps) enter(at + 1)
      enter(at - side)
      enter(at + side)
      if (i > 0) enter(at - 1)
    }
    if (parent[goal] < 0) {
      for (let i = 0; i < side; i += 2)
        console.log(
          Array.from(parent.subarray(i * side, (i + 1) * side), (n) =>
            n === -2 ? '#' : n === -1 ? '.' : ' ',
          ).join(''),
        )
      throw Error('No route in ' + id + ' from ' + start + ' to ' + goal)
    }
    const path = []
    for (let k = goal; k !== start; k = parent[k]) path.push(k)
    for (const k of path.reverse()) {
      const px = base + (k % side) * stride,
        pz = Math.floor(k / side) * stride - 12
      const bx = body.x,
        bz = body.z
      travel += physics.move(body, px - bx, pz - bz)
      if (Math.hypot(body.x - px, body.z - pz) > 0.015 || Math.abs(body.y) > 0.27)
        throw Error('Interrupted in ' + id + ' at ' + JSON.stringify(body) + ' heading for ' + px + ',' + pz)
      if (
        s.door &&
        crossPlane(s.door, bx, bz, body.x, body.z, body.y) &&
        Math.hypot(body.x - s.door.x, body.z - s.door.z) < 1.53
      )
        throw Error('Unexpected crossing in ' + id)
      if (frames++ % sampleEvery === 0 || k === goal) visited.push([body.x, body.z, body.y])
    }
    atlas.prune(x, 0)
    peakRooms = Math.max(peakRooms, atlas.rooms.size)
    peakSections = Math.max(peakSections, atlas.sections.size)
  }
  return {
    visited,
    stats: {
      count,
      designs: seen.size,
      doors,
      peakRooms,
      peakSections,
      steps: frames,
      travel: Math.round(travel),
      hoursAtWalkSpeed: +(travel / 2.54 / 3600).toFixed(2),
    },
  }
}
