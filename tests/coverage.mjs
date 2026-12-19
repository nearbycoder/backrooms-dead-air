// Switch the multisample attachments without changing canvas dimensions.
// Depth-based effects, mirrors and CRT feeds still use resolved textures.
import { browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await browser()
try {
  const page = await b.newPage({ viewport: { width: 1152, height: 648 } })
  const errors = monitor(page)
  await page.goto(local + 'tests/lab.html?level=5&solo')
  await page.waitForFunction(() => window.labReady)
  const result = await page.evaluate(async () => {
    const { g, fx, view } = window
    const gl = g.gl.getContext()
    const samples = g.optics.scene.samples
    fx.film = 0
    const frame = () => {
      g.render(fx)
      const a = new Uint8Array(g.width * g.height * 4)
      gl.readPixels(0, 0, g.width, g.height, gl.RGBA, gl.UNSIGNED_BYTE, a)
      if (gl.getError() !== gl.NO_ERROR) throw Error('Invalid resolved target')
      return a
    }
    const rooms = []
    for (const room of ['store', 'deep-end']) {
      fx.exposureLock = false
      await view(room)
      fx.exposureLock = true
      fx.dt = 0
      for (let i = 0; i < 6; i++) g.render(fx)
      const a = frame()
      g.optics.resize(g.width, g.height, 0)
      const simple = frame()
      const memory = []
      for (let n = 0; n < 3; n++) {
        g.optics.resize(g.width, g.height, samples)
        g.render(fx)
        memory.push(g.gl.info.memory.textures)
        g.optics.resize(g.width, g.height, 0)
        g.render(fx)
      }
      g.resize()
      const after = frame()
      let changes = 0,
        drift = 0,
        sum = 0
      for (let i = 0; i < after.length; i += 4) {
        if (Math.abs(simple[i] - a[i]) > 6) changes++
        if (Math.abs(after[i] - a[i]) > 2) drift++
        sum += a[i]
      }
      rooms.push({ room, changes, drift, memory, mean: sum / (g.width * g.height) })
    }
    const counts = []
    for (const level of [4, 5, 3, 5]) {
      g.quality(level)
      frame()
      counts.push(g.optics.scene.samples)
    }
    return { supported: g.supportsCoverage, samples, rooms, counts }
  })
  console.log(JSON.stringify(result))
  assert.deepEqual(errors, [])
  assert.equal(result.samples, result.supported ? 4 : 0)
  assert.deepEqual(result.counts, [0, result.samples, 0, result.samples])
  for (const r of result.rooms) {
    if (result.samples) assert.ok(r.changes > 100)
    assert.ok(r.mean > 10 && r.mean < 250)
    assert.equal(r.drift, 0)
    assert.equal(new Set(r.memory).size, 1)
  }
} finally {
  await b.close()
}
