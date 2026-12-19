import { type Session } from './session'
import { Doorway } from '../engine/doorway'
import { type Passage, crossPlane, places, throughDoor } from '../world/outside/destinations'
import { type Section, cell, makeSection } from '../world/atlas'
import { turn, hash } from '../world/math'
import { $ } from '../ui/config'
import { passages } from '../world/gates'
import { CAR } from '../world/lift'
import type { Plate } from '../engine/plate'

async function getAway(id: string, seed: number) {
  const { buildDestination } = await import('../world/outside/catalog')
  return makeSection(buildDestination(id), 0, 0, 0, hash(seed, 1047))
}
export class Crossings {
  returnDoor?: Passage
  view?: Doorway
  preparing = false
  failedAt = -20
  seen = new Set<string>()
  photos = new Set<string>()
  constructor(public g: Session) {}
  clear() {
    this.close()
    this.seen.clear()
    this.photos.clear()
    this.returnDoor = undefined
    this.failedAt = -20
  }
  close() {
    this.view?.dispose()
    this.view = undefined
    this.preparing = false
  }
  async restore(door: Passage) {
    this.returnDoor = door
    const g = this.g,
      epoch = g.epoch
    const section = await getAway(door.id, g.seed)
    if (epoch !== g.epoch) return
    const dst = await g.engine.prepare(section, () => epoch === g.epoch)
    if (dst) g.stream.arrive(dst, true)
  }
  async stage(view: Doorway) {
    const { g, returnDoor: back } = this
    const id = view.door.id
    this.preparing = true
    try {
      const target = back ? g.stream.atlas.at(cell(back.x), cell(back.z)) : await getAway(id, g.seed)
      if (view.disposed || !target.door) return
      const plate = await g.engine.prepare(target, () => !view.disposed)
      if (!plate) return
      if (view.disposed) {
        g.engine.release(plate)
        return
      }
      view.link = target.door
      view.join(plate, back ? g.tapes : this.photos, g.reels)
      if (back) void this.stagePassages(view, plate, target, back)
    } catch (err) {
      if (!view.disposed) {
        this.failedAt = g.time
        console.warn('Destination not ready', id, err)
      }
    } finally {
      if (!view.disposed) this.preparing = false
    }
  }
  async stagePassages(view: Doorway, root: Plate, center: Section, door: Passage) {
    const { g } = this
    const dx = Math.round(Math.sin(door.a)),
      dz = Math.round(Math.cos(door.a))
    const current = () => !view.disposed && view.dest === root
    const budget = g.engine.level < 2 ? 1 : 3
    // Pull in the room straight through the door first. A slow or missing
    // neighbor must never prevent the player from returning to the maze.
    for (const [u, v] of [
      [dx, dz],
      [-dz, dx],
      [dz, -dx],
    ]) {
      if (!current() || view.layers.size > budget) return
      const x = center.x + u,
        z = center.z + v
      if (!passages(g.seed, center.x, center.z, x, z)) continue
      try {
        const part = await g.engine.prepare(g.stream.atlas.at(x, z), current)
        if (!part) return
        if (!current()) {
          g.engine.release(part)
          return
        }
        view.join(part, g.tapes, g.reels)
      } catch {
        // The regular stream will retry after landing.
      }
    }
  }
  private opening(door: Passage | undefined, near: boolean) {
    if (this.view && door !== this.view.door) this.close()
    if (!door) return
    const view = (this.view ??= new Doorway(this.g.engine, door))
    if (near && !view.dest && !this.preparing && this.g.time - this.failedAt > 4) void this.stage(view)
    return view
  }
  landing(car: Doorway) {
    const room = car.dest!.place as Section
    const gate = this.opening(room.door, true)
    if (gate) car.showThrough(gate)
  }
  check(fromX: number, fromZ: number) {
    const { g } = this
    const door = g.current.door,
      p = g.player
    const distance = door ? Math.hypot(p.x - door.x, p.z - door.z) : Infinity
    const view = this.opening(door, distance < 18)
    if (!door || !view || distance > 1.53 || !crossPlane(door, fromX, fromZ, p.x, p.z, p.y)) return
    if (!view.dest || !view.link) {
      // Hold at the last safe point only while walking into an unloaded view.
      // Turning, backing away and ordinary input keep working throughout.
      p.x = fromX
      p.z = fromZ
      g.stream.blocked = door.id
      if (!this.preparing) {
        g.message('Signal lost. Retrying the doorway…', 2.7)
        if (g.time - this.failedAt > 1.22) void this.stage(view)
      }
      return
    }
    g.incidents.interrupt()
    g.exploration.active = undefined
    $('usePrompt').hidden = true
    document.querySelector('[data-pad=use]')?.classList.remove('active')
    if (g.lift.active) g.lift.clear()
    this.land(view)
  }
  private land(view: Doorway) {
    const g = this.g,
      from = view.door
    const arrival = !this.returnDoor
    this.returnDoor = arrival ? from : undefined
    if (arrival) this.seen.add(from.id)
    g.hunt.evade()
    this.view = exchange(g, view, arrival, arrival ? g.tapes : this.photos)
    this.preparing = false
    g.nextSave = 0
    g.exploration.scan()
    g.location = g.current.room.spec.name
    g.message(arrival ? places.get(from.id)!.title : g.location, 3.19)
    g.caption(arrival ? 'The fluorescent hum cuts out.' : 'The buzzing comes back.', 2.39)
    g.lastMix = -1
  }
}

// Promote the exact scene that was visible through a threshold. Keep the
// previous room as the reverse view for the very next frame.
export function exchange(
  g: Session,
  view: Doorway,
  away = false,
  reverseItems: ReadonlySet<string> = g.tapes,
) {
  const p = g.player,
    plate = view.dest!,
    from = view.door,
    to = view.link!
  const { x, z, angle } = throughDoor(from, to, p.x, p.z)
  const [vx, vz] = turn(p.vx, p.vz, angle)
  const origin = g.current
  const source = g.engine.plates.get(origin.key)!
  const decor = g.exploration.decorations.get(origin.key)
  // Preserve both sides in GPU memory for an immediate look back or reversal.
  g.engine.detach(source)
  g.exploration.decorations.delete(origin.key)
  g.exploration.leave(origin.key)
  const ready = view.detach()
  view.dispose()
  g.stream.arrive(plate, away, ready)
  // Preserve the eye offset and stair smoothing in the new vertical frame.
  const dy = to.y - from.y
  p.y += dy
  p.rise += dy
  p.eye += dy
  Object.assign(p, { x, z, yaw: p.yaw + angle, vx, vz })
  const reverse = new Doorway(g.engine, to)
  reverse.link = from
  reverse.join(source, reverseItems, g.reels, decor)
  if (!origin.room.spec.exterior && !g.world.inStore && origin.key !== CAR)
    void g.crossings.stagePassages(reverse, source, origin, from)
  return reverse
}
