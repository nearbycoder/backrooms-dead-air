import { media } from './media'
import { offersHDR } from '../engine/display'
import { readRun } from '../game/save'
import { destinations } from '../world/outside/destinations'
import { sites } from '../world/sites'
import { names, escapeTip } from '../game/field-guide'
import { records } from '../game/tapes'
import { presets, coverageSamples, qualitySize, initialLevel } from '../engine/quality'
import { type Preferences, $, touchDevice, stamp } from './config'
import type { Session } from '../game/session'
import { icon } from './icons'
export type Screen =
  'continue' | 'settings' | 'guide' | 'about' | 'pause' | 'log' | 'lost' | 'won' | 'trailer' | 'error'
type Go =
  | 'abandon'
  | 'continue'
  | 'new'
  | 'seek'
  | 'tune'
  | 'broadcast'
  | 'resume'
  | 'back'
  | 'play'
  | 'quit'
  | 'fullscreen'
  | 'settings'
  | 'guide'
  | 'log'
  | 'retry'
function button(action: Go, text: string, cls = 'watch', glyph = '') {
  return (
    '<button class="' +
    (cls === 'bare' ? 'bare' : 'cta ' + cls) +
    '" data-to="' +
    action +
    '">' +
    (glyph ? icon(glyph) : '') +
    text +
    '</button>'
  )
}
export function heading(kicker: string, title: string) {
  return '<div class="kicker">' + kicker + '</div><h2 id="dialogTitle">' + title + '</h2>'
}
function row(name: string, right: string) {
  return '<div class="row"><span>' + name + '</span><span>' + right + '</span></div>'
}
function replay(id: string) {
  return (
    '<button type="button" data-replay="' +
    id +
    '" class="replay mono">' +
    icon('play') +
    'Watch recording</button>'
  )
}
export class Menus {
  modal = $<HTMLDialogElement>('modal')
  content = $('content')
  page?: Screen
  constructor(
    public prefs: Preferences,
    public game: () => Session | undefined,
    public change: () => void,
    public go: (a: Go) => void,
  ) {
    $('closeModal').onclick = () => go('back')
    this.modal.oncancel = (e) => {
      e.preventDefault()
      go('back')
    }
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) go('back')
      const trigger = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-replay]')
      if (trigger) this.replay(trigger)
      const button = (e.target as HTMLElement).closest<HTMLElement>('[data-to]')
      if (button) go(button.dataset.to as Go)
    })
  }
  private disposeAlbum?: () => void
  private replay(button: HTMLButtonElement) {
    this.content.querySelector('audio')?.pause()
    this.stopVideo()
    const video = document.createElement('video')
    video.controls = true
    video.playsInline = true
    video.className = 'tape'
    video.setAttribute('aria-label', button.closest('details')!.querySelector('summary')!.textContent!)
    const url = 'recordings/' + button.dataset.replay
    const track = document.createElement('track')
    track.kind = 'captions'
    track.label = 'English'
    track.srclang = 'en'
    track.src = media(url + '.vtt')
    video.append(track)
    video.volume = this.prefs.volume
    video.muted = !this.prefs.audio
    button.hidden = true
    button.after(video)
    video.src = media(url + '.mp4')
    if (this.prefs.subtitle || !this.prefs.audio) track.track.mode = 'showing'
    video.focus({ preventScroll: true })
    video.scrollIntoView({ block: 'nearest' })
    void video.play().catch(() => {
      /* Native controls are available if autoplay is disabled. */
    })
  }
  private stopVideo() {
    const video = this.content.querySelector('video')
    if (video) {
      video.pause()
      video.removeAttribute('src')
      video.load()
      if (video.classList.contains('tape')) {
        const trigger = video.previousElementSibling as HTMLButtonElement
        trigger.hidden = false
        video.remove()
      }
    }
  }
  hide() {
    this.disposeAlbum?.()
    this.disposeAlbum = undefined
    this.stopVideo()
    this.modal.close()
    this.page = undefined
    this.content.innerHTML = ''
  }
  open(page: Screen) {
    this.disposeAlbum?.()
    this.disposeAlbum = undefined
    this.stopVideo()
    this.page = page
    this.modal.classList.toggle('cinema', page === 'trailer')
    const g = this.game(),
      f = this.prefs
    let html = ''
    let plans: number[] = []
    if (page === 'continue') {
      const save = readRun()
      html =
        heading('Recorded on this device', 'Continue?') +
        (save
          ? row('Time recorded', stamp(save.time)) +
            row('Tapes recovered', save.tapes.length + ' / 8') +
            row('Master reels', save.reels.length + ' / 8')
          : '') +
        '<p>Pick up where you left off. Starting a new run erases this recording.</p>' +
        '<div class="stack">' +
        button('continue', 'Continue', 'play', 'play') +
        button('new', 'Start a new run') +
        '</div>'
    } else if (page === 'guide') {
      const mobile = f.touch || touchDevice()
      const ctrl = mobile
        ? [
            ['Walk', 'Drag on the left'],
            ['Look', 'Swipe on the right'],
            ['Interact', 'Hand'],
            ['Run or crouch', 'Tap the figure'],
            ['Find a tape', 'Signal'],
            ['Mark a wall', 'Chalk'],
            ['Tape log', 'Cassette'],
          ]
        : [
            ['Move', ['W', 'A', 'S', 'D']],
            ['Look', 'Mouse or drag'],
            ['Sprint / crouch', ['Shift', 'C']],
            ['Interact', ['E']],
            ['Flashlight', ['F']],
            ['Track a signal', ['R']],
            ['Mark a wall', ['Q']],
            ['Tape log', ['Tab']],
            ['Bounced light', ['G']],
            ['Pause', ['Esc']],
          ]
      html =
        heading('Field guide', 'How to play') +
        '<p>Go through STAFF ONLY at the back of the video store. Open the door marked KEEP CLOSED. Follow the static to a TV and pick up the tape beside it.</p>' +
        '<p>Collect a tape from each of eight districts, then answer a payphone. Listen for instructions on the way back to the store. You can wander for as long as you like.</p>' +
        '<p>The radio points straight at the signal. For help finding a way through the maze, turn on <b>Guide radio through passages</b> in Settings. The distance always measures a straight line.</p>' +
        '<p>Some doorways lead outside. Walk through one to explore, find a photograph and follow the signal back.</p>' +
        '<p>Eight enormous landmarks hold optional master reels. Choose Track master reels in the tape log to hunt for them. Recovering all eight changes the ending.</p>' +
        '<p>Open Channel 09 in the tape log to track 64 moving scenes. Center one and hold still for two seconds. Recording all eight in a district restores a message. Your album survives each run on this device when storage is available.</p>' +
        '<p>Something listens for running footsteps. Break its line of sight, switch off your light, and move quietly. Getting caught ends the run.</p>' +
        ctrl
          .map(([k, v]) =>
            row(k as string, Array.isArray(v) ? v.map((t) => '<kbd>' + t + '</kbd>').join(' ') : v),
          )
          .join('') +
        '<p class="fine">A standard controller also works. Use the sticks to move and look, A to interact, X for the flashlight, Y to track a signal, and Start to pause. Use the D-pad to navigate menus and adjust sliders. A selects and B goes back.</p>' +
        '<div class="tools">' +
        button('back', g?.live ? 'Back' : 'Got it', 'play') +
        '</div>'
    } else if (page === 'about') {
      html =
        heading('Dead Air', 'Backrooms') +
        '<p>October 14, 1998. You’re closing up After Hours Video when a tape comes through the return slot. Someone has filmed the stockroom from inside the wall.</p>' +
        '<p>Dead Air is an independent first-person survival horror game inspired by the Backrooms internet legend. The maze changes with every run.</p>' +
        '<p class="fine">This game includes sudden sounds, flashing lights and pursuit. You can reduce motion and disable flashes in Settings.</p>' +
        '<p class="fine">Built with Three.js, Blender and original light transport code. <a href="./lighting/" target="_blank" rel="noreferrer">Compare lighting in six scenes</a>. <a href="./licenses/ltc.txt" target="_blank" rel="noreferrer">Panel lighting credits</a>. Surface scans courtesy of <a href="https://polyhaven.com" target="_blank" rel="noreferrer">Poly Haven</a>. <a href="https://github.com/nearbycoder/backrooms-dead-air" target="_blank" rel="noreferrer">View on GitHub</a>.</p>' +
        '<div class="tools">' +
        button('guide', 'How to play') +
        button('back', 'Back', 'play') +
        '</div>'
    } else if (page === 'settings') {
      const toggle = (k: keyof Preferences, name: string) =>
        '<div class="row"><label for="' +
        k +
        '">' +
        name +
        '</label><input id="' +
        k +
        '" type="checkbox" ' +
        (f[k] ? 'checked' : '') +
        '/></div>'
      const slider = (k: keyof Preferences, name: string, min: number, max: number, step: number) =>
        '<div class="row"><label for="' +
        k +
        '">' +
        name +
        '</label><input id="' +
        k +
        '" type="range" min="' +
        min +
        '" max="' +
        max +
        '" step="' +
        step +
        '" value="' +
        f[k] +
        '"><output for="' +
        k +
        '"></output></div>'
      html =
        heading('System', 'Settings') +
        '<div class="quality-control"><div class="quality-header"><label for="quality">GPU quality</label><output id="gpuName" for="quality"></output></div>' +
        '<input type="range" id="quality" min="-1" max="5" step="1" value="' +
        f.quality +
        '">' +
        '<div class="quality-names"><span>Auto</span><span>Phone</span><span>Low</span><span>Balanced</span><span>High</span><span>Ultra</span><span>Native</span></div>' +
        '<p id="resolution" class="fine"></p></div>' +
        (offersHDR()
          ? toggle('hdr', 'HDR highlights') +
            (g?.engine.display.failed
              ? '<p class="fine">Extended output unavailable. Using standard display output.</p>'
              : '')
          : '') +
        toggle('showStats', 'Show frame rate') +
        toggle('bounce', 'Bounced light') +
        slider('brightness', 'Exposure', 0.51, 1.8, 0.01) +
        slider('fov', 'Field of view', 54, 95, 1) +
        slider('sensitivity', 'Look sensitivity', 0.25, 2.6, 0.05) +
        slider('bob', 'Camera motion', 0, 1, 0.01) +
        slider('film', 'Film grain', 0, 1, 0.01) +
        toggle('flashes', 'Light flashes') +
        toggle('guide', 'Guide radio through passages') +
        toggle('invert', 'Invert vertical look') +
        toggle('touch', 'Force touch controls') +
        toggle('audio', 'Game audio') +
        slider('volume', 'Volume', 0, 1, 0.01) +
        toggle('narration', 'Tape and payphone voices') +
        toggle('subtitle', 'Sound captions') +
        '<div class="tools">' +
        button('fullscreen', 'Fullscreen', 'watch', 'full') +
        button('back', 'Done', 'play') +
        '</div>'
    } else if (page === 'pause' && g) {
      html =
        heading('Recording paused', g.current.room.spec.name) +
        row('Time', stamp(g.time)) +
        row('Explored', Math.round(g.player.dist) + ' m') +
        row('Tapes recovered', g.tapes.size + ' / 8') +
        '<div class="stack">' +
        button('resume', 'Resume', 'play', 'play') +
        button('log', 'Tape log') +
        button('guide', 'How to play') +
        button('settings', 'Settings') +
        (g.saved ? button('quit', 'Save and return to menu') : '') +
        button('abandon', 'End run', 'bare') +
        '</div>'
    } else if (page === 'log' && g) {
      if (g.fallen) plans = g.plans.survey(g.seed, g.studied)
      html =
        heading('Field recordings', 'Tape log') +
        row('Found', g.tapes.size + ' / 8') +
        '<p>' +
        (g.exploration.ending
          ? 'Take the tapes to the return slot at the counter.'
          : g.exploration.called
            ? 'The staff door in the first hall is unlocked. Any service elevator will take you there.'
            : g.tapes.size === 8
              ? 'All eight tapes are here. Follow the ringing phone.'
              : 'Follow the static. Track the nearest missing tape with ' +
                (g.controls.touch ? 'the signal button.' : g.controls.signalKey + '.')) +
        '</p>' +
        g.channelUI.albumPanel(g) +
        (g.fallen || g.archive.count ? g.plans.planIndex(plans.length, g.archive) : '') +
        (g.hunt.encountered.size
          ? '<details class="entry" id="field-notes"><summary>Encounter notes<small>' +
            g.hunt.encountered.size +
            ' / 3</small></summary>' +
            [...g.hunt.encountered]
              .map((type) => '<p><b>' + names[type] + '</b><br>' + escapeTip[type] + '</p>')
              .join('') +
            '</details>'
          : '') +
        Object.entries(records)
          .map(([zone, entry], i) =>
            g.tapes.has(zone)
              ? '<details class="entry"><summary>0' +
                (i + 1) +
                '　' +
                entry.title +
                '<small>' +
                entry.district +
                '</small></summary><p>' +
                entry.fragment +
                '</p>' +
                replay('tape-' + zone) +
                '<p class="fine">' +
                entry.tip +
                '</p></details>'
              : row('0' + (i + 1) + '　' + entry.district, 'Missing'),
          )
          .join('') +
        (g.crossings.seen.size
          ? '<h3>Beyond the doors</h3>' +
            row('Photographs', g.crossings.photos.size + ' / 8') +
            '<p>Walk through an open doorway to cross. The signal tracks the photograph first, then the way back.</p>' +
            (g.crossings.photos.size < 8 && !g.world.outside
              ? '<div class="tools">' +
                button(
                  'seek',
                  g.exploration.beyond ? 'Track main signal' : 'Track a new doorway',
                  'play',
                  'signal',
                ) +
                '</div>'
              : '') +
            destinations
              .map((d, i) =>
                g.crossings.photos.has(d.id)
                  ? '<details class="entry"><summary>0' +
                    (i + 1) +
                    '　' +
                    d.card +
                    '<small>' +
                    d.title +
                    '</small></summary><figure class="print"><img width="792" height="594" loading="lazy" alt="' +
                    d.title +
                    '" src="' +
                    media('photos/' + d.id + '.webp') +
                    '"><figcaption>' +
                    d.memory +
                    '</figcaption></figure></details>'
                  : row(
                      '0' + (i + 1) + '　' + (g.crossings.seen.has(d.id) ? d.title : 'Unknown location'),
                      'Missing',
                    ),
              )
              .join('')
          : '') +
        '<h3>Master reels</h3>' +
        row('Recovered', g.reels.size + ' / 8') +
        '<p>Listen for a second signal at the center of eight impossible places. You can go home without these recordings.</p>' +
        (!g.world.outside && g.reels.size < 8
          ? '<div class="tools">' +
            button(
              'tune',
              g.exploration.bonus ? 'Track main signal' : 'Track master reels',
              'play',
              'signal',
            ) +
            '</div>'
          : '') +
        sites
          .map((loc, i) =>
            g.reels.has(loc.zone)
              ? '<details class="entry"><summary>0' +
                (i + 1) +
                '　' +
                loc.title +
                '<small>' +
                records[loc.zone].district +
                '</small></summary><p>' +
                loc.recording +
                '</p>' +
                replay('reel-' + loc.zone) +
                '</details>'
              : row('0' + (i + 1) + '　' + loc.title, 'Missing'),
          )
          .join('') +
        '<div class="tools">' +
        button('back', 'Back') +
        button('resume', 'Resume', 'play') +
        '</div>'
    } else if ((page === 'lost' || page === 'won') && g) {
      const win = page === 'won'
      html =
        heading(win ? 'End of tape' : 'Recording interrupted', win ? 'You made it out' : 'Signal lost') +
        '<p>' +
        (win
          ? g.reels.size === 8
            ? 'For the first time, the door opens onto daylight. The clock reads 11:01. The shop, and everything inside it, finally goes quiet.'
            : 'The bell above the store door rings. It’s closing time again. A new tape slides through the return slot.'
          : g.hunt.last
            ? names[g.hunt.last] +
              ' caught you in ' +
              g.current.room.spec.name +
              '. ' +
              escapeTip[g.hunt.last]
            : 'The next tape begins back at the video store.') +
        '</p>' +
        row('Time recorded', stamp(g.time)) +
        row('Distance', Math.round(g.player.dist) + ' m') +
        row('Sections visited', String(g.studied.size)) +
        (g.archive.count ? row('Floor plans across runs', g.archive.count + ' / 2,048') : '') +
        (g.filming.album.have.size
          ? row('Channel 09 across runs', g.filming.album.have.size + ' / 64')
          : '') +
        row('Encounters survived', String(g.hunt.escaped)) +
        row('Photographs', g.crossings.photos.size + ' / 8') +
        row('Master reels', g.reels.size + ' / 8') +
        row('Tapes recovered', g.tapes.size + ' / 8') +
        '<div class="stack">' +
        button('play', win ? 'New run' : 'Start over', 'play', 'play') +
        button('quit', 'Main menu') +
        '</div>'
    } else if (page === 'trailer') {
      html =
        '<h2 id="dialogTitle" hidden>Dead Air trailer</h2><video controls playsinline autoplay preload="metadata" poster="./art/column.webp" aria-label="Dead Air gameplay trailer"><track kind="captions" label="English" srclang="en" src="' +
        media('trailer.vtt') +
        '"></video>'
    } else if (page === 'error') {
      html =
        heading('Signal lost', 'Could not start') +
        '<p id="errorText"></p><div class="tools">' +
        button('quit', 'Main menu') +
        button('retry', 'Try again', 'play') +
        '</div>'
    }
    this.content.innerHTML = html
    if (page === 'trailer') {
      const video = this.content.querySelector('video')!
      const compact =
        matchMedia('(max-width: 960px)').matches ||
        (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
      video.muted = !f.audio
      video.volume = f.volume
      video.src = media((compact ? 'trailer-small' : 'trailer') + '.mp4')
      if (!f.audio) video.textTracks[0].mode = 'showing'
    }
    if (page === 'log') {
      if (g) this.disposeAlbum = g.channelUI.bindAlbum(g)
      if (g) g.plans.bindSurvey(plans, g.archive.plans)
      for (const row of this.content.querySelectorAll<HTMLDetailsElement>('details')) {
        row.ontoggle = () => {
          if (!row.open && row.querySelector('video')) this.stopVideo()
        }
      }
    }
    if (page === 'settings') this.bindSettings()
    if (!this.modal.open) this.modal.showModal()
    this.modal.scrollTop = 0
    const primary = this.content.querySelector<HTMLElement>('button.play')
    const padFocus = document.body.classList.contains('using-pad')
      ? this.content.querySelector<HTMLElement>('input:enabled,button:enabled,video[controls],summary')
      : null
    const initial = padFocus ?? primary
    initial?.focus({ preventScroll: true })
    this.modal.scrollTop = 0
  }
  bindSettings() {
    const f = this.prefs
    for (const input of this.content.querySelectorAll<HTMLInputElement>('input')) {
      const sync = () => {
        if (input.type !== 'range') return
        const n = Number(input.value),
          id = input.id
        input.style.setProperty(
          '--amt',
          (100 * (n - Number(input.min))) / (Number(input.max) - Number(input.min)) + '%',
        )
        if (id === 'quality') {
          const engine = this.game()?.engine
          const active = n === -1 ? (engine?.auto ? engine.level : initialLevel()) : n
          const name = presets[active].name
          const size = qualitySize(
            active,
            window.innerWidth,
            window.innerHeight,
            devicePixelRatio,
            engine?.gl.capabilities.maxTextureSize,
            n === -1 ? engine?.adaptive.scale : 1,
          )
          const display = (n === -1 ? 'Auto · ' : '') + name
          $('gpuName').textContent = display
          input.setAttribute('aria-valuetext', display)
          $('resolution').textContent =
            size.width +
            ' × ' +
            size.height +
            ' px · ' +
            (n === -1
              ? 'Adapts to frame time.'
              : active === 0
                ? 'Lowest load. Baked light and simple shadows.'
                : active === 5
                  ? coverageSamples(
                      active,
                      size.width,
                      size.height,
                      !!engine?.supportsCoverage,
                      matchMedia('(pointer:coarse)').matches,
                    )
                    ? 'Full display resolution with 4× MSAA.'
                    : 'Full display resolution and maximum effects.'
                  : 'Tunes shadows, reflections and light samples.')
        } else {
          input.parentElement!.querySelector('output')!.textContent =
            id === 'fov'
              ? n + '°'
              : id === 'sensitivity' || id === 'brightness'
                ? n.toFixed(2) + '×'
                : Math.round(n * 100) + '%'
        }
      }
      sync()
      input.oninput = () => {
        Object.assign(f, { [input.id]: input.type === 'checkbox' ? input.checked : Number(input.value) })
        this.change()
        sync()
      }
    }
  }
}
