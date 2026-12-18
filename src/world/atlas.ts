import { identify } from './distribution'
import { leaf, storefront } from './stockroom'
export { identify, zoneAt, zones } from './distribution'
import { doorAt, entry, type Passage } from './outside/destinations'
import { thresholdWalls } from './gates'
import { generate } from './catalog'
import { SIZE, worldObstacles, Room, place, type Spot, type Obstacle } from './room'
import { turn, Q } from './math'
import { key } from './grid'
export { cell, key, where } from './grid'
export const storeKey = 'store'
export interface Section {
  key: string
  x: number
  z: number
  turn: number
  seed: number
  room: Room
  links?: Room
  solids: Obstacle[]
  door?: Passage
  panel?: Obstacle
  front?: Obstacle
  tapes: Spot[]
  reels: Spot[]
  phones: Spot[]
  lifts: Spot[]
  radios: Spot[]
  perches: Spot[]
  leaks: Spot[]
  floats: Spot[]
}
export function globalSpot(x: number, z: number, a: number, p: Spot) {
  const [px, pz] = turn(p.x, p.z, a)
  return place(px + x * SIZE, pz + z * SIZE, p.y, p.a + a)
}
export function makeSection(
  room: Room,
  x: number,
  z: number,
  n: number,
  seed: number,
  worldSeed?: number,
): Section {
  const a = n * Q,
    transform = (p: Spot) => globalSpot(x, z, a, p)
  const links = worldSeed === undefined ? undefined : thresholdWalls(worldSeed, x, z, n, room)
  const solids = worldObstacles(room, links, x, z, a)
  const panel = room.id === 'threshold' && x === 0 && z === 0 && n === 0 ? leaf() : undefined
  if (panel) solids.push(panel)
  const front = room.id === 'store' ? storefront(z * SIZE) : undefined
  if (front) solids.push(front)
  const door = room.spec.exterior
    ? entry(room.id)
    : worldSeed !== undefined
      ? doorAt(worldSeed, x, z)
      : undefined
  return {
    key: room.spec.exterior ? room.id : room.id === 'store' ? storeKey : key(x, z),
    door,
    panel,
    front,
    room,
    links,
    x,
    z,
    turn: n,
    seed,
    solids,
    tapes: room.tapes.map(transform),
    reels: room.reels.map(transform),
    phones: room.phones.map(transform),
    lifts: room.lifts.map(transform),
    radios: room.radios.map(transform),
    perches: room.perches.map(transform),
    leaks: room.leaks.map(transform),
    floats: room.floats.map(transform),
  }
}
export class Atlas {
  private shop?: Section
  get store() {
    return (this.shop ??= makeSection(generate('store'), 0, 0, 0, 156))
  }
  rooms = new Map<string, Room>()
  sections = new Map<string, Section>()
  constructor(public seed: number) {}
  template(id: string) {
    let r = this.rooms.get(id)
    if (!r) {
      r = generate(id)
      this.rooms.set(id, r)
    }
    return r
  }
  at(x: number, z: number) {
    const k = key(x, z)
    let sec = this.sections.get(k)
    if (!sec) {
      const { name, turn, seed } = identify(this.seed, x, z)
      sec = makeSection(this.template(name), x, z, turn, seed, this.seed)
      this.sections.set(k, sec)
    }
    return sec
  }
  prune(x: number, z: number) {
    if (this.rooms.size > 40) {
      const keep = new Set(
        [...this.sections.values()]
          .filter((s) => Math.abs(s.x - x) <= 5 && Math.abs(s.z - z) <= 5)
          .map((s) => s.room.id),
      )
      for (const id of this.rooms.keys()) if (!keep.has(id)) this.rooms.delete(id)
    }
    if (this.sections.size > 96)
      for (const [k, r] of this.sections)
        if (Math.abs(r.x - x) > 4 || Math.abs(r.z - z) > 4) this.sections.delete(k)
  }
}
