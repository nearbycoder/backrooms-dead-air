import { clamp } from '../world/math'
import { $, type Preferences, touchDevice } from '../ui/config'
export type Action = 'torch' | 'use' | 'signal' | 'chalk' | 'pause' | 'bounce' | 'log' | 'fullscreen'
const keys: Record<string, Action> = {
  KeyF: 'torch',
  KeyE: 'use',
  KeyR: 'signal',
  KeyQ: 'chalk',
  KeyP: 'pause',
  Escape: 'pause',
  KeyG: 'bounce',
  Tab: 'log',
  KeyJ: 'log',
  KeyM: 'fullscreen',
}
export class Controls {
  keys = new Set<string>()
  playing = false
  dx = 0
  dy = 0
  tx = 0
  tz = 0
  moving?: number
  looking?: number
  mx = 0
  my = 0
  lx = 0
  ly = 0
  gameButtons: number[] = []
  touchRun = false
  touchDuck = false
  lockAttempt = false
  dismissed = false
  lockTime = 0
  gpRun = false
  gpDuck = false
  gamepad = false
  get touch() {
    return touchDevice() || this.prefs.touch
  }
  constructor(
    public canvas: HTMLCanvasElement,
    public prefs: Preferences,
    public action: (a: Action) => void,
  ) {
    document.addEventListener('pointerlockchange', () => {
      const hadLock = this.lockAttempt
      this.lockAttempt = document.pointerLockElement === canvas
      // A menu can open while requestPointerLock is still in flight.
      if (this.lockAttempt && !this.playing) {
        this.lockAttempt = false
        document.exitPointerLock()
        return
      }
      if (this.lockAttempt) {
        this.lockTime = performance.now()
        $('dragHelp').hidden = true
      }
      if (this.playing && hadLock && !this.lockAttempt) this.action('pause')
    })
    document.addEventListener('pointerlockerror', () => this.fallback())
    window.addEventListener('keydown', (e) => {
      if (!this.playing || e.metaKey || e.altKey || (e.ctrlKey && e.code !== 'ControlLeft')) return
      if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
      this.keys.add(e.code)
      if (!e.repeat && keys[e.code]) this.action(keys[e.code])
    })
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    window.addEventListener('blur', () => {
      if (this.playing) this.action('pause')
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.playing) this.action('pause')
    })
    document.addEventListener('mousemove', (e) => {
      if (!this.playing || document.pointerLockElement !== canvas) return
      if (performance.now() - this.lockTime < 65) return
      this.dx += clamp(e.movementX, -260, 260)
      this.dy += clamp(e.movementY, -260, 260)
    })
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.playing || document.pointerLockElement === canvas) return
      canvas.setPointerCapture(e.pointerId)
      if (
        (e.pointerType === 'touch' || this.touch) &&
        e.clientX < window.innerWidth * 0.43 &&
        this.moving === undefined
      ) {
        this.moving = e.pointerId
        this.mx = e.clientX
        this.my = e.clientY
        const stick = $('stick')
        stick.style.left = e.clientX + 'px'
        stick.style.top = e.clientY + 'px'
        stick.classList.add('held')
      } else if (this.looking === undefined) {
        this.looking = e.pointerId
        this.lx = e.clientX
        this.ly = e.clientY
        if (!this.touch) this.lock()
      }
    })
    canvas.addEventListener('pointermove', (e) => {
      if (!this.playing || document.pointerLockElement === canvas) return
      if (e.pointerId === this.moving) {
        const x = e.clientX - this.mx,
          z = e.clientY - this.my
        const l = Math.max(45, Math.hypot(x, z))
        this.tx = x / l
        this.tz = z / l
        $('thumb').style.transform = 'translate(' + this.tx * 37 + 'px,' + this.tz * 37 + 'px)'
      }
      if (e.pointerId === this.looking) {
        const speed = e.pointerType === 'touch' ? 2.14 : 1.28
        this.dx += (e.clientX - this.lx) * speed
        this.dy += (e.clientY - this.ly) * speed
        this.lx = e.clientX
        this.ly = e.clientY
      }
    })
    const released = (e: PointerEvent) => {
      if (e.pointerId === this.moving) this.releaseStick()
      if (e.pointerId === this.looking) this.looking = undefined
    }
    canvas.addEventListener('pointerup', released)
    canvas.addEventListener('pointercancel', released)
    canvas.addEventListener('lostpointercapture', released)
    for (const el of document.querySelectorAll<HTMLButtonElement>('[data-pad]')) {
      if (el.dataset.pad === 'log') {
        el.addEventListener('click', () => {
          if (this.playing) this.action('log')
        })
        continue
      }
      el.addEventListener('pointerdown', (e) => {
        if (!this.playing) return
        e.preventDefault()
        const a = el.dataset.pad!
        if (a === 'run' || a === 'duck') {
          this.touchRun = a === 'run' && !this.touchRun
          this.touchDuck = a === 'duck' && !this.touchDuck
          document.querySelector('[data-pad=run]')?.classList.toggle('active', this.touchRun)
          document.querySelector('[data-pad=duck]')?.classList.toggle('active', this.touchDuck)
        } else this.action(a as Action)
      })
    }
  }
  releaseStick() {
    this.moving = undefined
    this.tx = this.tz = 0
    $('stick').classList.remove('held')
    $('stick').removeAttribute('style')
    $('thumb').removeAttribute('style')
  }
  fallback() {
    if (!this.playing || this.touch || this.dismissed) return
    this.dismissed = true
    $('dragHelp').hidden = false
    setTimeout(() => ($('dragHelp').hidden = true), 5000)
  }
  lock() {
    if (this.touch || document.pointerLockElement === this.canvas) return
    try {
      if (this.canvas.requestPointerLock) {
        const result = this.canvas.requestPointerLock()
        result?.catch(() => this.fallback())
      } else this.fallback()
    } catch {
      this.fallback()
    }
  }
  resume() {
    this.playing = true
    $('pad').hidden = !this.touch
    this.lock()
  }
  stop() {
    this.playing = this.lockAttempt = false
    this.keys.clear()
    this.dx = this.dy = 0
    this.looking = undefined
    this.releaseStick()
    $('pad').hidden = true
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
  }
  sample(dt: number) {
    const pressed = (s: string) => Number(this.keys.has(s))
    const k = pressed
    let x = k('KeyD') - k('KeyA') + this.tx
    let z = k('KeyS') - k('KeyW') + k('ArrowDown') - k('ArrowUp') + this.tz
    let yaw = this.dx * 0.0022 + (k('ArrowRight') - k('ArrowLeft')) * 2 * dt
    let pitch = this.dy * 0.0022 + (k('PageDown') - k('PageUp')) * 1.31 * dt
    this.dx = this.dy = 0
    const pad = navigator.getGamepads?.()[0]
    if (pad && pad.connected && pad.mapping === 'standard') {
      const dead = (a: number) => (Math.abs(a) > 0.16 ? (Math.sign(a) * (Math.abs(a) - 0.16)) / 0.84 : 0)
      x += dead(pad.axes[0])
      z += dead(pad.axes[1])
      yaw += dead(pad.axes[2]) * dt * 2.65
      pitch += dead(pad.axes[3]) * dt * 2.04
      this.gpRun = pad.buttons[10].pressed || pad.buttons[7].pressed
      this.gpDuck = pad.buttons[1].pressed
      const actions: Record<number, Action> = {
        0: 'use',
        2: 'torch',
        3: 'signal',
        4: 'chalk',
        8: 'log',
        9: 'pause',
      }
      for (const id of Object.keys(actions).map(Number)) {
        const down = Number(pad.buttons[id].pressed)
        if (down && !this.gameButtons[id]) this.action(actions[id])
        this.gameButtons[id] = down
      }
    } else this.gpDuck = this.gpRun = false
    const l = Math.max(1, Math.hypot(x, z))
    return {
      x: x / l,
      z: z / l,
      yaw: yaw * this.prefs.sensitivity,
      pitch: pitch * this.prefs.sensitivity * (this.prefs.invert ? -1 : 1),
      run: this.touchRun || this.gpRun || !!(k('ShiftLeft') || k('ShiftRight')),
      duck: this.touchDuck || this.gpDuck || !!(k('KeyC') || k('ControlLeft')),
    }
  }
}
