import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import sharp from 'sharp'
import { builders } from '../../src/world/outside/catalog'
import { catalog } from '../../src/world/catalog'
import { exportScene } from './scene'
const dir = '.work/bake'
fs.mkdirSync(dir, { recursive: true })
fs.mkdirSync('public/light', { recursive: true })
const flags = ['-std=c++20', '-O3', '-ffast-math', '-march=native', '-fopenmp']
execFileSync(
  process.env.CXX || 'c++',
  [...flags, 'tools/bake/tracer.cpp', '-o', dir + '/trace-' + process.pid],
  { stdio: 'inherit' },
)
const spp = Number(process.env.SPP ?? 768),
  bounces = Number(process.env.BOUNCES ?? 5)
const selected = process.argv.slice(2)
const queue = selected.length ? selected : [...catalog,'service-car', ...Object.keys(builders)]
const manifest = 'public/light/index.json'
const times: Record<string, { samples: number; bounces: number; sha: string }> = fs.existsSync(
  'public/light/index.json',
)
  ? JSON.parse(fs.readFileSync('public/light/index.json', 'utf8'))
  : {}

for (const id of queue) {
  const { data, width, height, sha } = exportScene(id)
  const old = times[id]
  const base = dir + '/' + id,
    out = 'public/light/' + id + '.webp'
  if (
    old?.sha === sha &&
    old.samples >= spp &&
    old.bounces >= bounces &&
    fs.existsSync(out) &&
    !process.env.FORCE
  )
    continue
  fs.writeFileSync(base + '.room', data)
  process.stdout.write(id + ' ')
  execFileSync(
    dir + '/trace-' + process.pid,
    [base + '.room', base + '.rgba', String(spp), String(bounces)],
    {
      env: { ...process.env, OMP_NUM_THREADS: process.env.OMP_NUM_THREADS ?? '20' },
      stdio: 'inherit',
    },
  )
  const buffer = fs.readFileSync(base + '.rgba')
  // The fourth channel is static sun visibility. Never premultiply RGB by it.
  const img = sharp(buffer, { raw: { width, height: height * 2, channels: 4 } }).webp({
    lossless: true,
    effort: 4,
    exact: true,
  })
  const tmp = base + '.webp'
  await img.toFile(tmp)
  fs.renameSync(tmp, out)
  if (fs.existsSync(manifest)) Object.assign(times, JSON.parse(fs.readFileSync(manifest, 'utf8')))
  times[id] = { samples: spp, bounces, sha }
  fs.writeFileSync(dir + '/index-' + process.pid + '.json', JSON.stringify(times, null, 2) + '\n')
  fs.renameSync(dir + '/index-' + process.pid + '.json', manifest)
}
