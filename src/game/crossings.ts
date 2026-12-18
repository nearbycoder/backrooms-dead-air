import { type Session } from './session'
import { Doorway } from '../engine/doorway'
import { type Passage, crossPlane, places, relative } from '../world/outside/destinations'
import { type Section, cell, makeSection } from '../world/atlas'
import { clamp, smooth, turn, hash } from '../world/math'
import { $ } from '../ui/config'
import { passages } from '../world/gates'
import type { Plate } from '../engine/plate'

async function getAway(id: string, seed: number) {
  const { buildDestination } = await import('../world/outside/catalog')
  return makeSection(buildDestination(id), 0, 0, 0, hash(seed, 1047))
}
type Shift = { t: number; from: Passage; arrival: boolean; waited: number }
export class Crossings {
  returnDoor?: Passage
  view?: Doorway
  preparing = false
  failedAt = -20
  trip?: Shift
  cooldown = 0
  seen = new Set<string>()
  photos = new Set<string>()
  constructor(public g: Session) {}
  clear() {
    this.close()
    this.seen.clear()
    this.photos.clear()
    this.trip = this.returnDoor = undefined
    this.failedAt = -20
    this.cooldown = 0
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
  private async stagePassages(view: Doorway, root: Plate, center: Section, door: Passage) {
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
  check(fromX: number, fromZ: number) {
    const { g } = this
    const door = g.current.door,
      p = g.player
    if (this.view && door !== this.view.door) this.close()
    if (!door) return false
    if (!this.view) this.view = new Doorway(g.engine, door)
    const distance = Math.hypot(p.x - door.x, p.z - door.z)
    if (distance < 18 && !this.view.dest && !this.preparing && g.time - this.failedAt > 4)
      void this.stage(this.view)
    if (g.time < this.cooldown || distance > 1.53 || !crossPlane(door, fromX, fromZ, p.x, p.z, p.y))
      return false
    g.incidents.interrupt()
    this.trip = { t: 0, from: door, arrival: false, waited: 0 }
    g.sound.one('noise', 3231, 83, 0.164, 0.269, 0, 0, 1, 0.016)
    g.sound.one('sine', 94, 28, 0.134, 0.55)
    g.exploration.active = undefined
    $('usePrompt').hidden = $('signal').hidden = true
    document.querySelector('[data-pad=use]')?.classList.remove('active')
    return true
  }
  transit(dt: number) {
    const { g, view, trip: f } = this
    if (!view || !f) return
    f.t += dt
    if (!f.arrival) {
      const t = Math.min(1, f.t / 0.114)
      g.fx.glitch = g.prefs.flashes ? 0.34 * t : 0.014
      g.fx.fade = smooth(t) * 0.937
      if (t < 1) return
      if (!view.dest || !view.link) {
        f.waited += dt
        if (f.waited > 0.35 && f.waited < 0.54) g.message('Finding the signal…', 9)
        if (!this.preparing || f.waited > 12) {
          // A failed fetch leaves the player on the original side.
          const [dx, dz] = turn(0, 1.083, f.from.a)
          g.player.x = f.from.x + dx
          g.player.z = f.from.z + dz
          g.player.vx = g.player.vz = 0
          g.message('Signal lost. Walk through again to retry.', 3.45)
          this.close()
          this.trip = undefined
          this.cooldown = g.time + 1.1
          g.fx.fade = g.fx.glitch = 0
        }
        return
      }
      const plate = view.dest
      view.pane.visible = false
      this.land(plate, f.from, view.link, view)
      f.arrival = true
      f.t = 0
      return
    }
    g.fx.glitch = (g.prefs.flashes ? 0.271 : 0) * (1 - smooth(f.t / 0.226))
    g.fx.fade = 0.937 * (1 - smooth(f.t / 0.233))
    if (f.t >= 0.233) {
      this.trip = undefined
      this.close()
      g.nextSave = 0
    }
  }
  private land(plate: Plate, from: Passage, to: Passage, view: Doorway) {
    const g = this.g,
      p = g.player
    const arrival = !this.returnDoor
    const [lateral] = relative(from, p.x, p.z)
    const [dx, dz] = turn(-clamp(lateral, -0.614, 0.614), 0.904, to.a)
    const angle = to.a + Math.PI - from.a
    const [vx, vz] = turn(p.vx, p.vz, angle)
    this.returnDoor = arrival ? from : undefined
    if (arrival) this.seen.add(from.id)
    g.hunt.evade()
    g.stream.arrive(plate, arrival, view.detach())
    Object.assign(p, { x: to.x + dx, z: to.z + dz, y: 0, rise: 0, yaw: p.yaw + angle, vx, vz })
    if (!arrival) g.stream.update(p.x, p.z)
    this.cooldown = g.time + 0.46
    p.apply(g.engine.camera, g.time, g.prefs)
    g.fx.torch = p.torch
    g.exploration.scan()
    g.location = g.current.room.spec.name
    g.message(arrival ? places.get(to.id)!.title : g.location, 3.19)
    g.caption(arrival ? 'The fluorescent hum cuts out.' : 'The buzzing comes back.', 2.39)
    g.lastMix = -1
  }
}
