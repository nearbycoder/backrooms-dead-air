import * as T from 'three'
import { cassette, mobileMaterial } from '../engine/objects'
import { Creature, idle } from '../engine/creature'
import { clamp, smooth } from '../world/math'
import { SIZE } from '../world/room'
import { street, storefront } from '../world/stockroom'
import type { Session } from './session'
import type { Target } from './records'
import { framed } from './sight'
import { $ } from '../ui/config'
import { saveRun } from './save'

const slot: Target = {
  kind: 'counter',
  zone: 'store',
  section: 'store',
  point: { x: 3.22, z: SIZE + 2.069, a: 0, y: 0.49 },
}
const streetDoor: Target = {
  kind: 'street',
  zone: 'store',
  section: 'store',
  point: { x: street.x, z: SIZE + street.z + 0.91, a: Math.PI / 2, y: 1.12 },
}

// This sequence never writes to the camera. Events wait for the visitor to
// come up to the counter, and the last reveal can be seen from any angle.
export class LastReturn {
  time = 0
  returned = false
  private revealed = false
  private watched = 0
  private clack = false
  private exitTime = -1
  private label = ''
  private cassette: T.Mesh
  private light: T.ShaderMaterial
  private watcher?: Creature
  readonly extra: boolean
  get goal() {
    return this.returned && this.extra ? streetDoor : slot
  }
  constructor(
    private g: Session,
    delivered = false,
  ) {
    this.extra = g.reels.size === 8
    this.returned = this.extra && delivered
    const shop = g.engine.active!
    this.light = mobileMaterial(shop)
    this.cassette = new T.Mesh(cassette(), this.light)
    this.cassette.layers.set(2)
    this.cassette.visible = false
    shop.scene.add(this.cassette)
    if (!this.extra) {
      this.watcher = new Creature('listener', this.light)
      this.watcher.attach(shop.scene)
      this.watcher.body.visible = this.watcher.shade.visible = false
    }
    g.fx.pressure = g.fx.glitch = 0
    g.sound.one('sine', 1313, 1221, 0.081, 1.43, 0.66)
    g.sound.one('sine', 992, 931, 0.054, 1.221, 0.58, 0.127)
    g.caption('The doorbell at After Hours Video.', 1.86)
    this.hint()
  }
  get near() {
    if (this.exitTime >= 0 || (this.returned && !this.extra)) return false
    const p = this.g.player,
      pt = this.goal.point
    const dx = pt.x - p.x,
      dz = pt.z - p.z
    const d = Math.hypot(dx, dz)
    return (
      d < 2.23 &&
      (this.returned ? Math.abs(dz) < 1.11 : dz < -0.142) &&
      (d < 0.82 || -Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz > 0.18 * d)
    )
  }
  private hint() {
    this.g.message(
      this.returned ? 'The front door is unlocked.' : 'Bring the tapes to the return slot at the counter.',
      6,
    )
  }
  private prompt() {
    const text = this.near ? (this.returned ? 'Open front door' : 'Return the tapes') : ''
    if (this.label === text) return
    this.label = text
    $('usePrompt').hidden = !text
    $('usePrompt').innerHTML = text && (this.g.controls.touch ? '' : '<kbd>E</kbd>') + text
    document.querySelector('[data-pad=use]')?.classList.toggle('active', !!text)
  }
  use(action: 'use' | 'signal' | 'chalk') {
    const g = this.g
    if (this.exitTime >= 0 || (this.returned && !this.extra)) return
    if (action === 'signal') {
      g.exploration.tracking = !g.exploration.tracking
      g.exploration.scan()
      document.querySelector('[data-pad=signal]')?.classList.toggle('active', g.exploration.tracking)
      return
    }
    if (!this.near || action !== 'use') return this.hint()
    if (this.returned) {
      this.exitTime = 0
      g.sound.door('open')
      g.sound.one('noise', 158, 334, 0.109, 3.67, -0.77, 0.011, 0.64, 0.798)
      g.sound.one('sine', 111, 94, 0.057, 2.59, -0.72, 0.07, 1, 0.482)
      g.caption('Outside, the first bus of the morning.', 3.41)
      g.message('Walk outside.', 3.9)
    } else {
      this.returned = true
      g.sound.pickup()
      g.caption('The tapes drop into the return bin.', 1.86)
      if (this.extra) {
        g.message('The lock on the front door clicks open.', 5)
        g.sound.one('noise', 512, 163, 0.168, 0.17, -0.82, 0.87)
        g.exploration.tune(false)
        g.saved = saveRun(g)
        return this.prompt()
      }
      g.messageEnd = 0
    }
    g.exploration.tracking = false
    $('signal').hidden = true
    document.querySelector('[data-pad=signal]')?.classList.remove('active')
    this.prompt()
  }
  update(dt: number) {
    const g = this.g,
      p = g.player
    this.prompt()
    if (!this.returned || this.extra) {
      g.exploration.signal()
      if (this.exitTime < 0) return
      this.exitTime += dt
      const a = -1.61 * smooth(this.exitTime / 1.088)
      g.engine.active!.front!.rotation.y = a
      Object.assign(g.current.front!, storefront(SIZE, a))
      if (p.x < street.x - 0.75) g.finish(true)
      return
    }
    const t = (this.time += dt)
    const fall = clamp((t - 2.22) / 0.244)
    this.cassette.visible = t > 1.11
    this.cassette.position.set(
      3.22,
      0.289 - 0.282 * fall * fall + 0.024 * Math.sin(Math.PI * clamp((t - 2.47) / 0.146)),
      2.013 + 0.361 * smooth((t - 1.128) / 1.092) + 0.137 * fall,
    )
    this.cassette.rotation.y = fall * 0.376
    this.cassette.rotation.x = 0.34 * Math.sin(fall * Math.PI)
    if (fall >= 1 && !this.clack) {
      this.clack = true
      g.sound.one('noise', 2378, 419, 0.181, 0.527)
      g.caption('One more tape slides out.', 1.82)
    }
    if (t <= 2.61) return
    const actor = this.watcher!
    const reveal = smooth((t - 2.61) / 1.69)
    actor.body.visible = actor.shade.visible = true
    actor.place(3.813, 0, 0.474, Math.atan2(p.x - 3.813, p.z - SIZE - 0.474), 0)
    actor.pose({
      ...idle,
      time: t,
      perch: 1 - reveal,
      watch: smooth((t - 4.09) / 0.72),
      alert: 0.54 * reveal,
    })
    if (t > 4.16 && !this.revealed) {
      this.revealed = true
      g.sound.ticking(0.95, 0)
      g.caption('The ticking starts again. Behind the counter.', 3.14)
    }
    g.fx.pressure = reveal * 0.476
    const cam = g.engine.camera
    cam.updateMatrixWorld()
    if (this.revealed && framed(cam, 3.813, 2.07, SIZE + 0.474, 0.16)) this.watched += dt
    if (this.watched > 2.93 || t > 17) g.finish(true)
  }
  dispose() {
    this.watcher?.dispose()
    this.light.dispose()
    this.cassette.geometry.dispose()
    this.cassette.removeFromParent()
  }
}
