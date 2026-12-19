import { FilmAlbum } from './film-album'
import { Exposure, frameScene } from './framing'
import { captions, messages } from './transmissions'
import { ChannelSound } from './channel-sound'
import type { Session } from './session'
import { $ } from '../ui/config'

export class Filming {
  readonly album = new FilmAlbum()
  readonly exposure = new Exposure()
  private audio = new ChannelSound()
  private pending?: number
  private visible = false
  private label = ''
  reset() {
    this.pending = undefined
    this.audio.next = 0
    this.audio.note = 0
    this.hide()
  }
  private hide() {
    if (!this.visible) return
    this.visible = false
    this.exposure.reset()
    $('framing').hidden = true
  }
  tick(g: Session, dt: number) {
    if (
      !g.fallen ||
      g.world.car ||
      g.world.inStore ||
      g.world.outside ||
      g.exploration.ending ||
      g.hunt.hunter?.mode === 'caught'
    ) {
      this.hide()
      return
    }
    this.audio.tick(g)
    const current = g.current,
      scene = current.room.installation
    if (!scene || this.album.have.has(scene.slot)) {
      this.hide()
      return
    }
    const lens = g.engine.camera.projectionMatrix.elements
    const shot = frameScene(current, g.player, 1 / lens[0], 1 / lens[5])
    if (!shot) {
      this.hide()
      return
    }
    const hint = shot.instruction
    const fraction = this.exposure.update(current.key, g.player, hint === 'Hold steady', dt)
    if (!this.visible) {
      this.visible = true
      $('framing').hidden = false
    }
    if (this.label !== hint) {
      $('frameHint').textContent = hint
      this.label = hint
    }
    $('frameBar').style.transform = 'scaleX(' + fraction.toFixed(3) + ')'
    if (fraction < 1) return
    this.hide()
    if (!this.album.register(scene.slot)) return
    this.pending = scene.slot
    const chapter = scene.slot >> 3
    const reward = this.album.count(chapter) === 8
    const total = this.album.have.size
    g.sound.one('noise', 2467, 601, 0.153, 0.056)
    g.sound.one('triangle', 862, 823, 0.057, 0.177, 0, 0.104)
    g.sound.one('sine', 1293, 1293, 0.028, 0.228, 0, 0.213)
    const tag = this.album.complete
      ? 'All 64 frames restored'
      : reward
        ? 'Message ' + (chapter + 1) + ' restored'
        : 'Channel 09  ·  ' + total + ' / 64'
    g.message(captions[scene.slot][0] + '\n' + tag, 3.747)
    if (reward) g.exploration.narrate('channel-' + (chapter + 1), '“' + messages[chapter] + '”', 10)
    if (g.exploration.broadcast) {
      if (this.album.complete) g.exploration.broadcast = false
      g.exploration.scan()
    }
  }
  // Called immediately after render. No always-on framebuffer copy.
  finishFrame(g: Session) {
    if (this.pending === undefined) return
    const slot = this.pending
    this.pending = undefined
    this.album.develop(slot, g.engine.canvas, g.engine.display.ready)
  }
}
