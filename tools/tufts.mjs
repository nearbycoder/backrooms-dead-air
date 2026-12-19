// A small, seamless patch of loop-pile broadloom. The diffuse scan retains
// the large worn patches. Here each stitch bends in the direction of the
// nap, with loose filaments, crossed strands and height-dependent occlusion.
import sharp from 'sharp'
import { writeFile } from 'node:fs/promises'
export async function makeTufts(folder = 'public/materials/') {
  const n = 1024,
    area = n * n,
    tau = 2 * Math.PI
  let seed = 89314
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
  const at = (x, y) => (x & (n - 1)) + (y & (n - 1)) * n
  const surface = new Float32Array(area),
    yarn = new Float32Array(area)
  for (let j = 0; j < 172; j++)
    for (let i = 0; i < 201; i++) {
      const x = ((i + random() * 0.65) * n) / 201,
        y = ((j + random() * 0.55) * n) / 172
      const wind = 0.29 * Math.cos((tau * (x * 3 + y * 2)) / n) + 0.15 * Math.sin((tau * (x * 7 - y * 5)) / n)
      const angle = wind + 0.64 * (random() - 0.5),
        bend = 2.7 * (random() - 0.5)
      const s = Math.sin(angle),
        c = Math.cos(angle),
        length = 4.21 + random() * 5.12
      const high = 2.25 + 1.82 * random(),
        tone = 129 + random() * 78
      for (let strand = -2; strand <= 2; strand++) {
        const phase = random() * tau
        const value = tone + random() * 27
        const spread = 0.78 * strand + random() * 0.52
        const radius = 0.79 + random() * 0.76
        for (let k = 0; k <= 12; k++) {
          const t = k / 12,
            arc = Math.sin(Math.PI * t)
          const u = length * (t - 0.5),
            v = spread + bend * arc + 0.36 * Math.cos(phase + t * tau)
          const px = x + u * s + v * c,
            py = y + u * c - v * s
          const top = 0.04 + high * arc + 0.43 * Math.sin(phase + t * tau)
          for (let b = Math.floor(py) - 1; b <= py + 1.55; b++)
            for (let a = Math.floor(px) - 1; a <= px + 1.55; a++) {
              const fall = ((a - px) ** 2 + (b - py) ** 2) / (radius * radius)
              if (fall > 1) continue
              const z = top + radius * (1 - fall)
              const index = at(a, b)
              if (z > surface[index]) {
                surface[index] = z
                yarn[index] = value * (1 - 0.168 * fall)
              }
            }
        }
      }
    }
  const rgb = Buffer.alloc(area),
    tangent = Buffer.alloc(area * 3)
  const byte = (x) => Math.min(255, Math.max(0, Math.round(x)))
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = at(x, y),
        k = i * 3
      const z = surface[i],
        a = surface[at(x - 1, y)],
        b = surface[at(x + 1, y)],
        c = surface[at(x, y - 1)],
        d = surface[at(x, y + 1)]
      const cavity = Math.max(0, (a + b + c + d) * 0.25 - z)
      const light = 0.49 + 0.124 * z - 0.11 * cavity
      rgb[i] = byte((yarn[i] || 108) * Math.max(0.31, light))
      const inv = 135 / Math.sqrt(3.5 + (a - b) ** 2 + (c - d) ** 2)
      tangent[k] = byte(128 + (a - b) * inv)
      tangent[k + 1] = byte(128 + (c - d) * inv)
      tangent[k + 2] = byte(246 - z * 5)
    }
  await writeFile(
    folder + 'tuft.webp',
    await sharp(rgb, { raw: { width: n, height: n, channels: 1 } })
      .webp({ quality: 82 })
      .toBuffer(),
  )
  await writeFile(
    folder + 'tuft-n.webp',
    await sharp(tangent, { raw: { width: n, height: n, channels: 3 } })
      .resize(512)
      .webp({ quality: 82, smartSubsample: true })
      .toBuffer(),
  )
}
