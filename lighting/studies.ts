const studies = [
  {
    id: 'lobby',
    place: 'The Threshold',
    effect: 'Bounced light',
    before: 'Direct only',
    after: 'With bounce',
    text: 'Look above the stack of chairs. Light reflected by the carpet and yellow walls reaches the ceiling between the fluorescent panels. Press G in the game to try it yourself.',
  },
  {
    id: 'hall',
    place: 'Filtration Hall',
    effect: 'Volumetric light',
    before: 'Clear air',
    after: 'Scattering',
    text: 'Sunlight catches the air under each arch. The columns break up the shafts, leaving a clear line of shadow across the empty pool.',
  },
  {
    id: 'bath',
    place: 'Lantern Bath',
    effect: 'Stained glass',
    before: 'Clear glass',
    after: 'Stained glass',
    text: 'The pattern overhead filters the sun on its way to the water. Follow the amber ring from the skylight to the ripples around the swans.',
  },
  {
    id: 'pipes',
    place: 'Pipe Dreams',
    effect: 'Flashlight',
    before: 'Light off',
    after: 'Light on',
    text: 'The pipes cut into the beam. A second camera looks down the flashlight and estimates how much light the surfaces send back into the room.',
  },
  {
    id: 'relay',
    place: 'Channel Six',
    effect: 'Wet reflections',
    before: 'Probes only',
    after: 'Planar reflections',
    text: 'Find the red station sign in the puddle on the right. A reflected camera keeps the letters aligned with the roof as you walk.',
  },
  {
    id: 'field',
    place: 'Sunday League',
    effect: 'Doorway light',
    before: 'No spill',
    after: 'Transmitted light',
    text: 'The sunset reaches through the doorway before you step outside. Its angle comes from the ballpark. The walls in this hall decide where it stops.',
  },
] as const
const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const wipe = get<HTMLInputElement>('wipe'),
  compare = get('compare'),
  images = get('images')
const status = get('status'),
  retry = get<HTMLButtonElement>('retry'),
  expand = get<HTMLButtonElement>('expand')
const num = (i: number) => String(i).padStart(2, '0')
const root = './frames/'
const frame = (key: string) => root + key + '.webp?light=' + import.meta.env.STUDY_VERSION
// Keep every caption in the same grid cell so the controls stay still
// when a newly selected scene has a shorter description.
const note = document.querySelector<HTMLElement>('.notes')!
for (const scene of studies) {
  const spacer = note.cloneNode(true) as HTMLElement
  spacer.classList.add('measure')
  spacer.removeAttribute('aria-live')
  spacer.setAttribute('aria-hidden', 'true')
  for (const element of spacer.querySelectorAll<HTMLElement>('[id]')) {
    element.textContent = scene[element.id === 'caption' ? 'text' : (element.id as 'place' | 'effect')]
    element.removeAttribute('id')
  }
  note.after(spacer)
}
const tabs = studies.map((scene, i) => {
  const button = document.createElement('button')
  button.type = 'button'
  button.setAttribute('aria-label', scene.effect + ' in ' + scene.place)
  const thumb = new Image(112, 63)
  thumb.alt = ''
  thumb.src = frame(scene.id + '-mini')
  const name = document.createElement('span')
  name.textContent = scene.effect
  const count = document.createElement('small')
  count.textContent = num(i + 1)
  button.append(thumb, count, name)
  get('playlist').append(button)
  button.onclick = () => {
    if (active === i && !retry.hidden) void select(i)
    else location.hash = scene.id
  }
  return button
})
let active = -1,
  pending = 0
let lowResolution = false
function compact() {
  const network = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  return (
    !!network?.saveData || (innerWidth < 760 && !expanded) || compare.clientWidth * devicePixelRatio <= 960
  )
}
function slide() {
  compare.style.setProperty('--cut', wipe.value + '%')
  const choice = studies[active]
  wipe.setAttribute(
    'aria-valuetext',
    wipe.value + '% ' + choice.before + ', ' + (100 - wipe.valueAsNumber) + '% ' + choice.after,
  )
}

// Firefox may keep a damaged HTTP 200 response in the image cache.
// Give only that file a new URL on its next attempt.
const retries = new Map<string, number>()
function layer(key: string, label: string, side: 'off' | 'on') {
  const wrapper = document.createElement('div')
  wrapper.className = side
  const tag = document.createElement('span')
  tag.textContent = label
  const image = new Image()
  image.width = 1920
  image.height = 1080
  image.draggable = false
  image.alt = ''
  const file = key + '-' + side + (lowResolution ? '-small' : '')
  const attempt = retries.get(file) ?? 0
  image.src = frame(file) + (attempt ? '&retry=' + attempt : '')
  const width = lowResolution ? 960 : 1920
  const ready = image
    .decode()
    .then(() => {
      if (image.naturalWidth !== width || image.naturalHeight !== (width * 9) / 16)
        throw new Error('Unexpected frame size')
    })
    .catch((error) => {
      retries.set(file, attempt + 1)
      throw error
    })
  wrapper.append(image, tag)
  return { wrapper, ready }
}

// Present a complete pair atomically. A slow response can never overwrite
// a newer selection, including when a phone rotates during a download.
async function select(i: number) {
  const task = ++pending,
    scene = studies[i]
  lowResolution = compact()
  retry.hidden = true
  const change = active !== i
  if (change) {
    active = i
    wipe.value = '44'
    tabs.forEach((b, k) => b.setAttribute('aria-pressed', String(i === k)))
    get('index').textContent = num(i + 1) + ' / ' + num(studies.length)
    get('place').textContent = scene.place
    get('effect').textContent = scene.effect
    get('caption').textContent = scene.text
    wipe.setAttribute('aria-label', 'Compare ' + scene.effect.toLowerCase() + ' in ' + scene.place)
    slide()
  }
  compare.setAttribute('aria-busy', 'true')
  status.textContent = 'Loading frames…'
  const off = layer(scene.id, scene.before, 'off'),
    on = layer(scene.id, scene.after, 'on')
  try {
    await Promise.all([off.ready, on.ready])
    if (task !== pending) return
    images.replaceChildren(on.wrapper, off.wrapper)
    status.textContent = ''
    compare.dataset.ready = 'true'
    compare.dataset.scene = scene.id
  } catch {
    if (task !== pending) return
    compare.dataset.ready = 'false'
    images.replaceChildren()
    status.textContent = 'Could not load this pair.'
    retry.hidden = false
  } finally {
    if (task === pending) compare.setAttribute('aria-busy', 'false')
  }
}
function route() {
  const i = Math.max(
    0,
    studies.findIndex((s) => '#' + s.id === location.hash),
  )
  if (active !== i) void select(i)
}
let expanded = false
function magnify() {
  expanded = !expanded
  document.body.classList.toggle('expanded', expanded)
  for (const panel of document.querySelectorAll<HTMLElement>('header,.notes,nav,footer'))
    panel.inert = expanded
  expand.setAttribute('aria-pressed', String(expanded))
  expand.querySelector('span')!.textContent = expanded ? 'Close' : 'Expand'
  if (lowResolution !== compact()) void select(active)
}
function start() {
  if (active !== -1) return
  wipe.oninput = slide
  retry.onclick = () => void select(active)
  expand.onclick = magnify
  window.addEventListener('hashchange', route)
  window.addEventListener('resize', () => {
    if (lowResolution !== compact()) void select(active)
  })
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && expanded) {
      magnify()
      expand.focus()
      return
    }
    if (e.target === wipe || e.metaKey || e.ctrlKey || e.altKey) return
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0
    if (!step || expanded) return
    e.preventDefault()
    const next = (active + step + studies.length) % studies.length
    location.hash = studies[next].id
    if (tabs.includes(document.activeElement as HTMLButtonElement)) tabs[next].focus()
  })
  route()
}

// In WebKit the module can run before the stylesheet has arrived.
// The unstyled viewer spans the viewport and would request larger files.
const stylesheet = document.querySelector<HTMLLinkElement>('link[rel="stylesheet"]')
if (stylesheet && !stylesheet.sheet && document.readyState !== 'complete') {
  stylesheet.addEventListener('load', start, { once: true })
  window.addEventListener('load', start, { once: true })
} else start()
