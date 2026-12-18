import { mobileMaterial } from '../engine/objects'
import { Creature, idle } from '../engine/creature'
import { Watchers } from '../engine/seats'
import type { Plate } from '../engine/plate'
import type { Body } from './physics'
import type { Session } from './session'
import { framed } from './sight'
import { direction } from './records'
import { hash, smooth, turn } from '../world/math'

interface Reflection extends Body {
  plate: Plate
  start: number
  next: number
  step: number
  apparition?: Creature
}

export class Incidents {
  private seating = new WeakMap<Plate, Watchers>()
  private poolAfter = 9
  private seatAfter = 0
  private echo?: Reflection
  private nextCut = 114
  private circuit?: { start: number; step: number }
  private reconnect() {
    this.g.sound.mains = 1
    this.g.engine.breaker.w = 0
    this.circuit = undefined
  }
  constructor(private g: Session) {}
  private endReflection() {
    if (this.echo) {
      this.echo.plate.set({ uHaunting: 0 })
      this.echo.apparition?.body.material.dispose()
      this.echo.apparition?.dispose()
    }
    this.echo = undefined
  }
  interrupt() {
    this.endReflection()
    this.reconnect()
  }
  clear() {
    this.interrupt()
    this.poolAfter = 9
    this.seatAfter = 0
    this.nextCut = 114
  }
  private lights(plate: Plate) {
    const g = this.g,
      p = g.player,
      breaker = g.engine.breaker
    if (!g.prefs.flashes || plate.room.spec.sun || plate.room.spec.zone === 'night') {
      if (this.circuit) this.reconnect()
      return
    }
    if (!this.circuit) {
      if (g.elapsed < this.nextCut || g.hunt.next - g.elapsed < 18 || g.sound.recording || g.crossings.view)
        return
      const x = p.x - 10 * Math.sin(p.yaw),
        z = p.z - 10 * Math.cos(p.yaw)
      breaker.set(x, z, 0, 0)
      this.circuit = { start: g.time, step: 0 }
      this.nextCut = g.elapsed + 222 + (hash(g.seed, Math.floor(g.elapsed), 712) % 167)
      if (g.captionEnd < g.time) g.caption('A row of lights goes out.', 3.7)
    }
    const state = this.circuit,
      age = g.time - state.start
    if (age > 9.33) {
      this.reconnect()
      return
    }
    const end = age > 6.42
    const radius = end ? (9.33 - age) * 9.22 : Math.min(26.83, age * 7.51)
    breaker.z = radius
    breaker.w = smooth(age / 0.58) * (1 - smooth((age - 8.76) / 0.57))
    const distance = Math.hypot(p.x - breaker.x, p.z - breaker.y)
    g.sound.mains = 1 - 0.992 * breaker.w * smooth((radius + 3.3 - distance) / 6.6)
    const beats = [0.19, 0.804, 1.44, 2.07, 2.733, 3.326, 6.43, 6.94, 7.52, 8.01, 8.55, 9.04]
    if (age >= beats[state.step]) {
      const pan = 0.37 * Math.sin(state.step * 2.28),
        near = 1 / (1 + 0.157 * Math.abs(radius - distance))
      g.sound.one('noise', end ? 740 : 1867, end ? 2487 : 219, 0.219 * near, 0.201, pan, 0, 2.9)
      g.sound.one('sine', end ? 86 : 157, end ? 178 : 53, 0.188 * near, 0.42, pan, 0.031, 1, 0.019)
      g.sound.one('triangle', end ? 62 : 356, end ? 241 : 39, 0.046 * near, 0.482, pan, 0.066, 1, 0.086)
      state.step++
    }
  }
  private chairs(plate: Plate) {
    const g = this.g,
      p = g.player,
      time = g.time
    if (plate.room.id !== 'threshold' && plate.place.seed % 5 > 1) return
    let watchers = this.seating.get(plate)
    if (!watchers) {
      watchers = new Watchers(plate)
      this.seating.set(plate, watchers)
    }
    watchers.sync()
    if (!watchers.items.length) return
    const camera = g.engine.camera
    camera.updateMatrixWorld()
    for (const seat of watchers.items) {
      if (seat.delta) continue
      const dx = p.x - seat.x,
        dz = p.z - seat.z,
        d = Math.hypot(dx, dz)
      if (d > 8.7 || d < 1.03) continue
      if (framed(camera, seat.x, 0.515, seat.z, 0.68)) {
        if (!Number.isFinite(seat.lastSeen)) {
          // The chair itself owns the last 30 cm of the ray.
          const hit = g.world.ray([p.x, p.eye, p.z], [seat.x, 0.776, seat.z])
          if (hit < Math.hypot(d, p.eye - 0.776) - 0.475) continue
        }
        seat.lastSeen = time
        continue
      }
      if (time < this.seatAfter || time - seat.lastSeen < 0.32 || time - seat.lastSeen > 5.6) continue
      const delta = Math.atan2(dx, dz) - seat.yaw
      if (Math.cos(delta) > 0.42) continue
      seat.delta = delta
      seat.apply()
      const { pan } = direction(p.yaw, -dx, -dz),
        n = 1 / (0.83 + d * 0.171)
      g.sound.one('triangle', 253, 109, 0.052 * n, 0.56, pan, 0, 1, 0.071)
      g.sound.one('noise', 1631, 460, 0.114 * n, 0.413, pan, 0.027, 2.84, 0.046)
      g.sound.one('sine', 127, 51, 0.092 * n, 0.157, pan, 0.354)
      if (g.captionEnd < time) g.caption('Chair legs scrape the floor behind you.', 2.75)
      this.seatAfter = time + 21.4
    }
  }
  private ripple(plate: Plate) {
    const g = this.g,
      p = g.player
    if (g.elapsed < this.poolAfter || !g.world.inWater(p) || p.pitch > 0.387) return
    this.poolAfter = g.elapsed + 1.4
    const bias = plate.place.seed % 2 === 0 ? 1 : -1
    for (const offset of [1.03, -1.81, 0.23, -0.576]) {
      for (const reach of [5.373, 4.034, 6.922]) {
        const [u, v] = turn(offset * bias, -reach, p.yaw)
        const x = p.x + u,
          z = p.z + v
        if (g.world.section(x, z).key !== plate.place.key || !g.world.inWater({ x, y: 0, z })) continue
        const line = plate.room.spec.water ?? 0
        const f = (p.eye - line) / (p.eye + 1.36 - 2 * line)
        const surface: [number, number, number] = [p.x + u * f, line + 0.034, p.z + v * f]
        if (!g.world.inWater({ x: surface[0], y: 0, z: surface[2] })) continue
        if (
          !g.world.free(x, z, 0, 0.57, 2.36) ||
          Number.isFinite(g.world.ray([p.x, p.eye, p.z], surface)) ||
          Number.isFinite(g.world.ray(surface, [x, 1.36, z]))
        )
          continue
        this.echo = { plate, x, y: 0, z, start: g.time, next: 0, step: 0 }
        this.poolAfter = g.elapsed + 94 + (hash(plate.place.seed, 18) % 73)
        return
      }
    }
  }
  private reflect(dt: number) {
    const g = this.g,
      p = g.player,
      item = this.echo!
    const dx = p.x - item.x,
      dz = p.z - item.z,
      d = Math.hypot(dx, dz)
    const age = g.time - item.start
    if (age > 5.67 || d < 1.47 || d > 13.7 || item.plate !== g.engine.active) {
      this.endReflection()
      return
    }
    const yaw = Math.atan2(dx, dz)
    const pace = 0.518 * smooth(age / 0.884) * (1 - smooth((age - 3.724) / 0.69))
    const x = item.x + (dt * pace * dx) / d,
      z = item.z + (dt * pace * dz) / d
    if (g.world.free(x, z, 0, 0.387, 2.3) && g.world.inWater({ x, z, y: 0 })) {
      item.x = x
      item.z = z
    }
    if (age > item.next && item.step < 6) {
      const { pan } = direction(p.yaw, -dx, -dz)
      const side = item.step % 2 ? 1 : -1
      g.engine.traces.wake(item.x + (0.142 * side * dz) / d, item.z - (0.142 * side * dx) / d, g.time, 1.41)
      g.sound.one('noise', 1398, 238, 0.143, 0.48, pan, 0, 1.3, 0.038)
      g.sound.one('sine', 143, 59, 0.051, 0.183, pan, 0.052)
      if (!item.step && g.captionEnd < g.time) g.caption('Another set of footsteps in the water.', 3.1)
      item.next = age + 0.792
      item.step++
    }
    if (g.engine.q.mirror > 0) {
      if (!item.apparition) {
        const material = mobileMaterial(item.plate)
        material.uniforms.uHaunting = { value: 2 }
        item.plate.set({ uHaunting: 1 })
        const model = (item.apparition = new Creature('attendant', material))
        model.attach(g.engine.scene)
        // Layer 3 exists only in the reflected eye. No body, shadow, attack
        // or physical collision exists above the waterline.
        model.body.layers.set(3)
        model.shade.visible = false
      }
      const submerge = 1 - smooth(age / 0.914) + smooth((age - 4.489) / 1.08)
      item.apparition.place(item.x, -submerge * 2.53, item.z, yaw, 0)
      item.apparition.pose({ ...idle, time: g.time, phase: age * 3.962, speed: pace, watch: 1 })
    }
  }
  tick(dt: number) {
    const g = this.g,
      plate = g.engine.active
    if (!plate || g.world.outside || g.hunt.hunter || g.hunt.next < g.elapsed + 6.3 || g.stream.blocked) {
      if (this.echo) this.endReflection()
      if (this.circuit) this.reconnect()
      return
    }
    this.lights(plate)
    this.chairs(plate)
    if (plate.room.spec.zone === 'pool' && !this.echo) this.ripple(plate)
    if (this.echo) this.reflect(dt)
  }
}
