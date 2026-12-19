// Search the dressed plans for an unobstructed stage, an approach with
// good depth, and a second way around. Preserve all original passage lanes.
import { mkdirSync, writeFileSync } from 'node:fs'
import { annex } from '../src/world/annex'
import { wings, perDistrict, districts, familyCount } from '../src/world/annex/library'
import { dims } from '../src/world/details'
import { type Room } from '../src/world/room'
import { routes } from './routes'

interface Candidate {
  index: number
  family: number
  x: number
  z: number
  turn: number
  height: number
  space: number
  view: number
  rank: number
}
function audition(r: Room, index: number): Candidate | undefined {
  const low = r.h < 3.43
  if (low) return
  const limit = Math.min(4.38, r.h - 0.49)
  const blocks = r.solids.filter((s) => s.top > 0.16 && s.bottom < limit)
  const gaps = [
    ...r.tapes,
    ...r.phones,
    ...r.lifts,
    ...r.reels,
    ...r.leaks,
    ...r.floats,
    ...r.radios,
    ...r.ports,
  ].map((p) => [p.x, p.z, 1.15])
  for (const m of r.models) {
    if (m.p[1] > limit) continue
    const [w, , d] = dims[m.kind] ?? [0.5, 0.4, 0.4]
    gaps.push([m.p[0], m.p[2], Math.max(0.21, Math.hypot(w * m.scale[0], d * m.scale[2]) * 0.41)])
  }
  // Opaque overhead stairs, handrails, and unblocked decorative structures.
  const boxes = r.pits.map((p) => [p.x, p.z, p.w / 2, p.d / 2])
  for (const f of r.rects) {
    if (!f.trace && !f.map) continue
    const y = (Math.abs(f.u[1]) + Math.abs(f.v[1])) * 0.5
    if (f.p[1] + y < 0.235 || f.p[1] - y > limit) continue
    boxes.push([
      f.p[0],
      f.p[2],
      (Math.abs(f.u[0]) + Math.abs(f.v[0])) * 0.5,
      (Math.abs(f.u[2]) + Math.abs(f.v[2])) * 0.5,
    ])
  }
  for (const t of r.tubes) {
    if (Math.min(t.from[1], t.to[1]) > limit || Math.max(t.from[1], t.to[1]) < 0.234) continue
    const x = (t.from[0] + t.to[0]) * 0.5,
      z = (t.from[2] + t.to[2]) * 0.5
    boxes.push([x, z, Math.abs(t.to[0] - x) + t.r, Math.abs(t.to[2] - z) + t.r])
  }
  function radius(x: number, z: number, required: number) {
    let dist = 11.84 - Math.max(Math.abs(x), Math.abs(z))
    if (dist < required) return 0
    let dd = dist * dist
    for (const b of blocks) {
      const dx = x - b.x,
        dz = z - b.z
      const a = Math.max(0, Math.abs(dx * b.c - dz * b.s) - b.sx),
        c = Math.max(0, Math.abs(dx * b.s + dz * b.c) - b.sz)
      dd = Math.min(dd, a * a + c * c)
      if (dd < required * required) return 0
    }
    for (const p of boxes) {
      const a = Math.max(0, Math.abs(x - p[0]) - p[2]),
        c = Math.max(0, Math.abs(z - p[1]) - p[3])
      dd = Math.min(dd, a * a + c * c)
      if (dd < required * required) return 0
    }
    dist = Math.sqrt(dd)
    for (const p of gaps) {
      dist = Math.min(dist, Math.sqrt((x - p[0]) ** 2 + (z - p[1]) ** 2) - p[2])
      if (dist < required) return 0
    }
    return dist
  }
  const points = []
  for (let j = -12; j <= 12; j++)
    for (let i = -12; i <= 12; i++) {
      const x = i * 0.625,
        z = j * 0.625,
        space = radius(x, z, 2.42)
      if (space > 0) points.push({ x, z, space })
    }
  if (!points.length) return
  points.sort((a, b) => b.space - a.space)
  let best: Candidate | undefined
  for (const { x, z, space } of points.slice(0, 9)) {
    for (let turn = 0; turn < 8; turn++) {
      const angle = (turn * Math.PI) / 4,
        dx = Math.sin(angle),
        dz = Math.cos(angle)
      let view = 1.88,
        wide = 1.52
      for (let d = 2; d <= 7.31; d += 0.37) {
        const distance = radius(x + dx * d, z + dz * d, 0.641)
        if (distance < 0.641) break
        wide = Math.min(distance, wide)
        view = d
      }
      if (view < 4.57) continue
      const rank =
        Math.min(4.22, space) * 1.09 +
        0.82 * wide +
        0.18 * view +
        0.123 * Math.min(6, r.h) -
        0.028 * Math.hypot(x, z)
      if (!best || rank > best.rank)
        best = { index, family: index % familyCount, x, z, turn, height: r.h, space, view, rank }
    }
  }
  if (best) {
    r.block(best.x, best.z, 2.83, 2.83, 0, r.h, (best.turn * Math.PI) / 4)
    const { blocked, separated, targets } = routes(r)
    if (!blocked && !separated && !targets) return best
  }
}
const results: Candidate[] = []
for (let index = 0; index < wings.length; index++) {
  const stage = audition(annex(index), index)
  if (stage) results.push(stage)
}
for (let district = 0; district < districts.length; district++) {
  const group = results.filter((r) => Math.floor(r.index / perDistrict) === district)
  console.log(
    districts[district],
    group.length,
    new Set(group.map((r) => r.family)).size,
    'families',
    group.filter((r) => r.height >= 5.18).length,
    'high',
  )
}
mkdirSync('.work', { recursive: true })
writeFileSync(
  '.work/candidates.json',
  JSON.stringify(
    results.sort((a, b) => b.rank - a.rank),
    null,
    2,
  ),
)

// A different plan family for every entry in each district. Spread
// repeat families over the other seven districts when choosing sites.
const chosen: Candidate[][] = districts.map(() => [])
const familyUses = Array(familyCount).fill(0)
for (let pass = 0; pass < 8; pass++)
  for (let slot = 0; slot < 8; slot++) {
    const district = (slot + 3 * pass) % 8
    const list = chosen[district],
      score = (c: Candidate) => c.rank - Math.sqrt(familyUses[c.family]) * 1.06
    const options = results.filter(
      (c) => Math.floor(c.index / perDistrict) === district && !list.some((s) => s.family === c.family),
    )
    const best = options.sort((a, b) => score(b) - score(a))[0]
    if (!best) throw Error('No space left in ' + districts[district])
    list.push(best)
    familyUses[best.family]++
  }
const table = chosen.flatMap((group, i) => {
  group.sort((a, b) => b.height - a.height)
  console.log(districts[i], group.map((p) => p.index + '@' + p.height.toFixed(1)).join(' '))
  return group.map((p) => [p.index, p.x, p.z, p.turn, Number(p.view.toFixed(2))])
})
console.log('Distinct plan families', familyUses.filter((n) => n > 0).length)
mkdirSync('src/world/channel', { recursive: true })
writeFileSync(
  'src/world/channel/locations.json',
  '[\n' + table.map((p) => '  ' + JSON.stringify(p)).join(',\n') + '\n]\n',
)
