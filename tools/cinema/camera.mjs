import { Creature } from '../../src/engine/creature'
import { Doorway } from '../../src/engine/doorway'
import { stock, leaf } from '../../src/world/stockroom'
import { Decorations } from '../../src/engine/objects'
import { Atlas, makeSection } from '../../src/world/atlas'
import { buildDestination } from '../../src/world/outside/catalog'
import { clamp, smooth, mix, random, hash } from '../../src/world/math'
import { edit, fps } from './edit.mjs'
import '@fontsource/anton/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'

const { g, fx, decor } = window
const { sin, cos } = Math
let monster, opening, shot
const canvas = document.createElement('canvas')
const ctx = canvas.getContext('2d', { alpha: false })
const film = document.createElement('canvas')
const scratch = film.getContext('2d')
const print = new Image()
print.src = '/art/print.webp'
const grain = new Image()
grain.src = '/art/grain.webp'
const symbol = new Image()
symbol.src = '/mark.svg'
const mono = '"IBM Plex Mono"'
const title = '"Anton"'
const cream = '#f4f0de'
async function init() {
  canvas.width = film.width = g.gl.domElement.width
  canvas.height = film.height = g.gl.domElement.height
  await Promise.all([
    document.fonts.load('400 200px ' + title),
    document.fonts.load('500 44px ' + mono),
    print.decode(),
    grain.decode(),
    symbol.decode(),
  ])
  if (!document.fonts.check('400 200px ' + title)) throw Error('Missing title typeface')
}
async function setup(name) {
  const previous = shot
  const s = (shot = edit.find((s) => s.name === name))
  if (monster) {
    monster.dispose()
    monster = undefined
  }
  const shop = ['video', 'staff', 'hinge', 'chairs']
  // Continue a single take through the shop and the hinged doorway. Both
  // sides stay in the same scene and use the same exposure history.
  if (shop.indexOf(name) > 0 && previous?.name === shop[shop.indexOf(name) - 1]) return
  if (opening && name === 'highway') {
    const destination = opening.dest
    const layers = opening.detach()
    opening.dispose()
    opening = undefined
    g.clear()
    g.attach(destination)
    decor.push(layers.get(destination))
    g.use(destination.place.key)
    return
  }
  if (opening) {
    opening.dispose()
    opening = undefined
  }
  Object.assign(fx, {
    time: 0,
    dt: 0.016,
    film: 0.47,
    brightness: 0.952,
    pressure: 0,
    flash: false,
    torch: false,
    fade: 0,
    glitch: 0,
    flicker: 1,
  })
  if (!s.id) return
  if (shop.includes(name)) {
    for (const d of decor.splice(0)) d.dispose()
    g.clear()
    const atlas = new Atlas(74)
    const shop = makeSection(atlas.store.room, 0, 1, 0, atlas.store.seed)
    const hall = atlas.at(0, 0)
    await Promise.all([shop, hall, atlas.at(-1, 0), atlas.at(1, 0), atlas.at(0, -1)].map((s) => g.insert(s)))
    for (const plate of g.plates.values())
      if (plate.place.key !== shop.key) decor.push(new Decorations(plate, new Set()))
    g.plates.get(hall.key).panel.visible = false
    g.use(shop.key)
    g.trimCache()
  } else if (name === 'door') {
    for (const d of decor.splice(0)) d.dispose()
    g.clear()
    const atlas = new Atlas(74)
    const sec = atlas.at(1, 0),
      door = sec.door
    await g.insert(sec)
    g.use(sec.key)
    opening = new Doorway(g, door)
    const site = makeSection(buildDestination(door.id), 0, 0, 0, hash(74, 1047))
    opening.link = site.door
    const landing = await g.prepare(site)
    await Promise.all([landing.skyReady, landing.waterReady])
    opening.join(landing, new Set())
    opening.frames = 24
  } else {
    await window.view(s.id, ...s.from.slice(0, 5))
  }
  if (s.enemy) {
    const plate = g.active
    const mat = decor.find((d) => d.plate === plate).mobile
    monster = new Creature('listener', mat)
    await monster.ready
    monster.attach(g.scene)
  }
  for (let j = 0; j < 3; j++) shoot(0, 0.833)
}
function pose(t, local) {
  const perch = shot.name === 'waiting'
  const phase = local * 12.82
  const rage = smooth((t - 0.219) * 1.432)
  const distance = 7.6 - 6.999 * (0.57 * t + 0.43 * t * t)
  const x = perch ? -0.165 : 0.086 + 0.071 * sin(phase)
  const z = perch ? 2.784 : g.camera.position.z - distance
  const lift = perch ? 1.579 - 0.317 * smooth((t - 0.801) * 5) : 0
  monster.place(x, 0, z, -0.027, lift)
  monster.pose({
    time: local + 18,
    phase,
    speed: perch ? 0.012 : 4.19,
    perch: perch ? lift / 1.579 : 0,
    alert: perch ? 0.16 + 0.21 * t : rage,
    attack: perch ? 0 : smooth((t - 0.68) * 3.35),
    recoil: 0,
    watch: 1,
  })
}
function shoot(frame, dt = 1 / fps) {
  const { id, name, from, to, walk, frames, start } = shot
  if (!id) return
  const t = clamp(frame / (frames - 1))
  const b = mix(t, smooth(t), 0.301),
    local = frame / fps,
    time = (start + frame) / fps
  const p = [0, 1, 2, 3, 4, 5].map((i) =>
    mix(from[i] ?? (i === 4 ? 1.61 : 0), to[i] ?? (i === 4 ? 1.61 : 0), b),
  )
  const cycle = time * (walk || 1.26) * Math.PI
  const scale = walk ? walk * 0.427 : 0.162
  if (name === 'hinge') {
    // Slow at the handle, then follow the panel on foot.
    const stride = clamp((local - 0.51) / ((frames - 1) / fps - 0.51))
    p[1] = 13.793 - 0.534 * smooth(local / 0.5) - 6.626 * stride * smooth(0.62 + stride * 2.17)
    p[2] = mix(0.027, -0.181, smooth(stride))
    p[3] -= 0.058 * Math.sin(Math.PI * smooth(local / 0.7))
  }
  const [x, z, yaw, pitch, h, roll] = p
  if (g.plates.has('store') && g.plates.has('0,0')) {
    const s = edit.find((s) => s.name === 'hinge').start / fps
    const amount = smooth((time - s) / 0.91) * (1 - smooth((time - s - 1.976) / 0.99))
    const angle = stock.swing * amount
    g.plates.get('store').hinge(angle)
    g.plates.get('0,0').hinge(angle)
    Object.assign(g.plates.get('0,0').place.panel, leaf(angle))
    g.use(z < 12 ? '0,0' : 'store')
  }
  g.camera.position.set(
    x + sin(cycle) * 0.026 * scale,
    h + 0.027 * scale * cos(cycle * 2) + 0.006 * scale * sin(0.918 * time),
    z,
  )
  g.camera.rotation.set(
    pitch + 0.004 * sin(cycle * 2) * scale,
    yaw + 0.0052 * cos(cycle) * scale,
    roll + 0.008 * sin(cycle * 0.931) * scale,
    'YXZ',
  )
  fx.time = 18.35 + time
  fx.dt = dt
  fx.torch = (shot.enemy === true && (name === 'pursuit' || t > 0.36)) || name === 'run'
  fx.flicker = 1
  fx.glitch = fx.fade = fx.pressure = 0
  if (name === 'video') fx.fade = 1 - smooth(t * 11)
  else if (name === 'table') fx.fade = smooth((t - 0.81) * 5.27)
  else if (name === 'basin') fx.fade = 1 - smooth(t * 8.77)
  else if (name === 'waiting') {
    fx.pressure = 0.238
    fx.flicker = t < 0.5 ? 0.37 : 0.627
  } else if (name === 'pursuit') {
    fx.flicker = 0.481 + 0.081 * sin(local * 42.93)
    fx.pressure = 0.3 + 0.69 * t
    fx.glitch = smooth((t - 0.82) * 5.61) * 0.53
    fx.fade = smooth((t - 0.937) * 16)
  } else if (name === 'run') fx.pressure = 0.62
  for (const d of decor) d.update(fx.time, false, false)
  if (monster) pose(t, local)
  opening?.render(fx)
  g.render(fx)
}

function lettering(c, text, x, y, size, space = 0, face = mono, color = cream, align = 'center') {
  c.font = (face === title ? '400 ' : '500 ') + size + 'px ' + face
  c.letterSpacing = space + 'px'
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.fillText(text, x, y)
}
function titles(t, final) {
  const c = scratch
  const s = canvas.width / 1920
  c.setTransform(s, 0, 0, s, 0, 0)
  c.clearRect(0, 0, 1920, 1080)
  c.save()
  const zoom = 1 + 0.037 * t
  c.translate(960, 540)
  c.scale(zoom, zoom)
  if (final) {
    lettering(c, 'BACKROOMS', 0, -22, 268, -4, title)
    lettering(c, 'D E A D    A I R', 6, 171, 43, 8, mono, '#ffce44')
  } else {
    lettering(c, 'EIGHT LOST TAPES', 0, 2, 124, 2, title)
  }
  c.restore()
  c.globalCompositeOperation = 'destination-in'
  c.fillStyle = c.createPattern(print, 'repeat')
  c.fillRect(0, 0, 1920, 1080)
  c.globalCompositeOperation = 'source-over'
  ctx.save()
  ctx.globalAlpha = final
    ? smooth(14 * t) * (1 - smooth((t - 0.8) * 5))
    : smooth(t * 7) * (1 - smooth((t - 0.825) * 5.72))
  ctx.drawImage(film, 0, 0, 1920, 1080)
  if (final) {
    ctx.drawImage(symbol, 911, 206, 98, 98)
    ctx.globalAlpha *= smooth((t - 0.18) * 5)
    lettering(ctx, 'PLAY IN YOUR BROWSER', 963, 895, 27, 6)
  }
  ctx.restore()
}
function stamp(frame) {
  const c = ctx
  const sec = Math.floor(frame / fps)
  const pad = (n) => String(n).padStart(2, '0')
  c.save()
  c.globalAlpha = 0.82
  c.shadowColor = '#100b08'
  c.shadowBlur = 3.6
  c.shadowOffsetY = 1.1
  if (frame % fps < 17) {
    c.fillStyle = '#ff4930'
    c.beginPath()
    c.arc(113, 87, 11.2, 0, 2 * Math.PI)
    c.fill()
  }
  lettering(c, 'REC', 138, 86, 36, 2, mono, cream, 'left')
  lettering(c, '00:00:' + pad(sec) + ':' + pad(frame % fps), 1812, 993, 33, 1, mono, cream, 'right')
  c.restore()
}
function staticFrame(frame, amount) {
  const c = ctx,
    rand = random(hash(870, frame))
  c.save()
  for (let i = 0; i < 16; i++) {
    c.save()
    c.translate(-rand() * 1520, rand() * 1140 - 191)
    c.scale(1 + rand() * 6, 1)
    c.fillStyle = c.createPattern(grain, 'repeat')
    c.globalAlpha = amount * (0.45 + rand() * 0.38)
    c.fillRect(0, 0, 5000, rand() * 89 + 12)
    c.restore()
  }
  c.restore()
}
function capture(frame) {
  const { name, id, frames, start } = shot
  const t = frame / (frames - 1)
  const n = start + frame
  const c = ctx,
    s = canvas.width / 1920
  c.setTransform(s, 0, 0, s, 0, 0)
  c.fillStyle = '#090906'
  c.fillRect(0, 0, 1920, 1080)
  if (id) {
    shoot(frame)
    c.drawImage(g.gl.domElement, 0, 0, 1920, 1080)
    stamp(n)
    if (fx.fade > 0 || fx.glitch > 0.3) staticFrame(n, fx.fade * 0.32 + fx.glitch * 0.19)
  } else {
    c.save()
    c.translate(-((n * 79) % 200), -((n * 37) % 200))
    c.globalAlpha = 0.055
    c.fillStyle = c.createPattern(grain, 'repeat')
    c.fillRect(0, 0, 2250, 1380)
    c.restore()
    if (name === 'leader') {
      staticFrame(n, 0.39 * (1 - t))
      if (t > 0.09) lettering(c, '▶ PLAY', 114, 109, 46, 1, mono, cream, 'left')
    } else if (name === 'break') {
      staticFrame(n, 0.57 * (1 - smooth(t * 1.4)))
    } else titles(t, name === 'title')
  }
  return canvas.toDataURL('image/jpeg', 0.985).split(',')[1]
}
export { init, setup, capture, shoot }
