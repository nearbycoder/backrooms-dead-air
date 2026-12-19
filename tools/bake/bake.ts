import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import sharp from 'sharp'
import { builders } from '../../src/world/outside/catalog'
import { catalog } from '../../src/world/catalog'
import { packMobile } from './compact'
import { bakeExits } from './exits'
import { bakePassages } from './passages'
import { exportScene } from './scene'
import { swingInputs, writeSwing } from './swing'
import { swings } from '../../src/world/stockroom'
const dir = '.work/bake'
fs.mkdirSync(dir, { recursive: true })
fs.mkdirSync('public/light', { recursive: true })
// The tracer writes one uncompressed room at a time. Reuse that space
// across the entire library. Only the keyed door poses are read again.
const scratch = fs.mkdtempSync(dir + '/trace-')
const executable = scratch + '/tracer'
const base = scratch + '/scene'
process.once('exit', () => fs.rmSync(scratch, { recursive: true, force: true }))
let compiled = false
function compile() {
  if (compiled) return
  const flags = ['-std=c++20', '-O3', '-ffast-math', '-march=native', '-fopenmp']
  execFileSync(process.env.CXX || 'c++', [...flags, 'tools/bake/tracer.cpp', '-o', executable], {
    stdio: 'inherit',
  })
  compiled = true
}
const spp = Number(process.env.SPP ?? 768),
  bounces = Number(process.env.BOUNCES ?? 5)
const selected = process.argv.slice(2)
const queue = selected.length ? selected : [...catalog, 'service-car', ...Object.keys(builders)]
const manifest = 'public/light/index.json'
const times: Record<string, { samples: number; bounces: number; sha: string; swing?: string }> =
  fs.existsSync('public/light/index.json')
    ? JSON.parse(fs.readFileSync('public/light/index.json', 'utf8'))
    : {}

for (const id of queue) {
  const { data, width, height, sha } = exportScene(id)
  const old = times[id]
  const sweep = swings(id) ? swingInputs(id) : undefined
  const out = 'public/light/' + id + '.webp'
  if (
    old?.sha === sha &&
    old?.swing === sweep?.hash &&
    (!sweep || fs.existsSync('public/light/hinge/' + id + '.webp')) &&
    old.samples >= spp &&
    old.bounces >= bounces &&
    fs.existsSync(out) &&
    !process.env.FORCE
  )
    continue
  function run(data: string, label: string, digest: string) {
    const cache = dir + '/hinge-' + digest + '-' + spp + '-' + bounces + '.rgba'
    if (sweep && fs.existsSync(cache) && !process.env.FORCE) return fs.readFileSync(cache)
    compile()
    fs.writeFileSync(base + '.room', data)
    process.stdout.write(label + ' ')
    execFileSync(executable, [base + '.room', base + '.rgba', String(spp), String(bounces)], {
      env: { ...process.env, OMP_NUM_THREADS: process.env.OMP_NUM_THREADS ?? '20' },
      stdio: 'inherit',
    })
    const bytes = fs.readFileSync(base + '.rgba')
    if (sweep) fs.writeFileSync(cache, bytes)
    return bytes
  }
  const buffer = run(data, id, sha)
  const layer = width * height * 4
  if (buffer.byteLength !== 4 * width * (height + 16) * 4) throw Error('Incomplete output for ' + id)
  if (sweep) {
    const frames = sweep.scenes.map(({ data, sha }, n) =>
      run(data, id + ' hinge ' + n, sha).subarray(0, layer * 2),
    )
    await writeSwing(id, frames, width, height)
  }
  // Row-pack the four planes together so even the tallest rooms fit a
  // 2048px texture. Keep the probe slices in the strip at the bottom.
  const pixels = Buffer.allocUnsafe(buffer.byteLength)
  const stride = width * 4
  for (let row = 0; row < height; row++) {
    for (let i = 0; i < 4; i++) {
      const start = i * layer + row * stride
      buffer.copy(pixels, (row * 4 + i) * stride, start, start + stride)
    }
  }
  buffer.copy(pixels, 4 * layer, 4 * layer)
  const img = sharp(pixels, { raw: { width: width * 4, height: height + 16, channels: 4 } }).webp({
    lossless: true,
    effort: 4,
    exact: true,
  })
  const tmp = base + '.webp'
  await img.toFile(tmp)
  fs.renameSync(tmp, out)
  if (fs.existsSync(manifest)) Object.assign(times, JSON.parse(fs.readFileSync(manifest, 'utf8')))
  times[id] = { samples: spp, bounces, sha, swing: sweep?.hash }
  fs.writeFileSync(scratch + '/index.json', JSON.stringify(times, null, 2) + '\n')
  fs.renameSync(scratch + '/index.json', manifest)
}

await packMobile(queue, times)
await bakePassages(queue)
bakeExits(queue)
