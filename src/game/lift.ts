import { Doorway } from '../engine/doorway'
import { makeSection, type Section } from '../world/atlas'
import { CAR, liftDoor, serviceCar } from '../world/lift'
import { relative, sill } from '../world/outside/destinations'
import { clamp, smooth, turn } from '../world/math'
import { $ } from '../ui/config'
import { exchange } from './crossings'
import type { Target } from './records'
import { saveRun } from './save'
import type { Session } from './session'

type Phase = 'idle' | 'calling' | 'opening' | 'open' | 'closing' | 'moving'
const ride = 4.35

// A single moving car connects all the station pairs. There is always a
// walkable landing behind the closed leaves, even on a failed download.
export class Lift {
  phase: Phase = 'idle'
  view?: Doorway
  destination?: Target
  time = 0
  gap = 0
  arrived = false
  private id = 0
  private landing = ''
  private loading = false
  private failed = false
  constructor(private g: Session) {}
  get active() {
    return this.phase !== 'idle'
  }
  clear() {
    this.id++
    this.view?.dispose()
    this.view = undefined
    this.g.engine.plates.get(this.landing)?.doors?.open(0)
    this.phase = 'idle'
    this.time = this.gap = 0
    this.loading = this.arrived = this.failed = false
    this.destination = undefined
    this.landing = ''
  }
  private set(phase: Phase) {
    this.phase = phase
    this.time = 0
  }
  private slide(open: boolean) {
    const sound = this.g.sound
    this.set(open ? 'opening' : 'closing')
    sound.one('noise', open ? 179 : 373, open ? 349 : 201, 0.153, 0.99, 0, 0.011, 1.7, 0.16)
    sound.one('sine', open ? 88 : 141, open ? 142 : 83, 0.029, 0.82, 0, 0.012, 1.2, 0.16)
  }
  private ding() {
    this.g.sound.one('sine', 866, 863, 0.091, 0.933)
    this.g.sound.one('sine', 1301, 1298, 0.02, 0.593, 0, 0.006)
  }
  hint() {
    const g = this.g
    g.message(
      !g.world.car
        ? this.phase === 'calling'
          ? 'Elevator called.'
          : 'Walk into the elevator.'
        : this.arrived
          ? 'The doors are open behind you.'
          : this.phase === 'open'
            ? 'Step clear of the doors.'
            : 'Going down.',
      2.48,
    )
  }
  call(from: Target, to: Target) {
    if (this.active || this.g.current.key !== from.section) return
    this.g.incidents.interrupt()
    this.g.sound.click()
    this.destination = to
    this.landing = from.section
    this.set('calling')
    this.hint()
    const car = makeSection(serviceCar(), 0, 0, 0, 177)
    car.key = CAR
    this.loading = true
    void this.connect(++this.id, car)
  }
  private async connect(token: number, section: Section) {
    const { g } = this
    const current = () => this.id === token
    try {
      const plate = await g.engine.prepare(section, current)
      if (!plate) return
      if (!current()) {
        g.engine.release(plate)
        return
      }
      const from = liftDoor(g.current.lifts[0])
      const to = liftDoor(section.lifts[0])
      const next = new Doorway(g.engine, from)
      next.pane.visible = false
      next.link = to
      plate.doors!.open(1)
      next.join(plate, g.tapes, g.reels)
      this.view?.dispose()
      this.view = next
      if (section.key !== CAR) {
        g.crossings.landing(next)
        void g.crossings.stagePassages(next, plate, section, to)
      }
    } catch {
      if (current()) this.failed = true
    } finally {
      if (current()) this.loading = false
    }
  }
  private cross() {
    const { g } = this,
      entering = !g.world.car
    if (entering) {
      g.hunt.evade()
      g.incidents.interrupt()
      g.saved = saveRun(g)
      $('signal').hidden = $('usePrompt').hidden = true
      document.querySelector('[data-pad=use]')?.classList.remove('active')
      g.exploration.active = undefined
    }
    this.view = exchange(g, this.view!)
    this.time = 0
    g.lastMix = -1
    g.location = g.current.room.spec.name
    if (entering) {
      g.crossings.landing(this.view)
      g.caption('A relay clicks under the floor.', 1.61)
      g.sound.one('noise', 682, 116, 0.12, 0.17)
      g.message(this.arrived ? 'Step out onto the landing.' : '', 1.3)
    } else {
      this.landing = g.current.key
      g.nextSave = 0
      g.exploration.scan()
      g.message(
        g.exploration.called && this.landing === '0,0' ? 'The staff door is unlocked.' : g.location,
        3.6,
      )
    }
  }
  private depart() {
    const { g } = this
    this.set('moving')
    g.sound.one('noise', 61, 89, 0.196, 4.22, 0, 0, 1.5, 0.41)
    g.sound.one('sine', 43, 54, 0.092, 3.92, 0, 0, 1, 0.54)
    g.sound.one('sine', 159, 93, 0.013, 3.52, 0, 0.073, 1, 0.17)
    g.caption('The motor drags. Something knocks on the roof.', 3)
    for (const d of [1.26, 1.74, 1.97]) g.sound.one('noise', 163, 56, 0.213, 0.358, -0.37, d, 2.3)
    const [x, z] = this.destination!.section.split(',').map(Number)
    this.loading = true
    void this.connect(++this.id, g.stream.atlas.at(x, z))
  }
  tick(dt: number) {
    const { g } = this,
      inside = !!g.world.car,
      p = g.player
    this.time += dt
    if (!inside && (this.landing !== g.current.key || !g.current.lifts.length)) return this.clear()
    if (this.phase === 'calling') {
      if (this.failed || this.time > 14) {
        g.message('The call light went out. Try the button again.')
        return this.clear()
      }
      if (this.loading || this.time < 0.69) return
      this.ding()
      this.slide(true)
      g.caption('An elevator bell.', 1.61)
      g.message('Step inside.', 2.53)
    }
    const view = this.view!,
      doors = g.engine.plates.get(g.current.key)!.doors!
    const [x, z] = relative(view.door, p.x, p.z)
    const level = Math.abs(p.y - view.door.y) < 0.26
    const near = level && Math.abs(x) < 1.077 && z < 0.692 && z > -0.27
    if (this.phase === 'moving') {
      const n = Math.min(6, Math.floor((this.time * 7) / ride))
      doors.indicator!.position.z = 0.62 + n * 0.047
      if (this.time < ride || (this.loading && this.time < 12)) return
      if (this.loading) {
        // A response arriving after the timeout cannot replace an open view.
        this.id++
        this.failed = true
        this.loading = false
      }
      this.arrived = true
      this.ding()
      this.slide(true)
      g.message(this.failed ? 'Service interrupted. Back at the original floor.' : 'Doors opening.', 2.76)
      g.caption(this.failed ? 'The same bell rings again.' : 'The motor stops. A different hum.', 2.48)
    }
    if (this.phase === 'closing' && near) this.slide(true)
    if (this.phase === 'opening' || this.phase === 'closing') {
      this.gap = clamp(this.gap + (this.phase === 'opening' ? dt : -dt) / 0.944)
      doors.open(smooth(this.gap))
      view.pane.visible = this.gap > 0
      if (this.gap === 0) {
        g.sound.one('noise', 163, 82, 0.138, 0.36)
        if (inside) this.depart()
        else this.clear()
        return
      }
      if (this.gap >= 1) this.set('open')
    }
    if (this.phase !== 'open') return
    const [, vz] = turn(p.vx, p.vz, -view.door.a)
    if (z <= sill && z > -0.017 && Math.abs(x) < 0.662 && level && vz < -0.01) {
      this.cross()
      return
    }
    if (inside && !this.arrived && this.time > 0.47 && z > 1.02) this.slide(false)
    if (!inside && !near && ((this.arrived && this.time > 1.12) || this.time > 15 || Math.hypot(x, z) > 6.4))
      this.slide(false)
  }
}
