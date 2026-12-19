// Project a uniform grid of parallel rays through a periodic moving surface.
// The slope that steers a reflection is the same one that focuses the
// transmitted rays on the floor. The tile wraps in both space and time.
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'
const tau = 2 * Math.PI
const waves = [
  [2, 3, 3, 0.038],
  [-4, 2, 3, 0.033],
  [1, -4, 4, 0.024],
  [5, 1, 4, 0.027],
  [-6, -4, 5, 0.023],
  [2, 7, 5, 0.023],
  [4, -9, 5, 0.022],
  [-9, 3, 6, 0.02],
  [8, 6, 6, 0.019],
  [-10, -7, 6, 0.018],
  [-5, 12, 6, 0.018],
  [11, -5, 7, 0.018],
  [8, -12, 7, 0.015],
  [2, -16, 7, 0.013],
  [15, 1, 7, 0.014],
  [13, 14, 8, 0.01],
  [17, -6, 8, 0.008],
  [-7, -18, 8, 0.009],
]
const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)))
const period = 3.73,
  depth = 2.04,
  eta = 1 / 1.33
async function field(size, frames, quality, file) {
  const samples = 4,
    width = size * samples
  const output = Buffer.alloc(size * size * frames * 3)
  const at = (x, y) => ((x + size) % size) + ((y + size) % size) * size
  const dx = new Float32Array(width * width),
    dz = new Float32Array(width * width)
  const intensity = new Float32Array(size * size)
  const table = new Float32Array(width)
  let lowest = 1000,
    highest = 0,
    rms = 0
  for (let frame = 0; frame < frames; frame++) {
    dx.fill(0)
    dz.fill(0)
    intensity.fill(0)
    for (const [u, v, hz, amplitude] of waves) {
      const norm = amplitude / Math.hypot(u, v)
      for (let p = 0; p < width; p++)
        table[p] = norm * Math.cos(tau * (p / width - (frame * hz) / frames) + u * 4.24 + v * 7.26)
      for (let y = 0, i = 0; y < width; y++) {
        let phase = (width + ((v * y) % width)) % width
        for (let x = 0; x < width; x++, i++) {
          dx[i] += u * table[phase]
          dz[i] += v * table[phase]
          phase += u
          if (phase >= width) phase -= width
          if (phase < 0) phase += width
        }
      }
    }
    for (let y = 0, i = 0; y < width; y++)
      for (let x = 0; x < width; x++, i++) {
        const a = dx[i],
          b = dz[i],
          ny = 1 / Math.sqrt(1 + a * a + b * b)
        const k = (eta * ny - Math.sqrt(1 - eta * eta * (1 - ny * ny))) * ny
        const shift = (((k * depth) / (eta - k)) * size) / period
        const px = x / samples + shift * a,
          py = y / samples + shift * b
        const x0 = Math.floor(px),
          y0 = Math.floor(py),
          fx = px - x0,
          fy = py - y0
        intensity[at(x0, y0)] += (1 - fx) * (1 - fy)
        intensity[at(x0 + 1, y0)] += fx * (1 - fy)
        intensity[at(x0, y0 + 1)] += (1 - fx) * fy
        intensity[at(x0 + 1, y0 + 1)] += fx * fy
      }
    let energy = 0
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const f = intensity[at(x, y)] / (samples * samples)
        energy += f
        lowest = Math.min(lowest, f)
        highest = Math.max(highest, f)
        rms += f * f
        const pixel = 3 * size * (y + frame * size) + x
        const i = (y * width + x) * samples
        output[pixel] = clamp(128 + dx[i] * 540)
        output[pixel + size] = clamp(128 + dz[i] * 540)
        output[pixel + 2 * size] = clamp(Math.sqrt(f) * 84)
      }
    if (Math.abs(energy / (size * size) - 1) > 1e-5) throw Error('Lost light at a boundary')
  }
  // Grayscale bands keep chroma subsampling from blurring the normals.
  await sharp(output, { raw: { width: 3 * size, height: size * frames, channels: 1 } })
    .webp({ quality })
    .toFile(file)
  console.log(file, size, frames, lowest, highest, Math.sqrt(rms / (size * size * frames)))
}
await mkdir('public/water', { recursive: true })
await field(144, 72, 88, 'public/water/field.webp')
await field(80, 40, 84, 'public/water/small.webp')
