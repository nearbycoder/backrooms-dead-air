// A horizontally periodic cloud bank. Bake two optical paths per voxel
// so no view ray needs a second march toward the sun in the browser.
import { mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import sharp from 'sharp'
import { grades, weather } from '../../src/world/outside/climate'
import type { Destination } from '../../src/world/outside/destinations'
import type { V } from '../../src/world/math'

type Id = Destination['id']
const side = 256,
  slices = 24
const clamp = (x: number) => Math.min(1, Math.max(0, x))
const ease = (x: number) => x * x * (3 - 2 * x)
const mix = (a: number, b: number, x: number) => a + (b - a) * x
function lattice(x: number, y: number, z: number) {
  let s = Math.imul(x, 19759763) ^ Math.imul(z, 53413391) ^ Math.imul(y, 9727321)
  s = Math.imul(s ^ (s >>> 16), 0x7feb352d)
  s = Math.imul(s ^ (s >>> 15), 0x846ca68b)
  return ((s ^ (s >>> 16)) >>> 0) / 4294967296
}
function noise(x: number, y: number, z: number, f: number) {
  const a = Math.floor(x * f),
    b = Math.floor(y * f),
    c = Math.floor(z * f)
  const u = ease(x * f - a),
    v = ease(y * f - b),
    w = ease(z * f - c)
  const x0 = (a + 2 * f) % f,
    x1 = (x0 + 1) % f,
    z0 = (c + 2 * f) % f,
    z1 = (z0 + 1) % f
  return mix(
    mix(mix(lattice(x0, b, z0), lattice(x1, b, z0), u), mix(lattice(x0, b, z1), lattice(x1, b, z1), u), w),
    mix(
      mix(lattice(x0, b + 1, z0), lattice(x1, b + 1, z0), u),
      mix(lattice(x0, b + 1, z1), lattice(x1, b + 1, z1), u),
      w,
    ),
    v,
  )
}
// Two scales of rounded pockets interrupt the broader weather system.
function bubble(x: number, y: number, z: number, f: number) {
  x *= f
  y *= f
  z *= f
  const a = Math.floor(x),
    b = Math.floor(y),
    c = Math.floor(z)
  let best = 1
  for (let j = b - 1; j <= b + 1; j++)
    for (let k = c - 1; k <= c + 1; k++)
      for (let i = a - 1; i <= a + 1; i++) {
        const u = (i + 2 * f) % f,
          v = (k + 2 * f) % f
        const dx = i + 0.13 + 0.74 * lattice(u, j, v) - x,
          dy = j + 0.13 + 0.74 * lattice(u, j + 17, v) - y,
          dz = k + 0.13 + 0.74 * lattice(u, j + 41, v) - z
        best = Math.min(best, dx * dx + dy * dy + dz * dz)
      }
  return 1 - Math.sqrt(best)
}
export function condensate(x: number, t: number, z: number, seed: number, cover: number) {
  const y = t * 0.133 + seed * 1.31
  x += seed * 0.179 + t * 0.038
  z += seed * 0.143
  const broad =
    0.555 * noise(x, y * 0.29, z, 4) + 0.287 * noise(x, y * 0.65, z, 9) + 0.158 * noise(x, y, z, 16)
  const gradient = ease(clamp((t - 0.023) * 6.53)) * ease(clamp((0.981 - t) * 1.73))
  const cell = broad - 0.747 + cover * 0.224 + 0.307 * (gradient - 0.609)
  if (cell < -0.245) return 0
  const lobes = 0.61 * bubble(x, y, z, 14) + 0.39 * bubble(x, y, z, 29)
  const detail = 0.59 * noise(x, y, z, 40) + 0.282 * noise(x, y, z, 80) + 0.128 * noise(x, y, z, 151)
  const vapor = cell + 0.32 * (lobes - 0.467) + 0.319 * (detail - 0.509)
  return gradient * ease(clamp(vapor * 5.97 + 0.318))
}
function density(seed: number, cover: number) {
  const rho = new Float32Array(side * side * slices)
  for (let j = 0, i = 0; j < slices; j++) {
    const y = (j + 0.5) / slices
    for (let z = 0; z < side; z++)
      for (let x = 0; x < side; x++) rho[i++] = condensate((x + 0.5) / side, y, (z + 0.5) / side, seed, cover)
  }
  return rho
}
// Horizontally bilinear samples, stepping up one slice at a time.
// All lengths are expressed in units of the cloud layer thickness.
export function irradiance(rho: Float32Array, sun: V, n = side, height = slices) {
  const nn = n * n,
    step = (0.133 * n) / height
  const depth = 8.3 / height
  const dx = (sun[0] * step) / sun[1],
    dz = (sun[2] * step) / sun[1]
  const length = (depth * Math.hypot(...sun)) / sun[1]
  const direct = new Float32Array(rho.length),
    diffuse = new Float32Array(rho.length)
  for (let j = 0; j < height; j++) {
    for (let z = 0; z < n; z++)
      for (let x = 0; x < n; x++) {
        const i = j * nn + z * n + x
        let a = rho[i] * 0.5,
          b = a
        for (let h = 1; h < height - j; h++) {
          const u = x + dx * h,
            v = z + dz * h,
            sx = Math.floor(u),
            sz = Math.floor(v)
          const x0 = (sx + n) % n,
            x1 = (x0 + 1) % n,
            z0 = (sz + n) % n,
            z1 = (z0 + 1) % n
          const row = (j + h) * nn
          a += mix(
            mix(rho[row + z0 * n + x0], rho[row + z0 * n + x1], u - sx),
            mix(rho[row + z1 * n + x0], rho[row + z1 * n + x1], u - sx),
            v - sz,
          )
          b += rho[i + h * nn]
        }
        direct[i] = Math.exp(-length * a)
        diffuse[i] = Math.exp(-depth * b * 0.66)
      }
  }
  return [rho, direct, diffuse]
}
async function save(id: Id, fields: Float32Array[], half: boolean) {
  const size = half ? side / 2 : side,
    height = half ? slices / 2 : slices
  const img = Buffer.alloc(size * size * height * 3)
  for (let channel = 0; channel < 3; channel++) {
    const data = fields[channel]
    for (let y = 0; y < size * height; y++)
      for (let x = 0; x < size; x++) {
        const a = half ? 2 * x + 2 * (y % size) * side + Math.floor(y / size) * 2 * side * side : x + y * side
        let v = data[a]
        if (half) {
          const b = a + side * side
          v =
            (v +
              data[a + 1] +
              data[a + side] +
              data[a + side + 1] +
              data[b] +
              data[b + 1] +
              data[b + side] +
              data[b + side + 1]) *
            0.125
        }
        img[y * size * 3 + channel * size + x] = Math.round(255 * clamp(v))
      }
  }
  const info = await sharp(img, { raw: { width: size * 3, height: size * height, channels: 1 } })
    .webp({ quality: half ? 90 : 87, effort: 5 })
    .toFile('public/sky/' + id + (half ? '-small' : '') + '.webp')
  return info.size
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await mkdir('public/sky', { recursive: true })
  const names = Object.keys(weather) as Id[]
  for (const [i, id] of names.entries()) {
    if (process.argv[2] && !process.argv.slice(2).includes(id)) continue
    const rho = density(i + 1, grades[id][3])
    const fields = irradiance(rho, weather[id].sun)
    const [full, half] = await Promise.all([save(id, fields, false), save(id, fields, true)])
    console.log(id, full, half, (rho.reduce((a, b) => a + b, 0) / rho.length).toFixed(3))
  }
}
