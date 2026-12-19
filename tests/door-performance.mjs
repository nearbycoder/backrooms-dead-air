// Measure simultaneous views on the approach to a loaded exterior.
// Sample steady-state camera motion, with the flashlight and film enabled.
import { atDoor } from './at-door.mjs'
import { byteColorBuffers, browser, monitor, local } from './browser.mjs'
import assert from 'node:assert/strict'
const options = {
  levels: (process.env.LEVELS || '3,5').split(',').map(Number),
  steps: Number(process.env.BENCH || 60),
  distances: (process.env.DEPTHS || '.26,1.7,2.9').split(',').map(Number),
}
assert.ok(Number.isInteger(options.steps) && options.steps > 0)
const b = await browser()
try {
  const p = await b.newPage({
    viewport: { width: Number(process.env.W || 1920), height: Number(process.env.H || 1080) },
  })
  const errors = monitor(p)
  if (process.env.BYTE) await p.addInitScript(byteColorBuffers)
  await p.goto(local)
  await p.click('#play')
  await p.waitForSelector('#hud:not([hidden])')
  const sites = process.argv.slice(2)
  if (!sites.length)
    sites.push(
      ...(await p.evaluate(async () =>
        Object.keys((await import('/src/world/outside/catalog.ts')).builders),
      )),
    )

  for (const name of sites) {
    await atDoor(p, name, options.levels[0], Math.max(1.76, ...options.distances))
    const result = await p.evaluate(async ({ levels, steps, distances }) => {
      const g = game,
        e = g.engine,
        p = g.player
      const door = g.current.door
      const { turn } = await import('/src/world/math.ts')
      const rows = []
      await g.crossings.view.dest.skyReady
      p.torch = g.fx.torch = true
      g.fx.film = 0.65
      for (const level of levels) {
        e.quality(level)
        const timeout = performance.now() + 20000
        while (e.compact !== e.wantsCompact || g.crossings.view.dest.compact !== e.wantsCompact) {
          if (performance.now() > timeout) throw Error('Timed out waiting for the material switch')
          await new Promise(requestAnimationFrame)
        }
        for (const z of distances) {
          const gaps = []
          let stamp = 0
          for (let i = -18; i < steps; i++) {
            const time = await new Promise(requestAnimationFrame)
            if (i >= 0) gaps.push(time - stamp)
            stamp = time
            const [a, b] = turn(0.11 * Math.cos(i * 0.03), z, door.a)
            Object.assign(p, {
              x: door.x + a,
              z: door.z + b,
              yaw: door.a + 0.11 * Math.sin(i * 0.037),
              pitch: -0.05,
            })
            p.apply(e.camera, g.time, g.prefs)
            g.fx.dt = 1 / 60
            g.time += g.fx.dt
            g.draw()
          }
          gaps.sort((a, b) => a - b)
          rows.push({
            level,
            z,
            w: e.width,
            h: e.height,
            fps: +((1000 * steps) / gaps.reduce((s, t) => s + t, 0)).toFixed(1),
            median: +gaps[steps >> 1].toFixed(2),
            p95: +gaps[Math.floor(0.95 * steps)].toFixed(2),
            late: gaps.filter((t) => t > 22).length,
            projected: !!g.crossings.view.shader.uniforms.projected.value,
          })
        }
      }
      return rows
    }, options)
    for (const r of result) console.log(name, JSON.stringify(r))
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
