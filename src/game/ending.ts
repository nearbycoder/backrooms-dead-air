import * as T from 'three'
import { cassette, mobileMaterial } from '../engine/objects'
import { Creature, idle } from '../engine/creature'
import { clamp, mix, smooth } from '../world/math'
import type { Session } from './session'
import { $ } from '../ui/config'

export class LastReturn {
  time = 0
  sent = false
  clack = false
  reveal = false
  cassette: T.Mesh
  light: T.ShaderMaterial
  watcher?: Creature
  extra: boolean
  constructor(public g: Session) {
    const engine = g.engine
    this.extra = g.reels.size === 8
    this.light = mobileMaterial(engine.active!)
    this.cassette = new T.Mesh(cassette(), this.light)
    this.cassette.layers.set(2)
    this.cassette.position.set(3.22, 0.287, 2.006)
    engine.scene.add(this.cassette)
    if (!this.extra) {
      this.watcher = new Creature('listener', this.light)
      this.watcher.attach(engine.scene)
      this.watcher.place(4.286, 0, 0.549, -0.25, 0)
      this.watcher.body.visible = this.watcher.shade.visible = false
    }
    g.player.reset(true)
    g.fx.torch = false
    g.fx.pressure = 0
    g.fx.glitch = 0
    $('message').textContent = ''
    $('subtitle').textContent = ''
    $('signal').hidden = $('breathe').hidden = true
    g.sound.ambient('store', 0.09, g.time, 0)
    g.sound.one('sine', 1313, 1221, 0.081, 1.43, 0.66)
    g.sound.one('sine', 992, 931, 0.054, 1.221, 0.58, 0.127)
    g.caption('The doorbell at After Hours Video.', 1.86)
  }
  update(dt: number) {
    const g = this.g,
      cam = g.engine.camera,
      t = (this.time += dt)
    const forward = smooth(t / 3.23),
      recovery = smooth((t - 3.44) / 1.72)
    const enter = smooth((t - 0.231) / 0.91),
      end = smooth((t - 6.12) / 0.616)
    g.fx.fade = 1 - enter + end
    if (t > 1.865 && !this.sent) {
      this.sent = true
      if (this.extra) {
        g.caption('Outside, the first bus of the morning.', 3.41)
        g.sound.one('noise', 158, 334, 0.109, 3.67, -0.77, 0.011, 0.64, 0.798)
        g.sound.one('sine', 111, 94, 0.057, 2.59, -0.72, 0.07, 1, 0.482)
      } else {
        g.caption('A cassette slides out of the return slot.', 2.87)
        g.sound.pickup()
      }
    }
    if (this.extra) {
      const turn = smooth((t - 1.56) / 3.61)
      cam.position.set(mix(1.73, -6.047, turn), 1.53 + 0.027 * Math.sin(t * 4.134) * g.prefs.bob, 5.623)
      cam.rotation.set(-0.241 + 0.291 * turn, -0.302 + 1.94 * turn, 0.009 * Math.sin(t * 1.739), 'YXZ')
      g.fx.brightness = g.prefs.brightness * (1 + 1.7 * turn * turn)
      this.cassette.visible = false
    } else {
      const release = clamp((t - 2.792) / 0.253)
      this.cassette.position.z = 2.013 + 0.361 * smooth((t - 1.981) / 1.057) + 0.137 * release
      this.cassette.position.y =
        0.289 - 0.282 * release * release + 0.024 * Math.sin(Math.PI * clamp((t - 3.053) / 0.146))
      this.cassette.rotation.y = release * 0.376
      this.cassette.rotation.x = 0.34 * Math.sin(release * Math.PI)
      if (release >= 1 && !this.clack) {
        g.sound.one('noise', 2378, 419, 0.181, 0.527, 0)
        this.clack = true
      }
      const reveal = smooth((t - 4.139) / 1.58)
      cam.position.set(
        3.35 + 0.512 * recovery,
        1.421 - 0.614 * forward + 0.713 * recovery,
        5.773 - 2.089 * forward + 0.339 * recovery,
      )
      cam.rotation.set(
        -0.21 - 0.393 * forward + 0.767 * reveal,
        0.034 - 0.181 * reveal,
        0.018 * Math.sin(t * 1.311) * g.prefs.bob,
        'YXZ',
      )
      const actor = this.watcher!
      if (t > 3.536) {
        actor.body.visible = actor.shade.visible = true
        actor.pose({ ...idle, time: t, watch: smooth((t - 4.69) / 0.72), alert: reveal * 0.54 })
        if (t > 5.14 && !this.reveal) {
          this.reveal = true
          g.sound.ticking(0.95, 0)
          g.caption('The ticking starts again.', 1.478)
        }
      }
      g.fx.glitch = g.prefs.flashes ? 0.532 * smooth((t - 5.826) / 0.297) : 0.031
      g.fx.pressure = reveal * 0.476
    }
    if (t > 6.991) g.finish(true)
  }
  dispose() {
    this.watcher?.dispose()
    this.light.dispose()
    this.cassette.geometry.dispose()
    this.cassette.removeFromParent()
  }
}
