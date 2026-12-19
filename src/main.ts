import { readRun, forgetRun, type Save } from './game/save'
import './style.css'
import './game.css'
import { menuController } from './ui/controller'
import { media } from './ui/media'
import { icons } from './ui/icons'
import { readSettings, saveSettings, $ } from './ui/config'
import { Menus, type Screen } from './ui/menus'
import { Sound } from './game/audio'
import type { Session, UIScreen } from './game/session'
const prefs = readSettings()
let game: Session | undefined
let ready: Promise<Session> | undefined
const sound = new Sound(prefs)
let menuSound = false
let ticket = 0
let previous: Screen | undefined
const scenes = [
  ['The Threshold', ''],
  ['The Poolrooms', 'pool.webp'],
  ['Pipe Dreams', 'pipes.webp'],
  ['The Inner Court', 'hotel.webp'],
  ['After Hours Video', 'store.webp'],
]
let current = 0
icons()
$('thumbs').innerHTML = scenes
  .map(
    ([name, img], i) =>
      '<button class="thumb" data-view="' +
      i +
      '" aria-label="Show ' +
      name +
      '" aria-pressed="' +
      (i === 0) +
      '"><img alt="" src="' +
      (i ? media('mini-' + img) : './art/mini.webp') +
      '"></button>',
  )
  .join('')
const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('.thumb'))
const layers = [document.querySelector<HTMLImageElement>('#cover')!]
function show(n: number) {
  const i = (current = (n + scenes.length) % scenes.length)
  if (!layers[i]) {
    const img = new Image()
    img.className = 'scene'
    img.alt = ''
    img.src = media(scenes[i][1])
    $('scenes').append(img)
    layers[i] = img
  }
  const display = () => {
    if (i !== current) return
    for (const [j, btn] of buttons.entries()) {
      btn.setAttribute('aria-pressed', String(j === i))
      layers[j]?.classList.toggle('shown', j === i)
    }
    $('viewNumber').textContent = String(i + 1).padStart(2, '0')
    $('viewName').textContent = scenes[i][0]
  }
  if (layers[i].complete) display()
  else layers[i].onload = display
  sound.click()
}
buttons.forEach((el, i) => (el.onclick = () => show(i)))
$('prev').onclick = () => show(current - 1)
$('next').onclick = () => show(current + 1)
window.addEventListener('keydown', (e) => {
  if (game?.live || menus.modal.open || !$('loading').hidden) return
  if (e.key === 'ArrowLeft') show(current - 1)
  if (e.key === 'ArrowRight') show(current + 1)
})
let touchStart = 0
$('home').addEventListener(
  'touchstart',
  (e) => {
    touchStart = e.touches[0].clientX
  },
  { passive: true },
)
$('home').addEventListener(
  'touchend',
  (e) => {
    const dx = e.changedTouches[0].clientX - touchStart
    if (Math.abs(dx) > 70) show(current - Math.sign(dx))
  },
  { passive: true },
)
function atmosphere() {
  $('soundLabel').textContent = menuSound ? 'Sound on' : 'Sound off'
  $('sound').setAttribute('aria-pressed', String(menuSound))
  if (!game?.live) sound.setMode(menuSound ? 'menu' : 'silence')
}
$('sound').onclick = () => {
  menuSound = !menuSound
  if (menuSound && !prefs.audio) {
    prefs.audio = true
    saveSettings(prefs)
  }
  atmosphere()
}
function load(v: number, label?: string) {
  const n = Math.round(Math.min(1, v) * 100)
  $('progress').style.width = n + '%'
  $('percent').textContent = n + '%'
  if (label) $('loadLabel').textContent = label
}
function home() {
  ticket++
  game?.quit()
  $('game').hidden = $('loading').hidden = true
  $('home').hidden = false
  menus.hide()
  atmosphere()
}
function error(e: unknown) {
  console.error(e)
  home()
  menus.open('error')
  const text = e instanceof Error ? e.message : ''
  if (/graphics context lost/i.test(text)) {
    ready = undefined
    const help = $('errorText')
    const retry = menus.content.querySelector<HTMLButtonElement>('[data-to=retry]')!
    help.textContent = 'Your graphics card stopped responding. Waiting for the browser to reconnect.'
    retry.disabled = true
    const restore = () => {
      if (!help.isConnected) return
      help.textContent =
        'Graphics restored. ' +
        (readRun() ? 'Your last recording is saved on this device.' : 'You can start a new recording.')
      retry.disabled = false
      retry.onclick = null
      retry.textContent = 'Try again'
    }
    if (game?.engine.gl.getContext().isContextLost()) {
      $('world').addEventListener('webglcontextrestored', restore, { once: true })
      window.setTimeout(() => {
        if (help.isConnected && retry.disabled) {
          help.textContent = 'The graphics card is still unavailable. Reload to reconnect.'
          retry.disabled = false
          retry.textContent = 'Reload'
          retry.onclick = (e) => {
            e.stopPropagation()
            location.reload()
          }
        }
      }, 8000)
    } else restore()
    return
  }
  $('errorText').textContent = /webgl|graphics/i.test(text)
    ? 'This game requires WebGL 2. Check that graphics acceleration is on, then reload the page.'
    : 'A game file could not be loaded. Check your connection and try again.'
}
async function play(save?: Save) {
  const id = ++ticket
  menus.hide()
  $('home').hidden = true
  $('loading').hidden = $('game').hidden = false
  sound.setMode('play')
  sound.click()
  load(0.02, 'Loading tape')
  try {
    if (!ready) {
      ready = import('./game/session').then(async ({ Session }) => {
        const session = game ?? new Session(prefs, sound, gameMenu, error)
        game = session
        await session.init((n) => load(0.06 + n * 0.51, 'Preparing film'), !save)
        if (import.meta.env.DEV) Object.assign(window, { game: session })
        return session
      })
      ready.catch(() => {
        ready = undefined
      })
    }
    const session = await ready
    if (id !== ticket) return
    load(0.62, save ? 'Resuming the recording' : 'Opening the store')
    await session.begin((n) => load(n), save)
    if (id !== ticket) return
    load(1, 'Playing')
    $('loading').hidden = true
  } catch (e) {
    if (id === ticket) error(e)
  }
}
function gameMenu(page: UIScreen) {
  if (page === 'fullscreen') {
    void fullscreen()
    return
  }
  previous = undefined
  menus.open(page)
}
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    $('notice').hidden = false
    $('notice').textContent = 'Fullscreen is unavailable in this browser.'
    setTimeout(() => ($('notice').hidden = true), 3000)
  }
}
const menus = new Menus(
  prefs,
  () => game,
  () => {
    saveSettings(prefs)
    game?.updatePrefs()
    if (!prefs.audio) menuSound = false
    if (!game?.live) atmosphere()
  },
  (a) => {
    if (a === 'continue') {
      void play(readRun())
      return
    }
    if (a === 'new') {
      forgetRun()
      void play()
      return
    }
    if (a === 'quit') {
      home()
      return
    }
    if (a === 'abandon') {
      forgetRun()
      home()
      return
    }
    if (a === 'retry') {
      void play(readRun())
      return
    }
    if (a === 'play') {
      void play()
      return
    }
    if (a === 'fullscreen') {
      void fullscreen()
      return
    }
    if (a === 'broadcast') {
      if (!game) return
      game.exploration.tune(false, false, !game.exploration.broadcast)
      game.message(
        game.exploration.broadcast
          ? 'Channel 09  ·  Follow the signal and hold the camera steady.'
          : 'Tuned to the main signal.',
        3.3,
      )
      menus.hide()
      game.resume()
      return
    }
    if (a === 'seek') {
      if (!game) return
      game.exploration.tune(false, !game.exploration.beyond)
      game.message(
        game.exploration.beyond ? 'Searching for another doorway.' : 'Tuned to the main signal.',
        2.4,
      )
      menus.hide()
      game.resume()
      return
    }
    if (a === 'tune') {
      if (!game) return
      if (game.fallen) {
        game.exploration.tune(!game.exploration.bonus)
        game.message(game.exploration.bonus ? 'Tuned to master reels.' : 'Tuned to the main signal.', 2.4)
      } else game.message('The signal is silent in the store.')
      menus.hide()
      game.resume()
      return
    }
    if (a === 'resume') {
      menus.hide()
      game?.resume()
      return
    }
    if (a === 'back') {
      if (game?.gameOver && menus.page !== 'lost' && menus.page !== 'won') {
        menus.open(game.won ? 'won' : 'lost')
        return
      }
      if (previous) {
        const dest = previous
        previous = undefined
        menus.open(dest)
        return
      }
      if (game?.gameOver) {
        home()
        return
      }
      menus.hide()
      if (game?.live) game.resume()
      else atmosphere()
      return
    }
    previous = menus.page
    menus.open(a)
  },
)
$('play').onclick = () => {
  previous = undefined
  if (readRun()) menus.open('continue')
  else void play()
}
$('how').onclick = () => {
  previous = undefined
  menus.open('guide')
}
$('about').onclick = () => {
  previous = undefined
  menus.open('about')
}
$('settings').onclick = () => {
  previous = undefined
  menus.open('settings')
}
$('trailer').onclick = () => {
  previous = undefined
  sound.setMode('silence')
  menus.open('trailer')
}
$('cancelLoad').onclick = home
document.addEventListener('visibilitychange', () => {
  if (document.hidden) menus.content.querySelector('video')?.pause()
  if (!game?.live && !menus.modal.open) {
    if (document.hidden) sound.setMode('silence')
    else atmosphere()
  }
})

// The cover can finish painting before the module arrives on a slow connection.
$('home').removeAttribute('inert')
menuController(() => !!game?.controls.playing)
