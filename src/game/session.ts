import { Archive } from './archive'
import { Incidents } from './incidents'
import * as plans from '../ui/survey'
import { acoustics } from './acoustics'
import { restore, forgetRun, saveRun, type Save } from './save'
import { Crossings } from './crossings'
import { Hunt } from './hunt'
import { Exploration } from './exploration'
import { Engine, type RenderFX } from '../engine/renderer'
import { Controls, type Action } from './controls'
import { Player } from './player'
import { Stream } from './stream'
import { Sound } from './audio'
import { $, type Preferences, stamp, saveSettings } from '../ui/config'
import { clamp, smooth } from '../world/math'
import { CROSSING } from '../world/store'
import type { Section } from '../world/atlas'
export type UIScreen = 'pause' | 'log' | 'lost' | 'won' | 'fullscreen'
export class Session {
  readonly plans = plans
  incidents = new Incidents(this)
  exploration = new Exploration(this)
  hunt = new Hunt(this)
  crossings = new Crossings(this)
  won = false
  engine: Engine
  stream: Stream
  controls: Controls
  player = new Player()
  time = 0
  elapsed = 0
  live = false
  paused = false
  saved = false
  nextSave = 0
  fallen = false
  splitting = 0
  loaded = false
  gameOver = false
  archive = new Archive()
  studied = new Set<string>()
  tapes = new Set<string>()
  reels = new Set<string>()
  location = ''
  pips = 0
  seed = 0
  fx: RenderFX = {
    time: 0,
    dt: 0.016,
    glitch: 0,
    fade: 0,
    film: 0.68,
    bounce: true,
    torch: false,
    pressure: 0,
    brightness: 1,
    flicker: 1,
    exposureLock: false,
  }
  lockUntil = 0
  messageEnd = 0
  captionEnd = 0
  frameId = 0
  lastFrame = 0
  lastMix = 0
  lastStats = 0
  lastCounter = 0
  frames = 0
  epoch = 0
  private resetGraphics = false
  get world() {
    return this.stream.physics
  }
  get current() {
    return this.world.section(this.player.x, this.player.z)
  }
  constructor(
    public prefs: Preferences,
    public sound: Sound,
    public ui: (page: UIScreen) => void,
    public fail: (e: unknown) => void,
  ) {
    this.engine = new Engine($<HTMLCanvasElement>('world'))
    this.engine.quality(this.prefs.quality)
    this.controls = new Controls(this.engine.canvas, this.prefs, (a) => this.action(a))
    this.stream = new Stream(this.engine, 0)
    this.sound.onCaption = (t) => this.caption(t)
    matchMedia('(dynamic-range: high)').addEventListener('change', () => {
      void this.engine.display.enable(false, () => {})
      this.updatePrefs()
    })
    window.addEventListener('pagehide', () => saveRun(this))
    $('gamePause').onclick = () => this.action('pause')
    window.addEventListener('resize', () => {
      if (this.live) {
        this.engine.resize()
        if (this.paused) this.draw()
      }
    })
    this.engine.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      if (this.resetGraphics) return
      this.resetGraphics = true
      saveRun(this)
      this.fail(Error('Graphics context lost.'))
      // Discard the old renderer while its context is still lost. Its GPU
      // handles and the released CPU texture staging buffers cannot be reused.
      this.engine.dispose()
    })
  }
  async init(progress: (v: number) => void, fresh: boolean) {
    if (this.resetGraphics) {
      if (this.engine.gl.getContext().isContextLost()) throw Error('Graphics context lost.')
      this.engine = new Engine(this.engine.canvas)
      this.engine.quality(this.prefs.quality)
      this.stream = new Stream(this.engine, 0)
      this.resetGraphics = false
    }
    const a = fresh ? this.stream.atlas : undefined
    await this.engine.init(progress, a?.store, a?.at(0, 0))
  }
  async begin(progress: (v: number) => void, save?: Save) {
    this.quit()
    const n = ++this.epoch
    this.seed = save?.seed ?? crypto.getRandomValues(new Uint32Array(1))[0]
    this.stream = new Stream(
      this.engine,
      this.seed,
      (s, deco) => this.exploration.enter(s, deco),
      (key) => this.exploration.leave(key),
    )
    this.player.reset(true)
    this.hunt.reset()
    this.time =
      this.elapsed =
      this.splitting =
      this.messageEnd =
      this.captionEnd =
      this.frames =
      this.lastStats =
      this.lastMix =
      this.lastCounter =
        0
    this.fallen = this.loaded = this.gameOver = this.paused = false
    this.location = ''
    this.controls.touchRun = this.controls.touchDuck = false
    this.won = false
    this.pips = 0
    this.studied.clear()
    this.tapes.clear()
    this.reels.clear()
    this.nextSave = 0
    this.saved = false
    this.sound.nextCreak = 32
    this.engine.quality(this.prefs.quality)
    Object.assign(this.fx, { torch: false, fade: 0, glitch: 0, pressure: 0, exposureLock: false, flicker: 1 })
    $('subtitle').textContent = ''
    $('message').textContent = ''
    $('signal').hidden = $('usePrompt').hidden = true
    $('tally').textContent = '0 / 8'
    $('timer').textContent = '00:00:00'
    $('breathe').hidden = true
    for (const button of document.querySelectorAll('#pad .active')) button.classList.remove('active')
    if (save) {
      await restore(this, save)
      $('tally').textContent = this.tapes.size + ' / 8'
      $('timer').textContent = stamp(this.time)
    } else await this.stream.shop()
    if (n !== this.epoch) return
    progress(0.77)
    this.player.apply(this.engine.camera, this.time, this.prefs)
    this.engine.resize()
    this.updatePrefs()
    this.draw()
    progress(0.91)
    if (!save) void this.stream.preload().catch(() => {})
    if (n !== this.epoch) return
    this.draw()
    this.live = true
    $('hud').hidden = false
    this.message(
      save ? 'Recording resumed  ·  ' + this.location : 'Walk through the STAFF ONLY doorway.',
      save ? 3.1 : 8,
    )
    this.resume()
  }
  updatePrefs() {
    const e = this.engine
    if (this.prefs.quality < 0 !== e.auto || (this.prefs.quality >= 0 && this.prefs.quality !== e.level))
      e.quality(this.prefs.quality)
    this.fx.bounce = this.prefs.bounce
    this.fx.brightness = this.prefs.brightness
    this.fx.film = this.prefs.film
    $('stats').hidden = !this.prefs.showStats
    if (!this.prefs.subtitle) $('subtitle').textContent = ''
    void e.display.enable(this.prefs.hdr && e.hdr, () => {
      if (this.live && this.paused) this.draw()
    })
    this.sound.sync()
    if (this.paused) this.draw()
  }
  resume() {
    if (!this.live || this.gameOver) return
    this.fx.dt = 1 / 60
    this.paused = false
    this.lastFrame = performance.now()
    this.lastStats = this.lastFrame
    this.frames = 0
    this.sound.setMode('play')
    this.controls.resume()
    cancelAnimationFrame(this.frameId)
    this.frameId = requestAnimationFrame(this.loop)
  }
  pause(page: UIScreen = 'pause') {
    if (!this.live || this.paused) return
    if (!this.gameOver && this.hunt.hunter?.mode === 'caught') {
      // Leaving the window during the final shot still ends this recording.
      this.finish(false)
      return
    }
    this.paused = true
    this.saved = saveRun(this)
    this.controls.stop()
    this.sound.setMode('silence')
    cancelAnimationFrame(this.frameId)
    this.ui(page)
  }
  quit() {
    this.archive.flush()
    this.epoch++
    this.live = this.paused = this.gameOver = false
    cancelAnimationFrame(this.frameId)
    this.controls.stop()
    this.sound.setMode('silence')
    this.incidents.clear()
    this.crossings.clear()
    this.hunt.end()
    this.exploration.clear()
    this.stream.reset()
    $('hud').hidden = true
  }
  message(text: string, duration = 4) {
    this.messageEnd = this.time + duration
    $('message').textContent = text
    $('message').style.opacity = '1'
  }
  caption(text: string, duration = 2.6) {
    if (!this.prefs.subtitle) return
    this.captionEnd = this.time + duration
    $('subtitle').textContent = text
  }
  action(a: Action) {
    if (!this.live || this.paused || this.gameOver) return
    if (this.exploration.ending && a === 'use' && this.exploration.ending.time > 1) {
      this.finish(true)
      return
    }
    if (a === 'pause' || a === 'log') {
      this.pause(a)
      return
    }
    if (a === 'fullscreen') {
      this.ui('fullscreen')
      return
    }
    if (
      this.splitting > 0 ||
      this.crossings.trip ||
      this.exploration.shifting ||
      this.hunt.hunter?.mode === 'caught'
    )
      return
    if (a === 'torch') {
      this.player.torch = !this.player.torch
      this.sound.click()
      document.querySelector('[data-pad=torch]')?.classList.toggle('active', this.player.torch)
    }
    if (a === 'bounce') {
      this.prefs.bounce = !this.prefs.bounce
      saveSettings(this.prefs)
      this.lockUntil = this.time + 2.85
      this.fx.exposureLock = true
      this.updatePrefs()
      this.message('Bounced light ' + (this.prefs.bounce ? 'on' : 'off') + ' · Exposure locked', 2.45)
    }
    if (a === 'signal' || a === 'use' || a === 'chalk') this.interact(a)
  }
  interact(a: 'use' | 'signal' | 'chalk') {
    this.exploration.use(a)
  }
  onLift() {
    this.hunt.evade()
  }
  finish(won: boolean) {
    forgetRun()
    this.gameOver = true
    this.won = won
    this.pause(won ? 'won' : 'lost')
  }
  cross() {
    const n = this.epoch
    this.splitting = 0.001
    this.sound.fall()
    this.messageEnd = 0
    const pending = this.stream
    const load = async () => {
      await pending.enter(0, 8)
      if (n !== this.epoch) return
      this.player.reset(false)
      this.loaded = this.fallen = true
    }
    this.finishCrossing = () => {
      if (n === this.epoch)
        void load().catch((e) => {
          this.quit()
          this.fail(e)
        })
    }
  }
  finishCrossing?: () => void
  fall(dt: number) {
    const t = (this.splitting += dt)
    if (t < 0.58) {
      this.fx.fade = smooth((t - 0.25) / 0.32)
      this.fx.glitch = this.prefs.flashes ? 0.52 * smooth(t / 0.32) : 0.04
      this.player.apply(
        this.engine.camera,
        this.time,
        this.prefs,
        -3.8 * t * t,
        0.39 * smooth(t / 0.57) * this.prefs.bob,
      )
    } else if (!this.loaded) {
      this.fx.fade = 1
      if (this.finishCrossing) {
        this.finishCrossing()
        this.finishCrossing = undefined
      }
      this.splitting = 0.59
    } else {
      this.fx.glitch = this.prefs.flashes ? 0.29 * (1 - smooth((t - 0.74) / 0.5)) : 0
      this.fx.fade = 1 - smooth((t - 0.73) / 0.59)
      const f = smooth((t - 0.71) / 1.04)
      this.player.apply(
        this.engine.camera,
        this.time,
        this.prefs,
        -0.76 * (1 - f),
        -0.22 * (1 - f) * this.prefs.bob,
      )
      if (t > 1.79) {
        this.splitting = 0
        this.message(
          this.controls.touch
            ? 'Follow the static. Tap the hand to take a tape.'
            : 'Follow the static. Press E to take a tape.',
          6,
        )
      }
    }
  }
  private footfall = () => {
    const p = this.player,
      side = Math.floor(p.stride) % 2 ? 1 : -1
    const wet = this.world.inWater(p)
    const { zone, exterior } = this.world.section(p.x, p.z).room.spec
    this.sound.foot(zone, p.crouch ? -0.48 : p.running ? 2.14 : 1, side, wet, exterior)
    this.engine.traces.step(p, this.time, side, wet, exterior)
  }
  tick(dt: number) {
    this.time += dt
    if (this.splitting > 0) {
      this.fall(dt)
      return
    }
    if (this.hunt.hunter?.mode === 'caught') {
      this.hunt.tick(dt)
      return
    }
    if (this.crossings.trip) {
      this.crossings.transit(dt)
      return
    }
    if (this.exploration.shifting) {
      this.exploration.transit(dt)
      return
    }
    const p = this.player
    const beforeX = p.x,
      beforeZ = p.z
    const input = this.controls.sample(dt)
    if (this.paused) return
    this.stream.blocked = undefined
    p.move(dt, input, this.world, this.footfall, this.stream.ready)
    if (!this.fallen && p.z < CROSSING.z && Math.abs(p.x) < CROSSING.w / 2) {
      this.cross()
      return
    }
    if (this.fallen) {
      if (this.crossings.check(beforeX, beforeZ)) return
      this.stream.update(p.x, p.z)
      if (this.stream.blocked) {
        this.stream.waiting += dt
        if (this.stream.waiting > 0.42)
          this.message(
            this.stream.waiting > 3 ? 'Connection interrupted. Retrying…' : 'Loading the next room…',
            0.5,
          )
      } else {
        this.stream.waiting = 0
        this.elapsed += dt
      }
      if (!this.world.outside && !this.studied.has(this.current.key)) {
        this.studied.add(this.current.key)
        this.archive.visit(this.current.room.id)
      }
    }
    if (this.fx.exposureLock && this.time > this.lockUntil) this.fx.exposureLock = false
    const sec = this.current
    if (sec.room.spec.name !== this.location) {
      const prev = this.location
      this.location = sec.room.spec.name
      if (prev !== 'After Hours Video' && this.fallen) this.message(sec.room.spec.name, 3)
    }
    p.apply(this.engine.camera, this.time, this.prefs)
    this.fx.torch = p.torch
    this.simulate(dt, sec)
    if (this.time - this.lastMix > 0.081) {
      this.lastMix = this.time
      this.sound.ambient(
        sec.room.spec.zone,
        sec.room.spec.reverb ?? 0.2,
        this.time,
        p.fatigue,
        this.fx.pressure,
        this.hunt.pan,
        acoustics(p, this.world, sec),
      )
    }
    if (this.time > this.messageEnd && $('message').style.opacity !== '0') $('message').style.opacity = '0'
    if (this.time > this.captionEnd && $('subtitle').textContent) $('subtitle').textContent = ''
    if (this.time - this.lastCounter > 0.24) {
      this.lastCounter = this.time
      $('timer').textContent = stamp(this.time)
    }
    $('breathe').hidden = p.fatigue < 0.07
    if (p.fatigue >= 0.07)
      $('breathe').firstElementChild!.setAttribute('style', 'width:' + (1 - p.fatigue) * 100 + '%')
  }
  simulate(dt: number, _s: Section) {
    this.exploration.tick()
    this.pips = Math.max(0, this.pips - dt)
    this.fx.glitch = this.prefs.flashes ? this.pips * 0.336 : 0
    if (this.fallen) {
      if (!this.world.outside && !this.stream.blocked) this.hunt.tick(dt)
      this.incidents.tick(dt)
      if (this.hunt.hunter?.mode === 'caught') forgetRun()
      else if (this.elapsed >= this.nextSave) {
        this.saved = saveRun(this)
        this.nextSave = this.elapsed + 17
      }
    }
  }
  draw() {
    this.fx.time = this.time
    this.crossings.view?.render(this.fx)
    this.engine.render(this.fx)
  }
  loop = (t: number) => {
    if (!this.live || this.paused) return
    // A play or resume click can occur after the timestamp of the first
    // animation frame. Negative deltas would reverse the exposure filter.
    const elapsed = Math.max(0, (t - this.lastFrame) / 1000)
    this.lastFrame = t
    this.fx.dt = elapsed
    this.tick(clamp(elapsed, 0.001, 0.1))
    if (!this.paused) {
      this.draw()
      this.frames++
      if (t - this.lastStats >= 600) {
        if (this.prefs.showStats)
          $('stats').textContent =
            Math.round((this.frames * 1000) / (t - this.lastStats)) +
            ' fps  ·  ' +
            this.engine.width +
            ' × ' +
            this.engine.height +
            '  ·  ' +
            this.engine.q.name +
            (this.engine.display.ready ? '  ·  HDR' : '')
        this.frames = 0
        this.lastStats = t
      }
      this.frameId = requestAnimationFrame(this.loop)
    }
  }
}
