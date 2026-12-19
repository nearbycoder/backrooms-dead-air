import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { destinations, entry, height, sill, width } from '../../src/world/outside/destinations'
import { exportScene } from './scene'

export const cols = 96,
  rows = 114,
  samples = 2048,
  bounces = 5
const file = 'src/engine/data/exits.json'
const version = createHash('sha256')
  .update(fs.readFileSync('tools/bake/exits.cpp'))
  .digest('hex')
  .slice(0, 12)
export function parameters(id: string) {
  const door = entry(id)
  if (door.a !== Math.PI || door.x !== 0) throw Error('Reorient the exterior light sampler')
  return [width, height, door.z - sill, door.y + 0.021, cols, rows, samples, bounces].join(' ')
}
export function exitVersion(id: string, sha: string) {
  return [version, sha, parameters(id)].join(' ')
}
export function bakeExits(queue: string[]) {
  if (!destinations.some(({ id }) => queue.includes(id))) return
  const data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}
  const work = '.work/bake'
  const solver = work + '/exit-' + process.pid
  fs.mkdirSync(work, { recursive: true })
  let generated = false
  try {
    for (const { id } of destinations) {
      const scene = exportScene(id)
      const revision = exitVersion(id, scene.sha)
      if (data[id]?.revision === revision && (!process.env.FORCE || !queue.includes(id))) continue
      if (!generated) {
        execFileSync(process.env.CXX || 'c++', [
          '-std=c++20',
          '-O3',
          '-fopenmp',
          'tools/bake/exits.cpp',
          '-o',
          solver,
        ])
        generated = true
      }
      const values = execFileSync(solver, { input: parameters(id) + '\n' + scene.data, encoding: 'utf8' })
        .trim()
        .split(/\s+/)
        .map(Number)
      if (values.length !== cols * rows + 6 || values.some((v) => !Number.isFinite(v)))
        throw Error('Invalid portal illumination')
      const direct = values.slice(0, 3),
        bounce = values.slice(3, 6)
      const mask: number[] = []
      for (const value of values.slice(6)) {
        if (mask.at(-1) === value) mask[mask.length - 2]++
        else mask.push(1, value)
      }
      console.log(
        id,
        direct,
        bounce,
        mask.length / 2,
        'runs',
        values.slice(6).reduce((a, b) => a + b, 0) / (cols * rows * 255),
      )
      data[id] = { revision, direct, bounce, mask }
    }
    if (generated) fs.writeFileSync(file, JSON.stringify(data) + '\n')
  } finally {
    fs.rmSync(solver, { force: true })
  }
}
