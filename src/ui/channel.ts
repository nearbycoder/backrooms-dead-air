import type { Session } from '../game/session'
import { captions, lastFrame, messages } from '../game/transmissions'
import { records } from '../game/tapes'
import { districts } from '../world/annex/library'
import { icon } from './icons'

const num = (n: number) => String(n + 1).padStart(2, '0')

export function albumPanel(g: Session) {
  const { album } = g.filming
  const active = g.exploration.broadcast
  const hint = !album.persistent
    ? 'Your album will last for this session only.'
    : !album.pictures
      ? 'This browser can save frame numbers only.'
      : 'Your frames stay on this device across runs.'
  const tuning = !g.fallen
    ? 'The signal starts beyond the staff door.'
    : g.world.outside
      ? 'The signal will return inside the maze.'
      : g.exploration.ending
        ? 'The signal has gone quiet.'
        : ''
  return `<details id="channel-log" class="entry">
    <summary>Channel 09 <small>${album.have.size} / 64</small></summary>
    <p class="fine">Center a moving scene in your view and hold still for two seconds. Each set of eight restores a message. ${hint}</p>
    ${album.complete ? `<p>${lastFrame}</p>` : tuning ? `<p class="fine">${tuning}</p>` : `<button class="album-action mono" data-to="broadcast">${icon('signal')}${active ? 'Track main signal' : 'Track Channel 09'}</button>`}
    <div class="survey-controls">
      <select aria-label="Channel 09 district">${districts.map((d, n) => `<option value="${n}">${records[d].district} · ${album.count(n)} / 8</option>`).join('')}</select>
      <button aria-label="Previous district">${icon('left')}</button>
      <button aria-label="Next district">${icon('right')}</button>
    </div>
    <div class="contact-sheet" aria-label="Recorded scenes"></div>
    <figure aria-live="polite" class="channel-print"></figure>
    <div class="recovered"></div>
  </details>`
}

// Read one strip of eight only while it is open. Nothing in the contact
// sheet makes a network request until the player replays a recovered call.
export function bindAlbum(g: Session) {
  const panel = document.querySelector<HTMLDetailsElement>('#channel-log')
  if (!panel) return
  const album = g.filming.album
  const pick = panel.querySelector('select')!
  const [prev, next] = panel.querySelectorAll<HTMLButtonElement>('.survey-controls button')
  const sheet = panel.querySelector<HTMLElement>('.contact-sheet')!
  const print = panel.querySelector('figure')!
  const reward = panel.querySelector<HTMLElement>('.recovered')!
  let selected = [...album.have].at(-1) ?? -1
  pick.value = String(selected >= 0 ? selected >> 3 : 0)
  let urls = new Map<number, string>(),
    epoch = 0
  function dispose() {
    epoch++
    const sound = panel!.querySelector('audio')
    if (sound) {
      sound.pause()
      sound.removeAttribute('src')
      sound.load()
      sound.remove()
    }
    for (const url of urls.values()) URL.revokeObjectURL(url)
    urls = new Map()
    sheet.replaceChildren()
    print.replaceChildren()
    reward.replaceChildren()
  }
  function select(slot: number) {
    selected = slot
    for (const b of sheet.querySelectorAll('button'))
      b.setAttribute('aria-pressed', String(Number(b.dataset.frame) === slot))
    if (slot < 0) {
      print.hidden = true
      return
    }
    print.hidden = false
    const [title, caption] = captions[slot]
    print.innerHTML = `<img alt="${title}" hidden><figcaption><strong>${num(slot)}　${title}</strong>${caption}</figcaption>`
    const url = urls.get(slot)
    if (url) {
      const img = print.querySelector('img')!
      img.src = url
      img.hidden = false
    }
  }
  function reveal() {
    dispose()
    if (!panel!.open) return
    const chapter = Number(pick.value),
      start = chapter * 8,
      stamp = epoch
    if (selected < start || selected >= start + 8)
      selected = [...album.have].reverse().find((n) => n >> 3 === chapter) ?? -1
    for (let i = start; i < start + 8; i++) {
      const have = album.have.has(i)
      const b = document.createElement('button')
      b.disabled = !have
      b.setAttribute(
        'aria-label',
        have ? 'Frame ' + num(i) + ', ' + captions[i][0] : 'Frame ' + num(i) + ', missing',
      )
      b.dataset.frame = String(i)
      b.innerHTML = '<span>' + num(i) + '</span>'
      sheet.append(b)
      if (have) {
        b.onclick = () => select(i)
        void album.picture(i).then((blob) => {
          if (!blob || stamp !== epoch || !b.isConnected) return
          const url = URL.createObjectURL(blob)
          urls.set(i, url)
          const thumb = new Image()
          thumb.alt = ''
          thumb.src = url
          b.prepend(thumb)
          if (i === selected) select(i)
        })
      }
    }
    select(selected)
    if (album.count(chapter) < 8) {
      reward.innerHTML =
        '<p class="fine">Message ' +
        num(chapter) +
        '　·　' +
        (8 - album.count(chapter)) +
        ' frames missing</p>'
    } else {
      reward.innerHTML =
        `<p>“${messages[chapter]}”</p>` +
        (g.prefs.audio
          ? `<button class="album-action mono">${icon('play')}Play message ${num(chapter)}</button>`
          : '')
      const button = reward.querySelector('button')
      if (button)
        button.onclick = () => {
          let voice = reward.querySelector('audio')
          if (!voice) {
            panel!.closest('#content')?.querySelector('video')?.pause()
            voice = new Audio('./media/recordings/channel-' + (chapter + 1) + '.mp3')
            voice.volume = g.prefs.volume
            reward.append(voice)
            voice.onpause = voice.onended = () => {
              button.innerHTML = icon('play') + 'Play message ' + num(chapter)
            }
            voice.onplay = () => {
              button.innerHTML = icon('pause') + 'Pause message ' + num(chapter)
            }
          }
          if (!voice.paused) voice.pause()
          else
            void voice.play().catch(() => {
              button.textContent = 'Audio unavailable'
            })
        }
    }
  }
  pick.onchange = reveal
  const move = (dir: number) => {
    pick.value = String((Number(pick.value) + 8 + dir) % 8)
    reveal()
  }
  prev.onclick = () => move(-1)
  next.onclick = () => move(1)
  panel.addEventListener('toggle', reveal)
  return dispose
}
