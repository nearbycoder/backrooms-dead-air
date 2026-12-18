import { PassageGuide } from './receiver'
import { LastReturn } from './ending'
import { places } from '../world/outside/destinations'
import { sites } from '../world/sites'
import * as T from 'three'
import type { Session } from './session'
import { type Section } from '../world/atlas'
import { type V, clamp, smooth, hash } from '../world/math'
import { type Spot } from '../world/room'
import { beside, direction, findDoor, findSignal, findReel, pairLift, records, type Target } from './records'
import { Decorations, marker } from '../engine/objects'
import { $ } from '../ui/config'
type Mark = { p: V; n: V }
const chalk = new T.MeshBasicMaterial({
  color: 0xffefaf,
  side: T.DoubleSide,
  polygonOffset: true,
  polygonOffsetFactor: -1,
})
export class Exploration {
  decorations = new Map<string, Decorations>()
  pairs = new Map<string, string>()
  marks = new Map<string, Mark[]>()
  visibleMarks = new Map<string, T.Mesh[]>()
  target?: Target
  private guide?: PassageGuide
  tracking = false
  beyond = false
  bonus = false
  lastScan = -10
  lastPing = -10
  lastRing = 0
  lastHint = 0
  active?: Target
  ending?: LastReturn
  shifting?: { t: number; dest?: Target; loading: boolean; done: boolean }
  constructor(public g: Session) {}
  clear() {
    this.ending?.dispose()
    this.ending = undefined
    for (const k of this.decorations.keys()) this.leave(k)
    this.pairs.clear()
    this.marks.clear()
    this.tracking = this.bonus = this.beyond = false
    this.shifting = undefined
    this.guide?.clear()
    this.target = this.active = undefined
    this.lastScan = this.lastPing = -10
    this.lastRing = this.lastHint = 0
  }
  enter(s: Section, existing?: Decorations) {
    const plate = this.g.engine.plates.get(s.key)!
    const deco =
      existing ??
      new Decorations(plate, plate.room.postcard ? this.g.crossings.photos : this.g.tapes, this.g.reels)
    this.decorations.set(s.key, deco)
    for (const mark of this.marks.get(s.key) || []) this.showMark(s.key, mark)
  }
  leave(key: string) {
    this.decorations.get(key)?.dispose()
    this.decorations.delete(key)
    for (const mesh of this.visibleMarks.get(key) || []) {
      mesh.geometry.dispose()
      mesh.removeFromParent()
    }
    this.visibleMarks.delete(key)
  }
  showMark(key: string, mark: Mark) {
    const g = this.g,
      plate = g.engine.plates.get(key)
    if (!plate) return
    const list = this.visibleMarks.get(key) || []
    const mesh = new T.Mesh(marker(hash(g.seed, list.length)), chalk)
    const n = new T.Vector3(...mark.n)
    mesh.position.fromArray(mark.p).addScaledVector(n, 0.009)
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), n)
    mesh.layers.set(1)
    g.engine.scene.add(mesh)
    list.push(mesh)
    this.visibleMarks.set(key, list)
  }
  chalk() {
    const g = this.g,
      eye = g.engine.camera
    const ray = new T.Raycaster(eye.position, eye.getWorldDirection(new T.Vector3()), 0, 2.72)
    const visible = [...g.engine.plates.values()].filter(
      (r) => r.scene.visible && (r.room.spec.exterior || r.localCamera.length() < 21),
    )
    const hit = ray.intersectObjects(
      visible.map((p) => p.base),
      false,
    )[0]
    if (!hit?.face) {
      g.message('Move closer to a wall or look at the floor.', 2.24)
      return
    }
    const n = hit.face.normal.transformDirection(hit.object.matrixWorld)
    if (n.dot(ray.ray.direction) > 0) n.multiplyScalar(-1)
    if (n.y < -0.31) {
      g.message('Mark a wall or the floor.', 2.25)
      return
    }
    const mark: Mark = { p: hit.point.toArray(), n: n.toArray() }
    const id = visible.find((p) => p.base === hit.object)!.place.key
    const list = this.marks.get(id) || []
    if (list.length >= 24) {
      g.message('This section is full of marks.', 2.3)
      return
    }
    list.push(mark)
    this.marks.set(id, list)
    this.showMark(id, mark)
    g.sound.one('noise', 4881, 1709, 0.123, 0.241)
    g.sound.one('noise', 4188, 1307, 0.109, 0.273, 0, 0.206)
  }
  tune(bonus: boolean, beyond = false) {
    this.beyond = beyond && this.g.crossings.photos.size < 8
    this.bonus = bonus && this.g.reels.size < 8
    this.tracking = true
    this.scan()
    this.signal()
    document.querySelector('[data-pad=signal]')?.classList.add('active')
  }
  scan() {
    const g = this.g,
      out = g.world.outside
    if (out) {
      const found = g.crossings.photos.has(out.room.id)
      this.target = {
        kind: found ? 'portal' : 'postcard',
        point: found ? out.door! : out.room.postcard!,
        zone: 'store',
        section: out.key,
      }
    } else
      this.target = this.beyond
        ? findDoor(g.seed, g.player, g.crossings.photos)
        : this.bonus
          ? findReel(this.g.seed, this.g.player, this.g.reels)
          : findSignal(this.g.seed, this.g.player, this.g.tapes)
    this.lastScan = this.g.time
  }
  signal() {
    const g = this.g,
      p = g.player
    $('signal').hidden = !this.tracking
    if (!this.tracking) return
    if (g.time - this.lastScan > 7 && (!g.prefs.guide || !this.target)) this.scan()
    if (!this.target) {
      $('sourceName').textContent = 'Searching…'
      $('range').textContent = ''
      $('signal').classList.add('arrived')
      return
    }
    const dx = this.target.point.x - p.x,
      dz = this.target.point.z - p.z
    const vertical = this.target.point.y - p.eye
    const distance = Math.hypot(dx, dz, vertical)
    const aim = g.prefs.guide
      ? (this.guide ??= new PassageGuide()).steer(g.seed, g.current, p, this.target)
      : undefined
    const { pan, angle } = direction(p.yaw, aim ? aim.x - p.x : dx, aim ? aim.z - p.z : dz)
    const bars = Math.round(clamp(1 - distance / 102) * 7)
    const close = !aim && distance < 2.19
    $('signal').classList.toggle('arrived', close)
    $('signal').classList.toggle('guided', !!aim)
    if (!close) $('bearing').style.transform = 'rotate(' + angle.toFixed(3) + 'rad)'
    const subject =
      this.target.kind === 'postcard'
        ? 'Photo'
        : this.target.kind === 'portal'
          ? 'Door'
          : this.target.kind === 'phone'
            ? 'Phone'
            : this.target.kind === 'reel'
              ? 'Reel'
              : 'VHS'
    const level = Math.abs(vertical) > 2.33 ? (vertical > 0 ? ' above' : ' below') : ''
    const text = Math.round(distance) + ' m  ' + '▮'.repeat(bars) + '▯'.repeat(7 - bars)
    if ($('range').textContent !== text) $('range').textContent = text
    if ($('sourceName').textContent !== subject + level) $('sourceName').textContent = subject + level
    if (g.time - this.lastPing > clamp(distance * 0.009 + 0.48, 0.53, 2.32)) {
      const freq = clamp(756 + 186 * (1 - Math.abs(angle)) - 0.44 * distance, 392, 961)
      g.sound.one('sine', freq, freq * 0.98, 0.026, 0.126, pan, 0, 1, 0.017)
      this.lastPing = g.time
    }
  }
  nearby() {
    const g = this.g,
      p = g.player,
      from: V = [p.x, p.eye, p.z]
    let closest = Infinity,
      result: Target | undefined
    for (const s of g.world.around(p.x, p.z, 2.52)) {
      const zone = s.room.spec.zone
      const test = (kind: Target['kind'], pos: Spot) => {
        const dx = pos.x - p.x,
          dz = pos.z - p.z
        const h = Math.hypot(dx, dz)
        if (h > 2.26 || h > closest || Math.abs(pos.y - p.eye) > 1.82) return
        if (h > 0.8 && -dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw) < 0.3 * h) return
        const d = Math.hypot(h, pos.y - p.eye)
        const block = g.world.ray(from, [pos.x, pos.y + 0.052, pos.z])
        if (block < d - 0.29) return
        closest = h
        result = { kind, section: s.key, zone, point: pos }
      }
      if (s.room.postcard && !g.crossings.photos.has(s.room.id)) test('postcard', s.room.postcard)
      if (!g.reels.has(zone)) for (const pos of s.reels) test('reel', pos)
      if (!g.tapes.has(zone)) for (const pos of s.tapes) test('tape', pos)
      for (const pos of s.phones) test('phone', pos)
      for (const pos of s.lifts) test('lift', pos)
    }
    return result
  }
  use(a: 'use' | 'signal' | 'chalk') {
    const g = this.g
    if (this.shifting) return
    if (!g.fallen) {
      g.message('Take the last return through the staff doorway.', 3)
      return
    }
    if (a === 'chalk') {
      this.chalk()
      return
    }
    if (a === 'signal') {
      this.tracking = !this.tracking
      this.scan()
      this.signal()
      g.sound.click()
      document.querySelector('[data-pad=signal]')?.classList.toggle('active', this.tracking)
      return
    }
    const spot = this.nearby()
    if (!spot) {
      g.message(
        g.controls.touch
          ? 'Get closer, or tap the signal button to find a tape.'
          : 'Move closer. Press R to track a signal.',
        2.5,
      )
      return
    }
    if (spot.kind === 'postcard') {
      const site = places.get(g.current.room.id)!
      g.crossings.photos.add(site.id)
      g.nextSave = 0
      g.sound.pickup()
      g.pips = 0.38
      if (g.crossings.photos.size === places.size) this.beyond = false
      g.message(
        'Photograph ' +
          g.crossings.photos.size +
          ' of ' +
          places.size +
          '  ·  ' +
          site.card +
          '\nFollow the signal back to the door.',
        5.3,
      )
      g.caption(site.memory, 8.7)
      this.tracking = true
      this.scan()
      document.querySelector('[data-pad=signal]')?.classList.add('active')
      return
    }
    if (spot.kind === 'reel') {
      const loc = sites.find((t) => t.zone === spot.zone)!
      g.reels.add(spot.zone)
      g.nextSave = 0
      g.sound.pickup()
      g.pips = 0.49
      g.message(
        'Master reel ' +
          g.reels.size +
          ' of 8  ·  ' +
          loc.title +
          '\n' +
          (g.reels.size < 8
            ? 'More signals are hidden in your tape log.'
            : 'The other side of the tape is complete.'),
        5.3,
      )
      this.narrate('reel-' + spot.zone, loc.recording)
      if (g.reels.size === 8) this.bonus = false
      this.scan()
      return
    }
    if (spot.kind === 'tape') {
      const entry = records[spot.zone]
      g.tapes.add(spot.zone)
      g.nextSave = 0
      g.sound.pickup()
      g.pips = 0.47
      $('tally').textContent = g.tapes.size + ' / 8'
      const hint =
        g.tapes.size === 1
          ? g.controls.touch
            ? 'Tap the signal button to track another.'
            : 'Press R to track another signal.'
          : ''
      g.message(
        g.tapes.size === 8
          ? 'Eight tapes. Find a ringing payphone.'
          : 'Tape ' + g.tapes.size + ' of 8  ·  ' + entry.title + (hint ? '\n' + hint : ''),
        5.2,
      )
      this.narrate('tape-' + spot.zone, entry.fragment)
      this.scan()
      return
    }
    if (spot.kind === 'phone') {
      g.sound.click()
      if (g.tapes.size === 8) {
        g.incidents.interrupt()
        g.crossings.close()
        this.shifting = { t: 0, loading: false, done: false }
        g.sound.ring()
        g.caption('A small voice asks if you can work tomorrow.', 3)
      } else {
        const latest = [...g.tapes].at(-1)
        g.caption(
          latest ? records[latest].tip : '“Eight tapes. Eight different places. Then call me back.”',
          6,
        )
        g.message(8 - g.tapes.size + ' recordings still missing.', 3)
        g.sound.one('triangle', 398, 393, 0.04, 0.62)
      }
    } else {
      const dest = pairLift(g.seed, spot.section, this.pairs)
      if (!dest) {
        g.message('The call button is dead.')
        return
      }
      g.incidents.interrupt()
      g.crossings.close()
      this.shifting = { t: 0, dest, loading: false, done: false }
      g.sound.one('sine', 866, 863, 0.091, 0.933)
      g.sound.one('noise', 151, 317, 0.183, 1.77, 0, 0.04, 1.7, 0.24)
      g.caption('The doors close from the wrong side.')
      g.message('Going down.', 2.1)
    }
  }
  narrate(id: string, text: string) {
    const g = this.g
    g.caption(text, 9.4)
    void g.sound.readTape(id, (seconds) => {
      if ($('subtitle').textContent === text) g.caption(text, seconds)
    })
  }
  transit(dt: number) {
    const g = this.g,
      f = this.shifting!
    f.t += dt
    if (!f.done) g.fx.fade = smooth(f.t / 0.71)
    $('usePrompt').hidden = true
    if (f.t < 0.75) return
    if (!f.dest) {
      if (!f.loading) {
        f.loading = true
        g.hunt.end()
        const epoch = g.epoch
        void g.stream
          .shop()
          .then(() => {
            if (g.epoch !== epoch) return
            f.done = true
            this.ending = new LastReturn(g)
          })
          .catch((err) => {
            if (g.epoch === epoch) g.fail(err)
          })
      }
      this.ending?.update(dt)
      return
    }
    if (!f.loading) {
      f.loading = true
      const epoch = g.epoch
      const goal = f.dest.point,
        p = beside(goal)
      void g.stream
        .enter(p.x, p.z)
        .then(() => {
          if (g.epoch !== epoch) return
          g.player.x = p.x
          g.player.z = p.z
          g.player.y = p.y
          g.player.rise = p.y
          g.player.vx = g.player.vz = 0
          g.player.yaw = goal.a + Math.PI
          g.player.pitch = 0
          g.player.apply(g.engine.camera, g.time, g.prefs)
          this.active = undefined
          g.onLift()
          f.done = true
          f.t = 0.756
          this.scan()
        })
        .catch((e) => {
          if (g.epoch === epoch) g.fail(e)
        })
    }
    if (f.done) {
      g.fx.fade = 1 - smooth((f.t - 0.78) / 0.62)
      if (f.t > 1.43) {
        this.shifting = undefined
        g.message(g.current.room.spec.name, 4)
      }
    }
  }
  tick() {
    const g = this.g
    if (!g.fallen) return
    for (const deco of this.decorations.values())
      deco.update(
        g.time,
        deco.plate.room.postcard
          ? g.crossings.photos.has(deco.plate.room.id)
          : g.tapes.has(deco.plate.room.spec.zone),
        g.engine.level === 0,
        g.reels.has(deco.plate.room.spec.zone),
        g.player,
      )
    this.signal()
    const before = this.active
    const spot = (this.active = this.nearby())
    if (spot?.kind !== before?.kind) {
      $('usePrompt').hidden = !spot
      if (spot) {
        const text = {
          postcard: 'Take photograph',
          portal: 'Walk through',
          tape: 'Take tape',
          phone: 'Answer payphone',
          lift: 'Call elevator',
          reel: 'Take master reel',
        }[spot.kind]
        $('usePrompt').innerHTML = (g.controls.touch ? '' : '<kbd>E</kbd>') + text
        document.querySelector('[data-pad=use]')?.classList.add('active')
      } else document.querySelector('[data-pad=use]')?.classList.remove('active')
    }
    if (g.time - this.lastRing > 9 && g.current.phones.length && g.tapes.size === 8) {
      const pt = g.current.phones[0]
      g.sound.ring(direction(g.player.yaw, pt.x - g.player.x, pt.z - g.player.z).pan)
      this.lastRing = g.time
    }
    if (g.world.outside && g.time - this.lastHint > 40 && !this.tracking) {
      if (g.messageEnd < g.time)
        g.message(
          g.controls.touch
            ? 'Tap the signal to find what was left here.'
            : 'Press R to trace a signal outside the maze.',
          4.7,
        )
      this.lastHint = g.time
    }
    if (
      !g.world.outside &&
      g.elapsed > 46 &&
      g.elapsed - this.lastHint > 91 &&
      !this.tracking &&
      g.tapes.size < 8 &&
      g.fx.pressure < 0.1
    ) {
      if (g.messageEnd < g.time)
        g.message(
          g.controls.touch
            ? 'Tap the radio signal to locate a tape.'
            : 'R tracks the nearest missing recording. Q marks a wall.',
          4.24,
        )
      this.lastHint = g.elapsed
    }
  }
}
