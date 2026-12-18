// Exercise the actual browser renderer, model worker, geometry cache, lighting
// and section turnover at an accelerated pace on a collision-checked route.
import { createServer } from 'vite'
import { browser, monitor } from './browser.mjs'
import assert from 'node:assert/strict'
const server = await createServer({
  server: { host: '127.0.0.1', port: 5182, strictPort: true, hmr: false, watch: null },
})
await server.listen()
const b = await browser()
const level = Number(process.env.LEVEL ?? 1)
const count = Number(process.env.ROOMS ?? 176)
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = monitor(p),
    client = await p.context().newCDPSession(p)
  let size = 0
  await client.send('Network.enable')
  client.on('Network.loadingFinished', (e) => {
    size += e.encodedDataLength
  })
  await p.goto('http://127.0.0.1:5182/tests/lab.html?level=' + level)
  await p.waitForFunction(() => window.labReady)
  const summary = await p.evaluate(
    async ([seed, count, step]) => {
      const { walk } = await import('/tests/endurance.ts')
      const { Decorations } = await import('/src/engine/objects.ts')
      const { Stream } = await import('/src/game/stream.ts')
      const { where } = await import('/src/world/atlas.ts')
      const { visited, stats } = walk(seed, count, step)
      const { g, fx } = window
      const deco = new Map()
      const stream = new Stream(
        g,
        seed,
        (s) => deco.set(s.key, new Decorations(g.plates.get(s.key), new Set())),
        (key) => {
          deco.get(key)?.dispose()
          deco.delete(key)
        },
      )
      await stream.enter(12.1, 0)
      const results = {
        plates: 0,
        hot: 0,
        textures: 0,
        geometry: 0,
        waits: 0,
        missing: 0,
        worstWait: 0,
        frames: 0,
      }
      let i = 0
      window.advance = async (steps) => {
        const times = [],
          submit = []
        let start = performance.now()
        for (let j = 0; j < steps && i < visited.length; j++, i++) {
          await new Promise(requestAnimationFrame)
          const t = performance.now()
          if (j) times.push(t - start)
          start = t
          const [x, z, y] = visited[i]
          const [nx, nz] = visited[Math.min(visited.length - 1, i + 2)]
          const id = where(x, z)
          if (!g.plates.has(id)) {
            const until = performance.now()
            results.waits++
            while (!g.plates.has(id)) {
              if (performance.now() - until > 7000) throw Error('Missing plate ' + id)
              stream.update(x, z)
              await new Promise(requestAnimationFrame)
            }
            results.worstWait = Math.max(results.worstWait, performance.now() - until)
          }
          stream.update(x, z)
          if (g.active?.place.key !== id || !deco.has(id)) throw Error('Lost active plate ' + id)
          g.camera.position.set(x, y + 1.61, z)
          g.camera.rotation.set(-0.08, Math.atan2(x - nx, z - nz), 0, 'YXZ')
          fx.time = (i * step * 0.24) / 4.7
          fx.torch = i % 188 < 64
          for (const d of deco.values()) d.update(fx.time, false, false)
          g.render(fx)
          submit.push(performance.now() - t)
          results.plates = Math.max(results.plates, g.plates.size)
          results.hot = Math.max(results.hot, g.cache.size)
          results.textures = Math.max(results.textures, g.gl.info.memory.textures)
          results.geometry = Math.max(results.geometry, g.gl.info.memory.geometries)
          results.frames++
          if (g.gl.getContext().isContextLost()) throw Error('Lost GL')
        }
        const percent = (a, q) => +a.sort((a, b) => a - b)[Math.floor(a.length * q)]?.toFixed(2)
        return {
          ...results,
          i,
          done: i >= visited.length,
          ms50: percent(times, 0.5),
          ms95: percent(times, 0.95),
          cpu95: percent(submit, 0.95),
          current: g.active.place.key,
        }
      }
      return { ...stats, frames: visited.length }
    },
    [Number(process.env.SEED ?? 53172), count, Number(process.env.STEP ?? 4)],
  )
  console.log('route', summary)
  let results
  const memory = []
  for (;;) {
    results = await p.evaluate(() => window.advance(480))
    await client.send('HeapProfiler.collectGarbage')
    const heap = await client.send('Runtime.getHeapUsage')
    const mb = Math.round((heap.usedSize + heap.backingStorageSize) / 1048576)
    memory.push(mb)
    console.log(JSON.stringify({ ...results, mb, transfer: Math.round(size / 1e6) }))
    assert.ok(!errors.length, errors.join('\n'))
    if (results.done) break
  }
  assert.ok(results.hot <= Math.max(32, results.plates + 3))
  assert.ok(results.worstWait < 2000)
  if (memory.length > 4) assert.ok(memory.at(-1) < Math.max(...memory.slice(1, 4)) * 1.61 + 40, memory)
} finally {
  await b.close()
  await server.close()
}
