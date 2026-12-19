// One edge detector shared by play and menus. A held A or Start must not
// activate the page or object that appears immediately after the press.
import { $ } from './config'

let held = 0
let index = -1
let available = true

export function readPad() {
  if (!available) return
  try {
    const pads = navigator.getGamepads?.()
    if (pads) {
      const usable = (pad: Gamepad | null) =>
        pad?.connected && pad.mapping === 'standard' && pad.axes.length >= 4 && pad.buttons.length >= 16
      if (usable(pads[index])) return pads[index]!
      for (const pad of pads)
        if (pad && usable(pad)) {
          held = 0
          index = pad.index
          return pad
        }
    }
  } catch {
    // A permissions policy may disable this API. Other inputs still work.
    available = false
  }
  held = 0
  index = -1
}

export function buttonEdges(pad: Gamepad) {
  let bits = 0
  for (let n = 0; n < 16; n++) if (pad.buttons[n].pressed) bits |= 1 << n
  const edges = bits & ~held
  held = bits
  return edges
}

function focus(el: HTMLElement) {
  el.focus({ preventScroll: true })
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

function choose(el: HTMLElement, amount: number) {
  if (el instanceof HTMLInputElement && el.type === 'range') {
    if (amount > 0) el.stepUp()
    else el.stepDown()
    el.dispatchEvent(new Event('input', { bubbles: true }))
  } else if (el instanceof HTMLInputElement && el.type === 'checkbox') {
    if (el.checked !== amount > 0) el.click()
  } else if (el instanceof HTMLSelectElement) {
    el.selectedIndex = Math.max(0, Math.min(el.options.length - 1, el.selectedIndex + amount))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  } else if (el instanceof HTMLVideoElement && Number.isFinite(el.duration)) {
    el.currentTime = Math.max(0, Math.min(el.duration, el.currentTime + amount * 5))
  } else return false
  return true
}

function activate(el: HTMLElement) {
  if (el instanceof HTMLVideoElement) {
    if (el.paused) void el.play().catch(() => {})
    else el.pause()
  } else if (el instanceof HTMLSelectElement) {
    if (el.selectedIndex === el.options.length - 1) el.selectedIndex = -1
    choose(el, 1)
  } else el.click()
}

const selector = 'button:enabled,input:enabled,select:enabled,summary,video[controls]'
export function menuController(playing: () => boolean) {
  const modal = $<HTMLDialogElement>('modal')
  let raf = 0,
    repeat = 0,
    previous = 0,
    lastTime = 0
  let root: HTMLElement | undefined
  function update(time: number) {
    raf = 0
    if (playing()) {
      raf = requestAnimationFrame(update)
      root = undefined
      return
    }
    const pad = readPad()
    if (!pad) {
      document.body.classList.remove('using-pad')
      return
    }
    raf = requestAnimationFrame(update)
    const pushed = buttonEdges(pad)
    // A shader compilation or a suspended tab can take longer than the
    // initial repeat delay. Count time only while we're sampling the pad.
    const elapsed = Math.min(92, Math.max(0, time - lastTime))
    lastTime = time
    if (document.hidden || !document.hasFocus()) {
      root = undefined
      return
    }
    const keys = pad.buttons
    const vertical =
      keys[12].pressed || pad.axes[1] < -0.56 ? -1 : keys[13].pressed || pad.axes[1] > 0.56 ? 1 : 0
    const horizontal =
      keys[14].pressed || pad.axes[0] < -0.56 ? -2 : keys[15].pressed || pad.axes[0] > 0.56 ? 2 : 0
    const dir = vertical || horizontal
    const page = modal.open ? $('content') : $('loading').hidden ? $('home') : $('loading')
    const first = page !== root
    root = page
    if (first) {
      previous = dir
      repeat = 420
    } else repeat -= elapsed
    const step = dir !== previous || repeat <= 0
    if (step) repeat = dir === previous ? 125 : 400
    previous = dir
    if (modal.open && Math.abs(pad.axes[3]) > 0.25) modal.scrollTop += pad.axes[3] * 11
    if (!pushed && !(dir && step)) return
    document.body.classList.add('using-pad')
    if (pushed & (1 << 1)) {
      if (modal.open) $('closeModal').click()
      else if (!$('loading').hidden) $('cancelLoad').click()
      return
    }
    if (pushed & (1 << 9)) {
      if (page.id === 'home') $('play').click()
      else page.querySelector<HTMLElement>('[data-to=resume],[data-to=continue]')?.click()
      return
    }
    if (pushed & (1 << 8) && page.querySelector('#plan-log, .entry, #plan-index')) {
      page.querySelector<HTMLElement>('[data-to=resume]')?.click()
      return
    }
    const list = Array.from(page.querySelectorAll<HTMLElement>(selector)).filter(
      (x) => x.getClientRects().length,
    )
    if (!list.length) return
    const el = document.activeElement as HTMLElement
    const defaultButton = page.id === 'home' ? $('play') : list[0]
    const at = list.indexOf(el)
    const current = at >= 0 ? el : defaultButton
    if (at < 0) focus(current)
    if (pushed & 1) activate(current)
    else if (dir && step) {
      if (Math.abs(dir) === 2 && choose(current, Math.sign(dir))) return
      focus(list[(list.indexOf(current) + Math.sign(dir) + list.length) % list.length])
    }
  }
  const listen = () => {
    if (!raf && readPad()) raf = requestAnimationFrame(update)
  }
  window.addEventListener('gamepadconnected', listen)
  const mouse = () => document.body.classList.remove('using-pad')
  window.addEventListener('pointerdown', mouse, true)
  window.addEventListener('keydown', mouse, true)
  listen()
}
