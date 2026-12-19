import { generate, catalog } from '../src/world/catalog'
import { RADIUS, intersects } from '../src/game/physics'
import type { Room } from '../src/world/room'
export function routes(r: Room, print = false) {
  const N = 96,
    grid = new Int32Array(N * N),
    stride = 24 / N
  const passable = r.solids.filter((b) => b.bottom < 1.735 && b.top > 0.02 && !(b.step && b.top < 0.265))
  const id = (x: number, z: number) => z * N + x
  const coord = (n: number) => (n + 0.5) * stride - 12
  const pos = (x: number) => Math.max(0, Math.min(N - 1, Math.floor((12 + x) / stride)))
  const edges: number[][] = Array.from({ length: 4 }, () => [])
  const counts: Record<number, number> = {}
  let largest = 0,
    regions = 0
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = coord(i),
        z = coord(j)
      if (passable.some((ob) => intersects(ob, x, z, RADIUS + 0.015))) grid[id(i, j)] = -1
    }
  for (let idx = 0; idx < grid.length; idx++)
    if (!grid[idx]) {
      const list = [idx]
      let size = 0
      regions++
      grid[idx] = regions
      while (list.length) {
        const a = list.pop()!,
          i = a % N,
          j = Math.floor(a / N)
        size++
        if (i === 0) edges[0].push(regions)
        if (i === N - 1) edges[1].push(regions)
        if (j === 0) edges[2].push(regions)
        if (j === N - 1) edges[3].push(regions)
        for (const b of [
          j > 0 ? a - N : -1,
          j < N - 1 ? a + N : -1,
          i > 0 ? a - 1 : -1,
          i < N - 1 ? a + 1 : -1,
        ]) {
          if (b < 0 || grid[b]) continue
          list.push(b)
          grid[b] = regions
        }
      }
      counts[regions] = size
      if (!largest || counts[largest] < size) largest = regions
    }
  const blocked = edges.filter((e) => !e.includes(largest)).length
  let separated = 0
  for (const e of edges) separated += e.filter((i) => i !== largest).length
  let targets = 0
  for (const p of [...r.tapes, ...r.phones, ...r.lifts]) {
    let possible = false
    const nearest = Math.floor(1.7 / stride)
    for (let i = -nearest; i <= nearest; i++)
      for (let j = -nearest; j <= nearest; j++) {
        if (grid[id(pos(p.x) + i, pos(p.z) + j)] === largest && Math.hypot(i, j) * stride < 1.7)
          possible = true
      }
    if (!possible) targets++
  }
  if (print)
    for (let j = 0; j < N; j += 2)
      console.log(
        Array.from(grid.subarray(j * N, (j + 1) * N), (v) =>
          v === -1 ? '#' : v === largest ? ' ' : String(v % 10),
        ).join(''),
      )
  return { blocked, separated, targets, total: counts[largest] * stride * stride }
}
if (process.argv[1]?.endsWith('routes.ts')) {
  const ids = process.argv.slice(2)
  let area = 0
  for (const id of ids.length ? ids : catalog.slice(1)) {
    const r = generate(id)
    const result = routes(r, !!ids.length)
    area += result.total
    if (result.blocked || result.separated || result.targets || ids.length) console.log(id, result)
  }
  console.log('Area along primary routes', area, 'm²')
}
