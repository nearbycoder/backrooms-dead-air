// One procedural branch shared by thousands of wind-bent boughs. Each texel
// stores needle coverage, snow accumulation and the brightness of the tip.
import sharp from 'sharp'
import { mkdirSync } from 'node:fs'
let seed = 312167
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
const n = 768,
  w = 512,
  N = n * w
const alpha = Buffer.alloc(N),
  light = Buffer.alloc(N)
const cl = (x) => Math.max(0, Math.min(1, x))
function ink(x, z, s, v, lum) {
  for (let j = Math.max(0, Math.floor(z - s - 0.62)); j <= Math.min(n - 1, z + s + 0.62); j++)
    for (let i = Math.max(0, Math.floor(x - s - 0.62)); i <= Math.min(w - 1, x + s + 0.62); i++) {
      const k = j * w + i,
        a = cl(s + 0.51 - Math.hypot(i - x, j - z))
      if (a === 0) continue
      alpha[k] = Math.round(Math.max(alpha[k], a * v))
      light[k] = Math.round((1 - a) * light[k] + a * lum)
    }
}
function branch(x, y, a, len, width, layer, brightness) {
  const bend = (rand() - 0.47) * 0.436
  const forks = layer === 0 ? 33 : layer === 1 ? 21 : layer === 2 ? 27 : 0
  let j = 0
  for (let i = 0; i <= Math.ceil(len); i++) {
    const t = i / len
    const phi = a + bend * t
    const X = x + Math.sin(phi) * i,
      Y = y + Math.cos(phi) * i
    const diameter = width * (1 - 0.72 * t)
    ink(X, Y, diameter, 255, brightness * (0.7 + 0.27 * t))
    if (j < forks && t > 0.048 + j / forks) {
      let fan = (0.93 - 0.45 * t) * (0.74 + 0.48 * rand())
      let r = 0.74 + 0.36 * rand()
      const direction = phi + bend * t + (j % 2 ? -1 : 1) * fan
      const size =
        layer === 0
          ? (151 + 42 * Math.sin(t * 4.1)) * (1 - t * t * 0.72)
          : layer === 1
            ? 51 * (1 - 0.46 * t)
            : 14 - 6 * t
      branch(
        X,
        Y,
        direction,
        size * r,
        layer === 0 ? 2.71 : layer === 1 ? 1.34 : 1.12,
        layer + 1,
        layer === 0 ? 71 : layer === 1 ? 129 : 140 + 102 * rand(),
      )
      j++
    }
  }
}
branch(w * 0.501, -1, -0.027, n * 0.933, 7.54, 0, 62)
const blurred = async (radius) =>
  sharp(alpha, { raw: { width: w, height: n, channels: 1 } })
    .blur(radius)
    .greyscale()
    .raw()
    .toBuffer()
const [thaw, ice] = await Promise.all([blurred(3.1), blurred(11)])
const map = Buffer.alloc(N * 3)
for (let i = 0; i < N; i++) {
  const snow = cl((thaw[i] * 0.593 + ice[i] * 0.407 - 86) / 121)
  map[3 * i] = alpha[i]
  map[3 * i + 1] = Math.round(255 * snow)
  map[3 * i + 2] = light[i]
}
mkdirSync('public/materials', { recursive: true })
await sharp(map, { raw: { width: w, height: n, channels: 3 } })
  .webp({ quality: 94, smartSubsample: true, effort: 5 })
  .toFile('public/materials/sprig.webp')
