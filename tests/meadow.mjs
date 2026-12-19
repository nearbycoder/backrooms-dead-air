import { browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'

// Reordering clumps during camera culling must not resow the ground.
// On Phone and Low even the closest patch submits no blades.
const b = await browser()
try {
  const page = await b.newPage({ viewport: { width: 1152, height: 648 } })
  const errors = monitor(page)
  await page.goto(local + 'tests/lab.html?solo&level=3')
  await page.waitForFunction(() => window.labReady)
  const result = await page.evaluate(async () => {
    const { g, fx, view } = window
    fx.film = 0
    const c = g.gl.getContext()
    const pixels = () => {
      const a = new Uint8Array(g.width * g.height * 4)
      c.readPixels(0, 0, g.width, g.height, c.RGBA, c.UNSIGNED_BYTE, a)
      if (c.getError() !== 0) throw Error('Error in blade pass')
      return a
    }
    const diff = (a, b) => {
      let n = 0
      for (let i = 0; i < a.length; i += 4) if (Math.abs(b[i + 1] - a[i + 1]) > 5) n++
      return n
    }
    const results = []
    for (const args of [
      ['farrow', 1.53, 19.65, -0.763, -0.43, 1.06],
      ['camp', -0.89, 24.35, 0.93, -0.45, 1.46, true],
      ['hollow-point', 1.44, 17.27, -0.743, -0.54, 1.27],
      ['innings', -2.57, 12.48, 0.19, -0.81, 1.68],
    ]) {
      fx.exposureLock = false
      await view(...args)
      const grass = g.active.meadow
      fx.exposureLock = true
      fx.dt = 0
      for (let i = 0; i < 4; i++) g.render(fx)
      const before = pixels(),
        n = grass.blades
      const original = g.camera.rotation.y
      g.camera.rotation.y += Math.PI
      g.render(fx)
      g.camera.rotation.y = original
      g.render(fx)
      const after = pixels()
      const update = grass.update.bind(grass)
      grass.update = (a, b, q) => update(a, b, { ...q, grit: 0.12 })
      g.render(fx)
      const ground = pixels()
      const off = grass.blades
      grass.update = update
      fx.time += 0.8
      g.render(fx)
      const moved = pixels()
      results.push({
        name: args[0],
        n,
        off,
        drift: diff(before, after),
        detail: diff(after, ground),
        moved: diff(after, moved),
      })
    }
    const count = []
    for (const level of [0, 1, 2, 3, 4, 5]) {
      g.quality(level)
      g.render(fx)
      count.push(g.active.meadow.blades)
    }
    return { results, count }
  })
  console.log(JSON.stringify(result))
  assert.deepEqual(errors, [])
  for (const r of result.results) {
    assert.equal(r.off, 0)
    assert.ok(r.n > 0 && r.n < 150000)
    assert.ok(r.detail > 1350 && r.moved > 360)
    assert.ok(r.drift < 100)
  }
  assert.deepEqual(result.count.slice(0, 2), [0, 0])
  assert.ok(result.count[2] > 0 && result.count[3] > result.count[2] && result.count[4] > result.count[3])
} finally {
  await b.close()
}
