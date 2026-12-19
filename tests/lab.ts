import { DataUtils } from 'three'
import { sites, siteIndex, bathIDs, bathsAt } from '../src/world/sites'
import { Decorations } from '../src/engine/objects'
import { Engine, type RenderFX } from '../src/engine/renderer'
import { buildDestination, builders } from '../src/world/outside/catalog'
import { generate } from '../src/world/catalog'
import { makeSection } from '../src/world/atlas'
import type { Placement } from '../src/engine/plate'
import { ARRIVAL } from '../src/world/threshold'
import { STORE_START } from '../src/world/store'
import '@fontsource-variable/inter/index.css'
const canvas = document.querySelector('canvas')!
const g = new Engine(canvas)
const qs = new URLSearchParams(location.search)
const level = Number(qs.get('level') ?? 3)
g.quality(level)
await Promise.all([document.fonts.ready, g.init()])
const fx: RenderFX = {
  time: 0,
  dt: 0.016,
  torch: false,
  flicker: 1,
  glitch: 0,
  fade: 0,
  film: 0.65,
  bounce: true,
  pressure: 0,
  brightness: 1,
  exposureLock: false,
}
const decor: Decorations[] = []
async function view(
  id: string,
  x?: number,
  z?: number,
  yaw?: number,
  pitch?: number,
  h = 1.6,
  torch = false,
  bounce = true,
) {
  if (g.active?.room.id !== id) {
    // Keep the same neighbors and camera for comparisons. Optionally build
    // their seeded walls, clear openings and paired lighting as in play.
    const connected = qs.has('connected') && !builders[id] && id !== 'store'
    const insert = (p: Placement) =>
      g.insert(connected ? makeSection(p.room, p.x, p.z, p.turn, p.seed, Number(qs.get('connected'))) : p)
    for (const d of decor.splice(0)) d.dispose()
    g.clear()
    await insert({
      key: id,
      x: 0,
      z: 0,
      turn: 0,
      seed: 713,
      room: builders[id] ? buildDestination(id) : generate(id),
    })
    if (siteIndex.has(id)) {
      const n = siteIndex.get(id)!,
        center = sites[Math.floor(n / 9)]
      const a = n % 3,
        b = Math.floor((n % 9) / 3)
      await Promise.all(
        Array.from({ length: 9 }, async (_, i) => {
          const key = center.id + '-' + i
          if (key === id) return
          await insert({
            key,
            x: (i % 3) - a,
            z: Math.floor(i / 3) - b,
            turn: 0,
            seed: i * 811,
            room: generate(key),
          })
        }),
      )
    } else if (!builders[id] && id !== 'store' && !qs.has('solo')) {
      await Promise.all(
        [
          [1, 0],
          [1, -1],
          [0, -1],
          [-1, -1],
          [-1, 0],
          [-1, 1],
          [0, 1],
          [1, 1],
        ].map(([x, z], i) => {
          const n = bathIDs.indexOf(id)
          const neighbor = n < 0 ? undefined : bathsAt(x - (n === 2 ? 1 : 0), z - (n > 1 ? n + 1 : n + 2))
          return insert({
            key: neighbor ?? id + i,
            x,
            z,
            turn: neighbor ? 0 : i % 4,
            seed: i * 111,
            room: generate(neighbor ?? ['switchback', 'warren', 'copy', 'column'][i % 4]),
          })
        }),
      )
    }
    g.use(connected ? '0,0' : id)
    await Promise.all(Array.from(g.plates.values(), (p) => [p.waterReady, p.skyReady]).flat())
    if (connected) await Promise.all(Array.from(g.plates.values(), (p) => p.passage?.ready))
    g.trimCache()
    for (const plate of g.plates.values()) decor.push(new Decorations(plate, new Set()))
  }
  const start = id === 'store' ? STORE_START : ARRIVAL
  g.camera.position.set(x ?? start.x, h, z ?? start.z)
  g.camera.rotation.set(pitch ?? start.pitch, yaw ?? start.yaw, 0, 'YXZ')
  fx.torch = torch
  fx.bounce = bounce
  decor.forEach((d) => d.update(0.2, false, false))
  for (let i = 0; i < 3; i++) {
    fx.dt = 0.8
    fx.time = 0.2
    g.render(fx)
  }
  fx.dt = 0.016
  return { calls: g.gl.info.render.calls, tri: g.gl.info.render.triangles, memory: g.gl.info.memory }
}
async function benchmark(steps = 90) {
  const times: number[] = []
  let t = performance.now()
  for (let i = 0; i < steps; i++) {
    await new Promise(requestAnimationFrame)
    fx.time += 0.016
    g.camera.rotation.y += 0.002
    g.render(fx)
    times.push(performance.now() - t)
    t = performance.now()
  }
  times.splice(0, 10)
  times.sort((a, b) => a - b)
  return {
    width: g.width,
    height: g.height,
    median: times[times.length >> 1],
    p95: times[Math.floor(times.length * 0.95)],
    fps: (1000 * times.length) / times.reduce((a, b) => a + b),
  }
}
Object.assign(window, { g, fx, view, benchmark, decor, DataUtils, labReady: true })
