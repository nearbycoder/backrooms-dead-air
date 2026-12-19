// Measure the same unlit partition without moving the camera or allowing
// auto exposure to change. Exercise a rotated neighbor and a narrow opening.
import assert from 'node:assert/strict'
import { browser, local, monitor } from './browser.mjs'

const b = await browser()
try {
  for (const level of [3, 0]) {
    const page = await b.newPage({ viewport: { width: 728, height: 414 } })
    const errors = monitor(page)
    const fields = []
    page.on('request', (r) => {
      if (r.url().includes('/light/reach/')) fields.push(r.url())
    })
    await page.goto(local + 'tests/lab.html?solo&level=' + level)
    await page.waitForFunction(() => window.labReady)
    const results = await page.evaluate(async (level) => {
      const { g, fx } = window
      const { makeSection } = await import('/src/world/atlas.ts')
      const { generate } = await import('/src/world/catalog.ts')
      const insert = (id, z, turn, seed) => g.insert(makeSection(generate(id), 0, z, turn, 771, seed))
      const read = () => {
        g.render(fx)
        const gl = g.gl.getContext(),
          pixels = new Uint8Array(g.width * g.height * 4)
        gl.readPixels(0, 0, g.width, g.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        let sum = 0
        for (let i = 0; i < pixels.length; i += 4)
          sum += 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2]
        return (4 * sum) / pixels.length
      }
      const results = []
      for (const seed of [9, 2]) {
        g.clear()
        const a = await insert('wing-0678', 0, 0, seed)
        const b = await insert('warren', -1, 0, seed)
        g.use(a.place.key)
        g.camera.position.set(-0.48, 1.595, -10.99)
        g.camera.rotation.set(-0.014, Math.PI + 0.038, 0, 'YXZ')
        fx.time = 0.24
        fx.film = 0.17
        await a.passage.ready
        fx.exposureLock = false
        fx.dt = 0.6
        g.render(fx)
        await Promise.all([a.data.passage.pending, b.data.passage.pending])
        g.render(fx)
        g.render(fx)
        fx.dt = 0
        fx.exposureLock = true
        const incoming = a.passage.incoming
        const sill = a.passage.sill.slice(4, 7)
        const peer = b.passage.sill.slice(28, 31)
        const value = read()
        const width = incoming[7]
        const transfer = a.shader.uniforms.uTransfer.value
        g.detach(b)
        const off = read()
        if (incoming[7] !== 0) throw Error('Stale contribution from absent neighbor')
        g.attach(b)
        const back = read()
        const normal = incoming[4]
        g.remove(b.place.key)
        const rotated = await insert('warren', -1, 1, seed)
        const shifted = read()
        const different = incoming[4]
        if (rotated.passage.incoming[4 * 4 + 3] === 0 || incoming[7] !== width)
          throw Error('Rotated slot is closed')
        results.push({
          level,
          seed,
          transfer,
          width,
          value,
          off,
          back,
          shifted,
          normal,
          different,
          sill: Array.from(sill),
          peer: Array.from(peer),
        })
      }
      return results
    }, level)
    console.log(results)
    for (const row of results) {
      assert.equal(row.transfer, level === 3 ? 2 : 1)
      assert.deepEqual(row.sill, row.peer)
      assert.ok(row.value > row.off + 7)
      assert.ok(Math.abs(row.value - row.back) < 1)
      assert.notEqual(row.normal, row.different)
      assert.ok(Math.abs(row.value - row.shifted) > 1)
    }
    assert.ok(results[0].width > results[1].width)
    assert.ok(results[0].value > results[1].value + 1)
    assert.equal(fields.length, level === 3 ? 2 : 0)
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await b.close()
}
