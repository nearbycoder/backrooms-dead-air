// Integrate the visible GGX microfacets that scatter a uniform environment
// into the eye. Horizontal coordinates are sqrt(cosine) to spend more texels
// at grazing angles. Vertical coordinates are perceptual roughness.
// Sampling uses the spherical-cap construction of Dupuy & Benyoub (2023).
import fs from 'node:fs'
import { RectAreaLightTexturesLib as panels } from 'three/addons/lights/RectAreaLightTexturesLib.js'
import { pathToFileURL } from 'node:url'

export const side = 64
const cosines = new Map()
function sequence(n) {
  if (!cosines.has(n)) {
    const values = new Float64Array(n)
    // An irrational azimuthal step with one sample per equal-area ring.
    for (let i = 0; i < n; i++) values[i] = Math.cos((i + 0.5) * Math.PI * (3 - Math.sqrt(5)))
    cosines.set(n, values)
  }
  return cosines.get(n)
}
export function integrate(nv, roughness, count = 8192) {
  const alpha = Math.max(0.0025, roughness ** 2)
  const a2 = alpha ** 2
  const vx = Math.sqrt(1 - nv * nv)
  const viewLength = Math.sqrt(a2 * vx * vx + nv * nv)
  const tx = (vx * alpha) / viewLength,
    tz = nv / viewLength
  const azimuth = sequence(count)
  let total = 0,
    grazing = 0
  for (let i = 0; i < count; i++) {
    const z = 1 - ((1 + tz) * (i + 0.5)) / count
    const r = Math.sqrt(1 - z * z),
      x = r * azimuth[i]
    // Stretch the half vector back to the physical normal distribution.
    const hz = z + tz,
      hx = (x + tx) * alpha
    const h2 = hz * hz + a2 * (r * r + 2 * x * tx + tx * tx)
    const inv = 1 / Math.sqrt(h2)
    const vh = Math.min(1, Math.max(0, (vx * hx + nv * hz) * inv))
    const nl = 2 * vh * hz * inv - nv
    if (nl <= 0) continue
    const lightLength = Math.sqrt(a2 + (1 - a2) * nl * nl)
    // Importance sampling already accounts for masking along the view.
    // Only the ratio of the joint Smith function to the view term remains.
    const escape = (nl * (nv + viewLength)) / (nl * viewLength + nv * lightLength)
    const edge = 1 - vh
    total += escape
    grazing += edge * edge * edge * edge * edge * escape
  }
  return [total / count, grazing / count]
}
export function finishTable() {
  const bytes = Buffer.alloc(side * side * 4)
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const [total, edge] = integrate(Math.max(0.0001, (x / (side - 1)) ** 2), y / (side - 1))
      const p = 4 * (x + y * side)
      bytes.writeUInt16BE(Math.round(65535 * total), p)
      bytes.writeUInt16BE(Math.round(65535 * edge), p + 2)
    }
  return bytes
}
// Real-Time Polygonal-Light Shading with Linearly Transformed Cosines,
// Heitz, Dupuy, Hill & Neubelt (2016). The fit shipped with Three is used
// offline. Preserve 16 bits per component and linear filtering, without
// requiring filtered floating point textures. See public/licenses/ltc.txt.
export function panelTable() {
  panels.init()
  const matrix = panels.LTC_FLOAT_1.image.data
  const bytes = Buffer.alloc(side * side * 8)
  const lo = [0, -0.31, -0.02, 0]
  const range = [1.01, 0.34, 0.62, 1.67]
  for (let i = 0; i < matrix.length; i++) {
    const k = i % 4
    const cell = Math.round(65535 * ((matrix[i] - lo[k]) / range[k]))
    if (cell < 0 || cell > 65535) throw Error('Panel fit out of range')
    bytes[i] = cell >> 8
    bytes[i + matrix.length] = cell & 255
  }
  return bytes
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  fs.writeFileSync(new URL('../../src/engine/data/ggx.bin', import.meta.url), finishTable())
  fs.writeFileSync(new URL('../../src/engine/data/ltc.bin', import.meta.url), panelTable())
}
