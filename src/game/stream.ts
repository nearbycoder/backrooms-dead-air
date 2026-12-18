import { CAR } from '../world/lift'
import { landmarkAt } from '../world/sites'
import type { Decorations } from '../engine/objects'
import type { Plate } from '../engine/plate'
import { type Engine } from '../engine/renderer'
import { Atlas, cell, key, makeSection, type Section } from '../world/atlas'
import { SIZE, HALF } from '../world/room'
import { Physics } from './physics'
export class Stream {
  atlas: Atlas
  physics: Physics
  wanted = new Set<string>()
  pending = new Map<string, Promise<unknown>>()
  queue: Section[] = []
  lastX = Infinity
  lastZ = Infinity
  lastLevel = -1
  private generation = 0
  stagedHall?: Plate
  private fetchingHall = false
  private retries = new Map<string, { s: Section; at: number; attempt: number }>()
  blocked?: string
  waiting = 0
  // Check the actual collision-resolved destination before crediting a stride.
  ready = (x: number, z: number) => {
    if (this.physics.inStore || this.physics.outside || this.physics.car) return true
    const k = key(cell(x), cell(z))
    if (this.engine.plates.has(k)) return true
    this.blocked = k
    if (!this.pending.has(k) && !this.retries.has(k)) {
      const index = this.queue.findIndex((s) => s.key === k)
      if (index > 0) this.queue.unshift(...this.queue.splice(index, 1))
      else if (index < 0) this.lastX = Infinity
    }
    return false
  }
  private background(s: Section) {
    const epoch = this.generation
    return this.ensure(s).catch(() => {
      if (epoch !== this.generation || !this.wanted.has(s.key)) return
      const attempt = 1 + (this.retries.get(s.key)?.attempt ?? 0)
      const at = performance.now() + Math.min(12000, 950 * 2 ** Math.min(4, attempt - 1))
      this.retries.set(s.key, { s, at, attempt })
    })
  }
  constructor(
    public engine: Engine,
    seed: number,
    public onLoad?: (s: Section, deco?: Decorations) => void,
    public onUnload?: (key: string) => void,
  ) {
    this.atlas = new Atlas(seed)
    this.physics = new Physics(this.atlas)
  }
  reset() {
    this.generation++
    this.retries.clear()
    this.blocked = undefined
    this.waiting = 0
    this.lastX = this.lastZ = Infinity
    this.queue = []
    this.wanted.clear()
    this.pending.clear()
    for (const k of this.engine.plates.keys()) this.onUnload?.(k)
    if (this.stagedHall) this.engine.release(this.stagedHall)
    this.stagedHall = undefined
    this.physics.entrance = undefined
    this.fetchingHall = false
    this.engine.clear()
    this.physics.outside = this.physics.car = undefined
  }
  arrive(plate: Plate, away: boolean, staged?: Map<Plate, Decorations>) {
    this.reset()
    this.physics.inStore = false
    const section = plate.place as Section
    if (away) this.physics.outside = section
    if (section.room.id === CAR) this.physics.car = section
    for (const part of staged?.keys() ?? [plate]) {
      this.wanted.add(part.place.key)
      this.engine.attach(part)
      this.onLoad?.(part.place as Section, staged?.get(part))
    }
    this.engine.use(section.key)
    this.engine.trimCache()
  }
  shopFloor() {
    const shop = this.atlas.store
    return makeSection(shop.room, 0, 1, 0, shop.seed)
  }
  async shop() {
    this.reset()
    const now = this.generation
    this.physics.inStore = true
    const shop = this.shopFloor()
    this.physics.entrance = { shop, hall: this.atlas.at(0, 0) }
    await this.engine.insert(shop, () => now === this.generation)
    if (now !== this.generation) return
    this.engine.use('store')
  }
  async preload() {
    if (this.stagedHall || this.fetchingHall || !this.physics.entrance) return
    this.fetchingHall = true
    const generation = this.generation
    try {
      const plate = await this.engine.prepare(
        this.physics.entrance.hall,
        () => generation === this.generation,
      )
      if (generation !== this.generation) {
        if (plate) this.engine.release(plate)
        return
      }
      this.stagedHall = plate
    } finally {
      if (generation === this.generation) this.fetchingHall = false
    }
  }
  openDoor() {
    const plate = this.stagedHall!
    this.stagedHall = undefined
    plate.panel!.visible = false
    this.engine.attach(plate)
    this.wanted.add(plate.place.key)
    this.onLoad?.(plate.place as Section)
    for (const [x, z] of [
      [0, -1],
      [1, 0],
      [-1, 0],
    ]) {
      const s = this.atlas.at(x, z)
      this.wanted.add(s.key)
      void this.background(s)
    }
  }
  // Take the southern cell back from the maze while it is invisible behind
  // the shut panel. Retain the actual first hall and the rooms in sight.
  reopen(plate: Plate) {
    this.generation++
    this.pending.clear()
    this.queue = []
    this.retries.clear()
    this.lastX = this.lastZ = Infinity
    for (const [k, p] of this.engine.plates) {
      if (p.place.z <= 0) continue
      this.onUnload?.(k)
      this.engine.remove(k)
    }
    const hall = this.atlas.at(0, 0)
    this.physics.entrance = { shop: plate.place as Section, hall }
    this.physics.inStore = true
    this.engine.plates.get(hall.key)!.panel!.visible = false
    this.engine.attach(plate)
  }
  latchShop() {
    for (const k of this.engine.plates.keys()) {
      if (k === 'store') continue
      this.onUnload?.(k)
      this.engine.remove(k)
    }
    this.engine.use('store')
    this.engine.trimCache()
  }
  latchDoor() {
    const hall = this.physics.entrance!.hall
    this.engine.plates.get(hall.key)!.panel!.visible = true
    this.engine.use(hall.key)
    this.engine.remove('store')
    this.physics.inStore = false
    this.physics.entrance = undefined
  }
  async enter(x = 0, z = 0) {
    this.reset()
    this.physics.inStore = false
    const now = this.generation
    const sx = cell(x),
      sz = cell(z)
    const group = [this.atlas.at(sx, sz)]
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) if (i || j) group.push(this.atlas.at(sx + i, sz + j))
    group.forEach((s) => this.wanted.add(s.key))
    // A distant neighbor with a slow download shouldn't strand a saved run
    // or prevent a player from stepping through the stockroom door.
    const root = this.ensure(group[0])
    const nearby = Promise.all(group.slice(1).map((s) => this.background(s)))
    await root
    await Promise.race([nearby, new Promise((resolve) => setTimeout(resolve, 440))])
    if (now !== this.generation) return
    this.engine.use(group[0].key)
    this.update(x, z)
  }
  ensure(section: Section) {
    const k = section.key
    if (this.engine.plates.has(k)) return Promise.resolve()
    const current = this.pending.get(k)
    if (current) return current
    const now = this.generation
    const promise = this.engine
      .insert(section, () => now === this.generation && this.wanted.has(k))
      .then((p) => {
        if (now !== this.generation) return
        this.retries.delete(k)
        if (p) this.onLoad?.(section)
      })
      .finally(() => {
        if (now === this.generation) this.pending.delete(k)
      })
    this.pending.set(k, promise)
    return promise
  }
  update(x: number, z: number) {
    if (this.physics.inStore || this.physics.outside || this.physics.car) return
    const sx = cell(x),
      sz = cell(z)
    const curr = key(sx, sz)
    if (this.engine.active?.place.key !== curr) this.engine.use(curr)
    if (
      cell(this.lastX) !== sx ||
      cell(this.lastZ) !== sz ||
      Math.hypot(x - this.lastX, z - this.lastZ) > 2 ||
      this.lastLevel !== this.engine.level
    ) {
      this.lastX = x
      this.lastZ = z
      this.lastLevel = this.engine.level
      const wanted = new Set<string>(),
        radius = this.engine.q.distance + 3
      const list: { d: number; s: Section }[] = []
      const landmark = landmarkAt(this.atlas.seed, sx, sz)
      if (landmark) {
        for (let i = landmark.u - 1; i <= landmark.u + 1; i++)
          for (let j = landmark.v - 1; j <= landmark.v + 1; j++) {
            const k = key(i, j)
            wanted.add(k)
            if (!this.engine.plates.has(k))
              list.push({ d: Math.hypot(x - i * SIZE, z - j * SIZE) - 15, s: this.atlas.at(i, j) })
          }
      }
      for (let i = cell(x - radius); i <= cell(x + radius); i++)
        for (let j = cell(z - radius); j <= cell(z + radius); j++) {
          const d = Math.hypot(
            Math.max(0, Math.abs(x - i * SIZE) - HALF),
            Math.max(0, Math.abs(z - j * SIZE) - HALF),
          )
          if (d > radius || wanted.has(key(i, j))) continue
          wanted.add(key(i, j))
          if (!this.engine.plates.has(key(i, j))) list.push({ d, s: this.atlas.at(i, j) })
        }
      this.wanted = wanted
      for (const k of this.retries.keys()) if (!wanted.has(k)) this.retries.delete(k)
      this.queue = list
        .filter(({ s }) => !this.retries.has(s.key) && !this.pending.has(s.key))
        .sort((a, b) => a.d - b.d)
        .map((v) => v.s)
      for (const [k, p] of this.engine.plates)
        if (!wanted.has(k) && p !== this.engine.active) {
          this.onUnload?.(k)
          this.engine.remove(k)
        }
      this.engine.trimCache()
      this.atlas.prune(sx, sz)
    }
    if (this.pending.size >= 2) return
    if (this.retries.size) {
      const time = performance.now()
      for (const [k, { s, at }] of this.retries) {
        if (time >= at && !this.pending.has(k)) {
          void this.background(s)
          return
        }
      }
    }
    if (this.queue.length) void this.background(this.queue.shift()!)
  }
}
