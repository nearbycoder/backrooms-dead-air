import { LastReturn } from './ending'
import { saveRun } from './save'
import { leaf, stock } from '../world/stockroom'
import { smooth } from '../world/math'
import { $ } from '../ui/config'
import type { Session } from './session'

// The only object moving here is the door. Both sides render together on the
// main camera, including during a retreat and while the player is in the jamb.
export class Stockroom {
  state: 'shut' | 'waiting' | 'opening' | 'open' | 'closing' | 'latched' = 'shut'
  angle = 0
  private at = 0
  private retry = 0
  private prompt = ''
  private preparing = false
  private returning = false
  constructor(private g: Session) {}
  private label(value: string) {
    const el = $('usePrompt')
    if (this.prompt === value) return
    this.prompt = value
    el.hidden = !value
    document.querySelector('[data-pad=use]')?.classList.toggle('active', !!value)
    el.innerHTML = value && this.g.controls.interactLabel + value
  }
  get near() {
    const p = this.g.player
    const dz = p.z - stock.z
    return (
      dz >= 0 &&
      dz < 2.34 &&
      Math.abs(p.x) < 1.07 &&
      (Math.cos(p.yaw) > 0.24 || (dz < 0.55 && Math.cos(p.yaw) > -0.25))
    )
  }
  use() {
    if (this.state !== 'shut' || !this.near) return false
    this.state = 'waiting'
    this.retry = this.g.time
    this.g.messageEnd = 0
    this.label('')
    return true
  }
  get canReturn() {
    const g = this.g
    return (
      g.exploration.called &&
      this.state === 'latched' &&
      !g.world.inStore &&
      g.current.key === '0,0' &&
      Math.hypot(g.player.x, g.player.z - stock.z) < 2.26 &&
      Math.abs(g.player.x) < 1.2
    )
  }
  async reopen() {
    const g = this.g
    if (this.preparing || !this.canReturn) return
    this.preparing = true
    const epoch = g.epoch
    const live = () =>
      g.epoch === epoch && !g.paused && this.canReturn && g.hunt.hunter?.mode !== 'caught' && !g.gameOver
    try {
      const plate = await g.engine.prepare(g.stream.shopFloor(), live)
      if (!plate) return
      if (!live()) {
        g.engine.release(plate)
        return
      }
      g.hunt.evade()
      g.incidents.interrupt()
      g.saved = saveRun(g)
      g.stream.reopen(plate)
      this.returning = true
      this.state = 'opening'
      this.at = 0
      g.sound.door('open')
      g.caption('The latch gives. A phone is ringing in the shop.', 3)
      g.sound.ring()
      g.message('After Hours Video', 2.63)
      g.exploration.active = undefined
      $('signal').hidden = $('usePrompt').hidden = true
      document.querySelector('[data-pad=use]')?.classList.remove('active')
    } catch (err) {
      if (live()) {
        console.warn('Store not ready', err)
        g.message('The door is stuck. Try it again.', 3)
      }
    } finally {
      this.preparing = false
    }
  }
  finishReturn(delivered = false) {
    const g = this.g
    g.lift.clear()
    g.exploration.tracking = false
    document.querySelector('[data-pad=signal]')?.classList.remove('active')
    g.stream.latchShop()
    g.exploration.ending = new LastReturn(g, delivered)
    g.exploration.tune(false)
    g.saved = saveRun(g)
  }
  tick(dt: number) {
    const g = this.g,
      view = g.world.entrance
    if (!view) return
    if (this.state === 'shut') {
      this.label(this.near ? 'Open door' : '')
      return
    }
    if (this.state === 'waiting') {
      if (!this.near) {
        this.state = 'shut'
        return
      }
      if (!g.stream.stagedHall) {
        if (g.time >= this.retry) {
          this.retry = g.time + 2
          void g.stream.preload().catch(() => {})
        }
        this.at += dt
        if (this.at > 0.65)
          g.message(this.at > 4 ? 'Connection interrupted. Retrying…' : 'Loading the next room…', 0.45)
        return
      }
      g.stream.openDoor()
      this.at = 0
      this.state = 'opening'
      g.sound.door('open')
    }
    const p = g.player
    const d = Math.hypot(p.x, p.z - stock.z)
    if (this.state === 'opening') {
      this.at = Math.min(1, this.at + dt / 0.91)
      this.angle = (this.returning ? -1 : 1) * stock.swing * smooth(this.at)
      if (this.at === 1) this.state = 'open'
    }
    const across = this.returning ? p.z > 12 : p.z < stock.z
    if (this.state === 'open' && (across ? d > 2.24 : this.returning && d > 3.38)) {
      this.state = 'closing'
      g.sound.door('close')
    }
    if (this.state === 'closing') {
      // Yield before the sweep can touch a returning player. No snapping,
      // pushing through a wall or trapping a crouched player in the doorway.
      if (d < 1.95) this.state = 'opening'
      else this.at = Math.max(0, this.at - dt / 0.99)
      this.angle = (this.returning ? -1 : 1) * stock.swing * smooth(this.at)
    }
    g.engine.plates.get('store')!.hinge(this.angle)
    g.engine.plates.get(view.hall.key)!.hinge(this.angle)
    Object.assign(view.hall.panel!, leaf(this.angle))
    const plate = p.z < 12 ? view.hall : view.shop
    if (g.engine.active?.place.key !== plate.key) g.engine.use(plate.key)
    if (this.state === 'closing' && this.at === 0) {
      this.state = 'latched'
      g.sound.door('latch')
      if (this.returning && across) {
        this.finishReturn()
        return
      }
      g.stream.latchDoor()
      if (this.returning) {
        this.returning = false
        return
      }
      g.fallen = true
      g.message(
        g.controls.touch
          ? 'Follow the static. Tap the hand to take a tape.'
          : 'Follow the static. Press ' + g.controls.interactKey + ' to take a tape.',
        6,
      )
    }
  }
}
