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
  constructor(private g: Session) {}
  private label(value: string) {
    const el = $('usePrompt')
    if (this.prompt === value) return
    this.prompt = value
    el.hidden = !value
    document.querySelector('[data-pad=use]')?.classList.toggle('active', !!value)
    el.innerHTML = value && (this.g.controls.touch ? '' : '<kbd>E</kbd>') + value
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
      this.angle = stock.swing * smooth(this.at)
      if (this.at === 1) this.state = 'open'
    }
    if (this.state === 'open' && p.z < stock.z && d > 2.24) {
      this.state = 'closing'
      g.sound.door('close')
    }
    if (this.state === 'closing') {
      // Yield before the sweep can touch a returning player. No snapping,
      // pushing through a wall or trapping a crouched player in the doorway.
      if (d < 1.95) this.state = 'opening'
      else this.at = Math.max(0, this.at - dt / 0.99)
      this.angle = stock.swing * smooth(this.at)
    }
    const panel = g.engine.plates.get('store')!.panel!
    panel.rotation.y = -this.angle
    Object.assign(view.hall.panel!, leaf(this.angle))
    const plate = p.z < 12 ? view.hall : view.shop
    if (g.engine.active?.place.key !== plate.key) g.engine.use(plate.key)
    if (this.state === 'closing' && this.at === 0) {
      this.state = 'latched'
      g.stream.latchDoor()
      g.fallen = true
      g.sound.door('latch')
      g.message(
        g.controls.touch
          ? 'Follow the static. Tap the hand to take a tape.'
          : 'Follow the static. Press E to take a tape.',
        6,
      )
    }
  }
}
