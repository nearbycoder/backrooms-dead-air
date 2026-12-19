import type { Archive } from '../game/archive'
import { identify } from '../world/distribution'
import { annexIndex, districtOf, districts, perDistrict, wings } from '../world/annex/library'
import { generate } from '../world/catalog'
import { records } from '../game/records'
import { icon } from './icons'

// A survey covers the 2,048 measured floor plans. A second visit elsewhere
// under another rotation, doorway configuration or prop seed counts once.
export function survey(seed: number, seen: ReadonlySet<string>) {
  const unique = new Set<number>()
  for (const k of seen) {
    if (typeof k !== 'string' || !k.includes(',')) continue
    const [x, z] = k.split(',').map(Number)
    if (!Number.isInteger(x) || !Number.isInteger(z)) continue
    const id = annexIndex(identify(seed, x, z).name)
    if (id >= 0) unique.add(id)
  }
  return [...unique].reverse()
}
export function planIndex(count: number, archive: Archive) {
  return (
    '<details class="entry" id="survey"><summary>Floor plans<small>' +
    count +
    ' / ' +
    wings.length.toLocaleString('en-US') +
    '</small></summary>' +
    '<p class="fine">Each sketch counts once, even if you find the same room twice. Doorways can change.</p>' +
    (archive.count
      ? '<div class="plan-scope"><button aria-pressed="' +
        !!count +
        '" ' +
        (count ? '' : 'disabled') +
        '>This run · ' +
        count +
        '</button><button aria-pressed="' +
        !count +
        '">All runs · ' +
        archive.count +
        '</button></div>' +
        '<div class="survey-controls"><select aria-label="Filter by district"></select>' +
        '<button aria-label="Previous plan">' +
        icon('left') +
        '</button><button aria-label="Next plan">' +
        icon('right') +
        '</button></div>' +
        '<figure class="blueprint"><figcaption aria-live="polite"><span id="plan-number"></span><strong></strong></figcaption>' +
        '<svg role="img" viewBox="-12 -12 24 24" aria-label="Discovered floor plan"></svg>' +
        '<div><span id="plan-wing"></span><span id="plan-current"></span></div>' +
        '<input id="plan-position" type="range" aria-label="Browse floor plans" min="0" step="1"/></figure>' +
        '<p class="fine">' +
        (archive.persistent
          ? 'This device keeps your sketches after a run ends. All tapes, reels and photographs start over.'
          : 'Browser storage unavailable. These sketches last until you close the page.') +
        '</p>'
      : '<p class="fine">Head beyond the starting corridors to find the first one.</p>') +
    '</details>'
  )
}
export function bindSurvey(run: number[], lifetime: number[]) {
  const panel = document.getElementById('survey')
  if (!panel || !lifetime.length) return
  const select = panel.querySelector('select')!
  const [now, all, previous, next] = panel.querySelectorAll('button')
  const slider = panel.querySelector<HTMLInputElement>('#plan-position')!
  const svg = panel.querySelector('figure svg')!
  let entries = run.length ? run : lifetime
  let group: number[][] = []
  let visible = entries
  let index = 0
  function populate() {
    select.replaceChildren(new Option('All districts', '-1'))
    group = districts.map((d) => entries.filter((i) => districtOf(i) === d))
    districts.forEach((z, i) => {
      const option = new Option(records[z].district + ' · ' + group[i].length + '/' + perDistrict, String(i))
      option.disabled = !group[i].length
      select.add(option)
    })
    now.setAttribute('aria-pressed', String(entries === run))
    all.setAttribute('aria-pressed', String(entries === lifetime))
    panel!.querySelector('summary small')!.textContent =
      entries.length + ' / ' + wings.length.toLocaleString('en-US')
  }
  populate()
  const draw = () => {
    const id = visible[index],
      room = generate(wings[id])
    panel.querySelector('strong')!.textContent = room.spec.name
    panel.querySelector('#plan-number')!.textContent = 'No. ' + String(id + 1).padStart(4, '0')
    panel.querySelector('#plan-wing')!.textContent =
      select.value === '-1'
        ? records[districtOf(id)].district
        : visible.length + ' of ' + perDistrict + ' found'
    panel.querySelector('#plan-current')!.textContent = index + 1 + ' / ' + visible.length
    previous.disabled = next.disabled = slider.hidden = visible.length < 2
    slider.max = String(visible.length - 1)
    slider.value = String(index)
    slider.setAttribute('aria-valuetext', room.spec.name)
    slider.style.setProperty('--amt', (100 * index) / Math.max(1, visible.length - 1) + '%')
    // The local obstacles are independent of rotation and link walls. Ground
    // paths are left blank. Stair treads are drawn with a lighter pen.
    let walls = '',
      stairs = ''
    for (const b of room.solids) {
      if (b.bottom > 1.92 || b.top < 0.06) continue
      let path = ''
      for (const du of [-1, 1])
        for (const dv of [-du, du]) {
          const u = du * b.sx,
            v = dv * b.sz
          const x = b.x + u * b.c + v * b.s,
            z = b.z + v * b.c - u * b.s
          path += (path ? 'L' : 'M') + x.toFixed(2) + ' ' + z.toFixed(2)
        }
      if (b.step || b.top < 1.52) stairs += path + 'Z'
      else walls += path + 'Z'
    }
    svg.innerHTML =
      '<path d="' + stairs + '" opacity=".46" stroke="#222b2a" stroke-width=".043"/><path d="' + walls + '"/>'
    svg.setAttribute('aria-label', 'Floor plan for ' + room.spec.name)
  }
  const scope = (chosen: number[]) => {
    if (!chosen.length) return
    const previous = visible[index]
    entries = visible = chosen
    index = Math.max(0, entries.indexOf(previous))
    populate()
    draw()
  }
  now.onclick = () => scope(run)
  all.onclick = () => scope(lifetime)
  slider.oninput = () => {
    index = Number(slider.value)
    draw()
  }
  select.onchange = () => {
    visible = group[Number(select.value)] ?? entries
    index = 0
    draw()
  }
  previous.onclick = () => {
    index = (index - 1 + visible.length) % visible.length
    draw()
  }
  next.onclick = () => {
    index = (index + 1) % visible.length
    draw()
  }
  panel.addEventListener('toggle', () => {
    if (panel.hasAttribute('open') && !svg.childNodes.length) draw()
  })
}
