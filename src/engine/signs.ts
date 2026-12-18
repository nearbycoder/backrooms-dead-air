import signage from '../world/signage.json'
import * as T from 'three'
import { random, textSeed } from '../world/math'
const labels: Record<string, string> = {
  staff: 'STAFF  ONLY',
  brand: 'AFTER HOURS      /      VIDEO',
  return: 'DROP   RETURNS   HERE',
  checkout: 'CHECKOUT',
  buzz: 'KEEP CLOSED',
  carName: 'MERIDIAN     /     SERVICE',
  capacity: 'MAXIMUM    OCCUPANCY    1',
  carNotice: 'DO  NOT  HOLD',
  open: 'OPEN',
  hours: '9 AM — 11 PM',
  lift: '▼   – 0 1',
  phone: '☎     PHONE',
  horror: 'HORROR',
  thriller: 'THRILLER',
  staffpicks: 'STAFF PICKS',
  action: 'ACTION',
  comedy: 'COMEDY',
  new: 'NEW  RELEASES',
  drama: 'DRAMA',
}
const movies = [
  'FALL LINE',
  'ASTRA',
  'WIND BURN',
  'SOMEDAY',
  'JOY RIDE',
  'SUNDIAL',
  'COLD STORAGE',
  'TRACE',
  'BLUE DAYS',
  'RABBIT',
  'STARS BELOW',
  'EXIT 14',
  'TIDE',
  'FLY NORTH',
  'SONORA',
  'HELD OVER',
  'AUGUST',
  'TRIPWIRE',
  'OLD TOWN',
  'THE LOCK',
  'RAIN',
  'OPEN HOUSE',
  'TRUTH',
  'RED RIVER',
  'HALF LIFE',
  'SIDE B',
  'LOCKSTEP',
  'SIGNAL',
  'WASHOUT',
  'UPHILL',
  'MOON THIEF',
  'VIDEO CLUB',
  'WILD OATS',
  'HOLLOW',
  'VOLUME',
  'WAVE CUT',
  'LATE FEE',
  'MARSH',
  'DUST DEVIL',
  'FIRST SNOW',
  'THE OTHER',
  'CANARY',
  'MAGIC HOUR',
  'LISTEN',
  'CICADA',
  'CROSSING',
  'NORTH 12',
  'HEREAFTER',
]
const ivory = '#eee7ce',
  ink = '#171b1d',
  red = '#db4839',
  green = '#217272'
const palette = [
  '#b73c26',
  '#c88530',
  '#235478',
  '#323332',
  '#5b403a',
  '#607871',
  '#243a49',
  '#c7ae78',
  '#a94d48',
  '#3b1b24',
]
type Bounds = [number, number, number, number]
export class Signs {
  canvas = document.createElement('canvas')
  ctx: CanvasRenderingContext2D
  tex: T.CanvasTexture
  rects = new Map<string, Bounds>()
  slots = 0
  numbers = 0
  constructor() {
    this.canvas.width = this.canvas.height = 2048
    this.ctx = this.canvas.getContext('2d')!
    this.tex = new T.CanvasTexture(this.canvas)
    this.tex.flipY = false
    this.tex.anisotropy = 4
    for (let i = 0; i < 48; i++) this.make('box:' + i, (i % 16) * 128, Math.floor(i / 16) * 192, 128, 192)
    for (const word of signage) this.get(word)
  }
  get(name: string): Bounds {
    if (!this.rects.has(name)) {
      if (/^\d+$/.test(name)) {
        const slot = this.numbers++
        if (slot >= 144) throw Error('Numeric sign atlas overflow')
        this.make(name, 1728 + (slot % 4) * 80, 576 + Math.floor(slot / 4) * 40, 256, 128, 0.3125)
      } else {
        const slot = this.slots++
        if (slot >= 135) throw Error('Sign atlas overflow')
        this.make(name, (slot % 9) * 192, 576 + Math.floor(slot / 9) * 96, 256, 128, 0.75)
      }
    }
    return this.rects.get(name)!
  }
  make(name: string, x: number, y: number, w: number, h: number, scale = 1) {
    const c = this.ctx,
      rng = random(textSeed(name)),
      vhs = name.startsWith('box:'),
      poster = name.startsWith('poster')
    c.save()
    c.translate(x, y)
    c.scale(scale, scale)
    c.beginPath()
    c.rect(0, 0, w, h)
    c.clip()
    const box = (x: number, y: number, a: number, b: number, col: string) => {
      c.fillStyle = col
      c.fillRect(x, y, a, b)
    }
    const line = (s: string, cx: number, cy: number, size: number, col: string, max = w * 0.92) => {
      c.fillStyle = col
      c.font = '900 ' + size + 'px "Inter Variable", Arial, sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      const t = c.measureText(s).width
      c.save()
      c.translate(cx, cy)
      c.scale(Math.min(max / t, 2.4), 1)
      c.fillText(s, 0, 0)
      c.restore()
    }
    if (name.startsWith('ink:')) {
      // Original one-colour tags. Coverage is packed in the red channel and
      // the wall shader supplies chipped edges, damp plaster and pigment.
      box(0, 0, w, h, '#000')
      c.lineCap = 'round'
      c.lineJoin = 'round'
      c.translate(w / 2, h / 2)
      c.rotate(rng.range(-0.075, 0.075))
      c.transform(1, 0, -0.19, 1, 0, 0)
      const words = name.slice(4).split('/')
      if (words[0] === 'eye') {
        c.strokeStyle = '#eee'
        c.lineWidth = 4
        for (let i = 0; i < 3; i++) {
          c.beginPath()
          c.moveTo(-103, 0)
          c.quadraticCurveTo(rng.range(-14, 14), -82 - i * 4, 103, 0)
          c.quadraticCurveTo(0, 86 + i * 3, -103, 0)
          c.stroke()
        }
        for (let i = 0; i < 4; i++) {
          c.beginPath()
          c.arc(0, -1, 11 + i * 8, 0, Math.PI * 2)
          c.stroke()
        }
      } else
        words.forEach((word, j) => {
          const size = Math.min(226 / word.length, words.length > 1 ? 29 : 44)
          for (const [i, ch] of [...word].entries()) {
            c.save()
            c.translate(
              (i - (word.length - 1) * 0.5) * size,
              (j - (words.length - 1) * 0.5) * 42 + rng.range(-5, 5),
            )
            c.rotate(rng.range(-0.18, 0.18))
            line(ch, 0, 0, Math.min(63, size * 1.83), '#fff', size * 1.31)
            c.restore()
          }
        })
      for (let i = 0; i < 22; i++) {
        const x = rng.range(-94, 94)
        box(x, rng.range(-9, 15), rng.range(0.43, 1.28), rng.range(11, 49), '#aaa')
      }
      for (let i = 0; i < 480; i++)
        box(rng.range(-124, 124), rng.range(-63, 62), rng.range(0.34, 2.17), rng.range(0.9, 2.33), '#000')
    } else if (vhs || poster) {
      const i = vhs ? Number(name.slice(4)) : Number(name.slice(6)) * 7
      const bg = rng.pick(palette),
        lit = rng.pick([red, ivory, '#eebb41', '#4aadc3'])
      const g = c.createLinearGradient(0, 0, w * 0.45, h)
      g.addColorStop(0, ink)
      g.addColorStop(0.62, bg)
      g.addColorStop(1, ink)
      c.fillStyle = g
      c.fillRect(0, 0, w, h)
      c.fillStyle = lit
      c.beginPath()
      c.ellipse(w * rng.range(0.32, 0.74), h * 0.44, w * 0.246, h * 0.174, 0, 0, Math.PI * 2)
      c.fill()
      for (let j = 0; j < 24; j++) {
        const t = rng.range(0.43, 0.74)
        box((w * j) / 24, h * t, w * 0.059, h * (0.91 - t), ink)
        if (rng() > 0.32) box((w * j) / 24, h * (t + 0.054), w * 0.014, h * 0.01, lit)
      }
      if (i % 3 === 0) {
        c.fillStyle = ink
        c.beginPath()
        c.ellipse(w * 0.49, h * 0.43, w * 0.08, h * 0.083, 0, 0, Math.PI * 2)
        c.fill()
        box(w * 0.423, h * 0.49, w * 0.135, h * 0.23, ink)
      }
      line(movies[i], w / 2, h * 0.178, h * 0.119, i % 3 ? ivory : lit)
      line('A   M I L E S   R E L E A S E', w / 2, h * 0.292, h * 0.025, ivory)
      for (let j = 0; j < 4; j++)
        box(w * 0.189, h * (0.77 + j * 0.016), rng.range(0.5, 0.65) * w, 0.004 * h, ivory)
      line('VHS    /    HI–FI  STEREO', w / 2, h * 0.93, h * 0.036, ivory)
    } else if (name === 'rewind' || name === 'club') {
      box(0, 0, w, h, name === 'rewind' ? ivory : green)
      const col = name === 'rewind' ? ink : ivory
      line(name === 'rewind' ? 'BE KIND' : 'JOIN THE', w / 2, h * 0.16, 22, col)
      line(name === 'rewind' ? 'REWIND' : 'CLUB', w / 2, h * 0.36, 26, red)
      for (let j = 0; j < 2; j++) {
        c.fillStyle = col
        c.beginPath()
        c.moveTo(117 + 68 * j, 64)
        c.lineTo(53 + 68 * j, 80)
        c.lineTo(117 + 68 * j, 96)
        c.closePath()
        c.fill()
      }
      line('AFTER HOURS VIDEO', w / 2, h * 0.88, 11, col)
    } else {
      const label = labels[name] || name.replaceAll('_', '  ')
      const bg = ['staff', 'return', 'buzz', 'hours'].includes(name)
        ? ivory
        : name === 'open' || name === 'lift'
          ? ink
          : name === 'phone'
            ? '#075491'
            : name === 'checkout'
              ? red
              : name.startsWith('EXIT')
                ? '#255645'
                : name.includes('CAUTION')
                  ? '#efa829'
                  : name.includes('PARKING')
                    ? '#262c2e'
                    : green
      const text =
        bg === ivory
          ? ink
          : name === 'open' || name === 'lift'
            ? '#ff583c'
            : name.includes('CAUTION')
              ? ink
              : ivory
      box(0, 0, w, h, bg)
      if (name === 'open') {
        c.shadowBlur = 12
        c.shadowColor = red
      }
      if (['staff', 'buzz', 'return'].includes(name)) {
        c.lineWidth = 4
        c.strokeStyle = red
        c.strokeRect(7, 10, w - 14, h - 20)
      }
      line(label, w / 2, h * 0.525, name === 'brand' ? 93 : 74, text, w * 0.852)
    }
    c.restore()
    this.rects.set(name, [
      (x + 2) / 2048,
      (y + h * scale - 2) / 2048,
      (w * scale - 4) / 2048,
      -(h * scale - 4) / 2048,
    ])
    this.tex.needsUpdate = true
  }
}
