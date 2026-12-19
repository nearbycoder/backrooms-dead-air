import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import sharp from 'sharp'
import { catalog, generate } from '../../src/world/catalog'
import { apertureSlot, apertureCount } from '../../src/world/apertures'
import type { Room } from '../../src/world/room'
import { exportScene } from './scene'

const folder = 'public/light/reach/'
const work = '.work/passages/'
const table = 'src/engine/data/reach.bin'
const stride = 3 * apertureCount
const revision = createHash('sha256')
  .update(fs.readFileSync('tools/bake/passages.cpp'))
  .update(fs.readFileSync('tools/bake/passages.ts'))
  .update(fs.readFileSync('src/world/apertures.ts'))
  .digest('hex')
  .slice(0, 10)
export function passageHash(map: { sha: string; samples: number; bounces: number }) {
  return [revision, map.sha, map.samples, map.bounces].join('-')
}

// Average the directional probes looking back into the room, just inside
// each opening. Combine the direct and indirect terms in linear space.
// These outgoing values can serve any of the neighboring placements.
export function outgoing(r: Room, pixels: Buffer, height: number) {
  const data = Buffer.alloc(stride)
  const yScale = 5 / (Math.min(9, r.h) - 0.36)
  for (const portal of r.ports) {
    const slot = apertureSlot(portal.x, portal.z)
    const side = Math.floor(slot / 3),
      face = [4, 0, 5, 1][side]
    const sum = [0, 0, 0]
    let weights = 0
    for (const shift of [-1, 0, 1]) {
      const pos = shift * portal.w * 0.314
      const x = Math.max(0, Math.min(15.999, (portal.x + (side % 2 === 0 ? pos : 0) + 12) / 1.5))
      const z = Math.max(0, Math.min(15.999, (portal.z + (side % 2 ? pos : 0) + 12) / 1.5))
      // Integrate three vertical bands. Choose the closest probe in each.
      for (const t of [0.19, 0.5, 0.81]) {
        const y = Math.max(0, Math.min(5, Math.round((portal.h * t - 0.18) * yScale)))
        const weight = (shift === 0 ? 2 : 1) * (t === 0.5 ? 2 : 1)
        const at = 4 * ((height + Math.floor(z)) * 2048 + Math.floor(x) + 16 * (y + 6 * face))
        for (let k = 0; k < 3; k++)
          sum[k] += weight * (pixels[at + k] ** 2 + pixels[at + k + 4 * 6 * 6 * 16] ** 2)
        weights += weight
      }
    }
    for (let k = 0; k < 3; k++) data[3 * slot + k] = Math.min(255, Math.round(Math.sqrt(sum[k] / weights)))
  }
  return data
}
export async function bakePassages(queue: string[]) {
  fs.mkdirSync(folder, { recursive: true })
  fs.mkdirSync(work, { recursive: true })
  const manifest = folder + 'index.json'
  const read = (path: string) => JSON.parse(fs.readFileSync(path, 'utf8'))
  const index: Record<string, string> = fs.existsSync(manifest) ? read(manifest) : {}
  const maps = read('public/light/index.json')
  const bytes = fs.existsSync(table) ? fs.readFileSync(table) : Buffer.alloc(catalog.length * stride)
  const input = work + 'scene-' + process.pid
  if (bytes.length !== catalog.length * stride) throw Error('Regenerate reach.bin from the current catalog')
  let built = 0
  for (const id of queue) {
    const i = catalog.indexOf(id)
    if (i < 0 || id === 'store') continue
    const dst = folder + id + '.webp'
    const digest = passageHash(maps[id])
    if (!process.env.FORCE && index[id] === digest && fs.existsSync(dst) && fs.existsSync(table)) continue
    const r = generate(id)
    if (!r.ports.length) continue
    const { data, width, height, sha } = exportScene(id)
    if (maps[id].sha !== sha) throw Error('Regenerate base map for ' + id)
    const ports = r.ports.map(({ x, z, w, h }) =>
      [
        apertureSlot(x, z),
        Math.abs(x) > 11 ? 12 * Math.sign(x) : x,
        0,
        Math.abs(z) > 11 ? 12 * Math.sign(z) : z,
        w,
        h,
      ].join(' '),
    )
    if (built === 0)
      execFileSync(
        process.env.CXX || 'c++',
        [
          '-std=c++20',
          '-O3',
          '-ffast-math',
          '-march=native',
          '-fopenmp',
          'tools/bake/passages.cpp',
          '-o',
          input + '.solver',
        ],
        { stdio: 'inherit' },
      )
    fs.writeFileSync(input + '.room', data)
    fs.writeFileSync(input + '.doors', ports.join('\n') + '\n')
    execFileSync(input + '.solver', [input + '.room', input + '.doors', input + '.rgb'], {
      stdio: 'inherit',
      env: { ...process.env, OMP_NUM_THREADS: process.env.OMP_NUM_THREADS ?? '12' },
    })
    const field = fs.readFileSync(input + '.rgb')
    if (field.length !== width * height * 3) throw Error('Missing form factors for ' + id)
    await sharp(field, { raw: { width, height, channels: 3 } })
      .webp({ lossless: true, effort: 2 })
      .toFile(input + '.webp')
    fs.renameSync(input + '.webp', dst)
    const values = await sharp('public/light/' + id + '.webp')
      .ensureAlpha()
      .raw()
      .toBuffer()
    if (values.length !== 2048 * (height + 16) * 4) throw Error('Incorrect probe format ' + id)
    outgoing(r, values, height).copy(bytes, i * stride)
    index[id] = digest
    if (++built % 64 === 0) console.log('Integrated', built, 'aperture fields through', id)
  }
  if (built) {
    fs.writeFileSync(table, bytes)
    fs.writeFileSync(
      manifest,
      JSON.stringify(
        Object.fromEntries(catalog.filter((id) => id in index).map((id) => [id, index[id]])),
        null,
        2,
      ) + '\n',
    )
    for (const ext of ['.room', '.doors', '.rgb', '.solver']) fs.rmSync(input + ext, { force: true })
  }
  console.log('Baked', built, 'new passage maps')
}
