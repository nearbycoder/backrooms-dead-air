import { byteColorBuffers, browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } })
  const errors = monitor(p)
  if (process.env.BYTE) await p.addInitScript(byteColorBuffers)
  await p.goto(local + 'tests/lab.html?level=5')
  await p.waitForFunction(() => window.labReady)
  const data = await p.evaluate(async () => {
    const { g, fx } = window
    const { DataUtils } = window
    const walls = []
    function readLight() {
      const rt = g.grid
      const sample = g.hdr ? new Uint16Array(144 * 8 * 4) : new Uint8Array(144 * 8 * 4)
      g.gl.readRenderTargetPixels(rt, 0, 0, 144, 8, sample)
      const values = []
      const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      for (let i = 0; i < sample.length; i++)
        if (i % 4 !== 3) values.push(g.hdr ? DataUtils.fromHalfFloat(sample[i]) : linear(sample[i] / 255))
      return values
    }
    const energy = (a) => a.reduce((acc, s) => acc + s, 0)
    for (const view of [
      ['threshold', 0, 6.1, 0.35, -0.12],
      ['filtration', 0, 8.52, 0.5, -0.137],
      ['deep-end', 4.39, 8.252, -0.811, -0.09],
      ['dry-hall', 2.12, 7.63, 0.93, -0.14],
    ]) {
      await window.view(...view, 1.6, true)
      const count = g.gi.mat.uniforms.uBlockCount.value
      const masked = readLight()
      g.gi.set({ uBlockCount: 0 })
      g.gi.draw(g.gl, g.grid)
      const open = readLight()
      walls.push({
        id: view[0],
        count,
        energy: energy(masked),
        unmasked: energy(open),
        affected: masked.filter((n, i) => n < open[i] - 0.00001).length,
        increased: masked.filter((n, i) => n > open[i] + 0.00001).length,
      })
    }
    const chips = []
    for (const level of [0, 1, 2, 3, 4, 5]) {
      g.quality(level)
      for (const facing of ['near', 'far']) {
        const local = facing === 'near' ? [-6.47, 4.8, 0.431, -1.03, 0.981] : [8.23, 5.82, -0.77, 0.13, 1.6]
        await window.view('dry-hall', ...local, false)
        g.render(fx)
        chips.push({ level, facing, rendered: g.active.rubble.visible })
      }
    }
    return { walls, chips, error: g.gl.getContext().getError() }
  })
  console.log(data)
  assert.ok(!data.error && !errors.length)
  for (const v of data.walls) {
    assert.ok(v.count > 0 && v.affected > 0 && v.increased === 0)
    assert.ok(v.energy > 0 && v.energy < v.unmasked)
  }
  const near = data.chips.filter((c) => c.facing === 'near').map((c) => c.rendered)
  assert.deepEqual(near.slice(0, 2), [0, 0])
  assert.equal(JSON.stringify(near), JSON.stringify([...near].sort((a, b) => a - b)))
  assert.ok(near[5] > 1000 && near[5] < 115000)
  assert.ok(data.chips.every((c) => c.facing === 'near' || c.rendered === 0))
} finally {
  await b.close()
}
