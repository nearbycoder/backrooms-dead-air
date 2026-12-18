import { writeFileSync } from 'node:fs'
import { wings } from '../src/world/annex/library'
import { structure, plans } from '../src/world/annex/plans'
import { dress } from '../src/world/annex/dress'
import { floorprint, Floorplans } from './floorprints'
import { routes } from './routes'
import { Physics } from '../src/game/physics'
import { Atlas, makeSection } from '../src/world/atlas'
import { beside } from '../src/game/records'
import type { Room } from '../src/world/room'
import { turn } from '../src/world/math'

const atlas = new Atlas(87),
  phys = new Physics(atlas)
phys.inStore = false
const counts = new Map<string, number>()
const selected = new Floorplans()
const salts: number[] = []
const totals = {
  steps: 0,
  landings: 0,
  tapes: 0,
  phones: 0,
  lifts: 0,
  lamps: 0,
  models: 0,
  water: 0,
  pits: 0,
}
function valid(r: Room) {
  if (r.rects.some((f) => ![...f.u, ...f.v, ...f.p].every(Number.isFinite))) return 'dimensions'
  if (!r.lamps.length && !r.spec.sun && r.spec.zone !== 'night') return 'lighting'
  const { blocked, separated, targets, total } = routes(r)
  if (blocked || separated || targets || total < 209) return 'routes'
  const s = makeSection(r, 0, 0, 0, 42)
  atlas.sections.set(s.key, s)
  for (const target of [...r.tapes, ...r.phones, ...r.lifts]) {
    const p = beside(target, 1.15)
    if (!phys.free(p.x, p.z, 0) || phys.floor(p.x, p.z, 0) !== 0) return 'approach'
    const hit = phys.ray([p.x, 1.6, p.z], [target.x, target.y + 0.052, target.z])
    if (hit < Math.hypot(1.15, target.y - 1.6) - 0.29) return 'interaction'
    if (r.lifts.length) {
      const q = beside(target)
      if (!phys.free(q.x, q.z, 0) || phys.floor(q.x, q.z, 0) !== 0) return 'elevator'
    }
  }
  for (const { x, z, y, rise, a, length } of r.stairs) {
    const [dx, dz] = turn(0, -1, a)
    const p = { x: x - 0.365 * dx, y, z: z - 0.365 * dz }
    const n = Math.ceil((length + 0.313) / 0.046)
    if (!phys.free(p.x, p.z, y)) return 'stairs'
    for (let i = 0; i < n; i++) phys.move(p, dx * 0.046, dz * 0.046)
    if (Math.abs(p.y - y - rise) > 0.08) return 'ascent'
    for (let i = 0; i < n; i++) phys.move(p, -dx * 0.046, -dz * 0.046)
    if (Math.abs(p.y - y) > 0.09) return 'descent'
  }
  return ''
}
for (let index = 0; index < wings.length; index++) {
  let salt = 0
  for (; ; salt++) {
    if (salt > 500)
      throw new Error(
        'Cannot find a suitable layout for ' +
          wings[index] +
          ' (' +
          plans[index % 32].name +
          ') ' +
          JSON.stringify(Object.fromEntries(counts)),
      )
    const build = structure(index, salt)
    const outside = build.r.solids.some(
      (v) =>
        Math.abs(v.x) + v.sx * Math.abs(v.c) + v.sz * Math.abs(v.s) > 10.47 ||
        Math.abs(v.z) + v.sz * Math.abs(v.c) + v.sx * Math.abs(v.s) > 10.47,
    )
    const f = floorprint(build.r)
    const fail = outside ? 'bounds' : selected.compare(f) ? 'repeat' : valid(dress(build))
    if (fail) {
      counts.set(fail, 1 + (counts.get(fail) ?? 0))
      continue
    }
    selected.accept(f)
    const r = build.r
    totals.steps += r.stairs.length
    totals.landings += r.perches.length
    totals.tapes += r.tapes.length
    totals.phones += r.phones.length
    totals.lifts += r.lifts.length
    totals.lamps += r.lamps.length
    totals.models += r.models.length
    totals.water += r.waterSurfaces.length
    totals.pits += r.pits.length
    break
  }
  salts.push(salt)
  if (salts.length % 256 === 0) console.log('Accepted', salts.length, 'retries', Object.fromEntries(counts))
}
console.log('Total distinct designs', selected.coarse.size, totals)
writeFileSync('src/world/annex/variants.json', JSON.stringify(salts) + '\n')
