// Build neutral albedo maps and pack tangent normals, roughness and displacement for the material array.
import sharp from 'sharp'
import { makeTufts } from './tufts.mjs'
import { createHash } from 'node:crypto'
import { mkdir, writeFile, readFile, access } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
const run = promisify(execFile)
const userAgent =
  'Dead-Air/1.0 (https://github.com/nearbycoder/backrooms-dead-air; browser game building offline material library)'
const ref = '.work/materials'
await mkdir(ref, { recursive: true })
await mkdir('public/materials', { recursive: true })
const sources = [
  // filename, Poly Haven name, retain color, contrast
  ['carpet', 'dirty_carpet', 0.14, 1.05],
  ['paper', 'yellow_plaster_02', 0, 0.72],
  ['fiber', 'ceiling_interior', 0, 0.85],
  ['wall', 'worn_cracked_plaster', 0.1, 0.72],
  ['grit', 'concrete_floor_worn_02', 0.14, 1.05],
  ['cement', 'concrete_wall_004', 0.18, 1],
  ['iron', 'rusty_metal_02', 0.45, 0.91],
  ['wood', 'american_walnut_veneer', 0.22, 1.2],
  ['marble', 'marble_01', 0.15, 0.8],
  ['fabric', 'denim_fabric_05', 0, 0.7],
  ['road', 'asphalt_02', 0.15, 0.96],
  ['brick', 'brick_wall_005', 0.68, 1],
  ['woodfloor', 'herringbone_parquet', 0.3, 1],
  ['peel', 'peeling_painted_wall', 0.2, 0.96],
  ['tile', 'white_plaster_02', 0, 0.64],
  ['hide', 'brown_leather', 0.18, 1],
]
async function get(url, file, md5) {
  try {
    await access(file)
  } catch {
    await run('curl', ['--retry', '3', '-fsSL', '-A', userAgent, url, '-o', file])
  }
  const data = await readFile(file)
  if (md5 && createHash('md5').update(data).digest('hex') !== md5)
    throw new Error('Checksum failure: ' + file)
  return data
}
const assets = JSON.parse(await get('https://api.polyhaven.com/assets?t=textures', ref + '/textures.json'))
async function prepare([name, id, chroma, contrast]) {
  const files = JSON.parse(await get('https://api.polyhaven.com/files/' + id, ref + '/' + id + '.json'))
  async function load(type) {
    const file = files[type]?.['1k']?.jpg ?? files[type]?.['1k']?.png
    if (!file) throw new Error(id + ' ' + type + ' map unavailable')
    const bytes = await get(file.url, ref + '/' + id + '_' + type, file.md5)
    return sharp(bytes)
      .resize(1024, 1024, { fit: 'fill' })
      .removeAlpha()
      .toColourspace('srgb')
      .raw()
      .toBuffer()
  }
  const [rgb, nor, rough, ao, height] = await Promise.all(
    ['Diffuse', 'nor_gl', 'Rough', 'AO', 'Displacement'].map(load),
  )
  // Scan authors use different physical scales and black levels. Keep
  // the central 98% of the height samples, with a floor for very flat paint.
  const percentile = (src, p) => {
    const bins = new Uint32Array(256)
    for (let i = 0; i < src.length; i += 3) bins[src[i]]++
    let n = (src.length / 3) * p
    for (let i = 0; i < 256; i++) {
      n -= bins[i]
      if (n <= 0) return i
    }
    return 255
  }
  const white = percentile(ao, 0.85)
  const lo = percentile(height, 0.01),
    hi = percentile(height, 0.99)
  const center = (lo + hi) * 0.5,
    span = Math.max(hi - lo, 28)
  const size = rgb.length / 3
  let avg = 0
  for (let i = 0; i < rgb.length; i += 3) avg += rgb[i] * 0.25 + rgb[i + 1] * 0.6 + rgb[i + 2] * 0.15
  avg /= size
  const out = Buffer.alloc(rgb.length)
  for (let i = 0; i < rgb.length; i += 3) {
    const lum = rgb[i] * 0.25 + rgb[i + 1] * 0.6 + rgb[i + 2] * 0.15
    // Only add fine cavities to the neutral diffuse. Broad directional
    // shadows and the contact of one object against another live in the bake.
    const cavity = 1 - 0.33 * Math.max(0, 1 - ao[i] / white)
    for (let c = 0; c < 3; c++) {
      out[i + c] = Math.min(
        255,
        Math.max(
          0,
          Math.round(
            (166 + ((lum - avg) * contrast + (rgb[i + c] - lum) * chroma) * Math.min(1.7, 166 / avg)) *
              cavity,
          ),
        ),
      )
    }
    nor[i + 2] = rough[i]
  }
  const img = (data) => sharp(data, { raw: { width: 1024, height: 1024, channels: 3 } })
  await img(out)
    .webp({ quality: 85 })
    .toFile('public/materials/' + name + '.webp')
  const packed = await img(nor).resize(512, 512).ensureAlpha().raw().toBuffer()
  const relief = await img(height).resize(512, 512).raw().toBuffer()
  // Alpha is lossless in a WebP. Reserve its low end so the RGB channels
  // survive a round trip through a premultiplied canvas on Safari.
  for (let i = 0; i < 512 * 512; i++) {
    const h = 0.5 + (relief[i * 3] - center) / span
    packed[4 * i + 3] = 95 + 8 * Math.round(Math.max(0, Math.min(1, h)) * 20)
  }
  await sharp(packed, { raw: { width: 512, height: 512, channels: 4 } })
    .webp({ quality: 88, smartSubsample: true, alphaQuality: 100 })
    .toFile('public/materials/' + name + '-n.webp')
  console.log(name, id)
}
for (let i = 0; i < sources.length; i += 2) await Promise.all(sources.slice(i, i + 2).map(prepare))
await writeFile(
  'docs/materials.md',
  '# Surface scans\n\nThe following [Poly Haven](https://polyhaven.com/license) scans are CC0. The offline builder `node tools/materials.mjs` balances the diffuse maps, applies fine-scale occlusion and packs tangent normals, roughness and height into a single texture. Compact maps omit the height channel. The additional loop-pile maps are generated from thread curves in `tools/tufts.mjs`.\n\n' +
    sources
      .map(
        ([name, id]) =>
          '- [' +
          assets[id].name +
          '](https://polyhaven.com/a/' +
          id +
          ') by ' +
          Object.keys(assets[id].authors).join(', ') +
          ' (' +
          name +
          ')',
      )
      .join('\n') +
    '\n',
)

await makeTufts()
await import('./compact.mjs')
