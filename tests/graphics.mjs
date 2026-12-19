import { browser, monitor, local } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await browser()
try {
  for (const mode of ['normal', 'fallback']) {
    const p = await b.newPage({ viewport: { width: 1180, height: 680 } })
    const errors = monitor(p),
      paths = new Set()
    p.on('request', (r) => paths.add(new URL(r.url()).pathname))
    if (mode === 'fallback')
      await p.addInitScript(() => {
        window.Worker = class {
          constructor() {
            throw Error('Worker unavailable')
          }
        }
      })
    await p.goto(local + 'tests/lab.html?level=0&solo')
    await p.waitForFunction(() => window.labReady)
    await p.evaluate(() => view('last-train', -16, 18, 0.99, 0.22))
    assert.ok(![...paths].some((path) => /\/geometry\/spruce/.test(path)))
    assert.ok(![...paths].some((path) => /\/materials\/paper/.test(path)))
    const data = await p.evaluate(async () => {
      const output = []
      function measure() {
        const p = g.active,
          props = p.props,
          idx = props[0].geometry.index
        let count = 0
        for (const { geometry: d } of props) {
          if (d.index !== idx || d.drawRange.start !== count) throw Error('Invalid batch offset')
          count += d.drawRange.count
          if (d.boundingSphere.radius <= 0.1 || !Number.isFinite(d.boundingSphere.radius))
            throw Error('Missing bounds')
          const pos = d.getAttribute('position')
          for (let i = d.drawRange.start; i < count; i += 7) {
            const k = idx.getX(i),
              c = d.boundingSphere.center
            if (Math.hypot(pos.getX(k) - c.x, pos.getY(k) - c.y, pos.getZ(k) - c.z) > d.boundingSphere.radius)
              throw Error('Vertex falls outside sector')
          }
        }
        if (count !== idx.count) throw Error('Unaccounted faces')
        g.render(fx)
        const { geometries, textures } = g.gl.info.memory
        return { detail: g.level, count: count / 3, geometries, textures }
      }
      output.push(measure())
      for (let pass = 0; pass < 2; pass++) {
        for (const level of [3, 0]) {
          for (const rapid of [5, 2, 0, 1, level]) g.quality(rapid)
          const deadline = performance.now() + 9000
          while (
            g.compact !== g.wantsCompact ||
            g.active.compact !== g.wantsCompact ||
            g.active.data.compactLighting !== g.wantsCompact
          ) {
            if (performance.now() > deadline) throw Error('Transition stalled')
            await new Promise(requestAnimationFrame)
          }
          output.push(measure())
        }
      }
      return output
    })
    assert.equal(data[0].count, data[2].count)
    assert.equal(data[1].count, data[3].count)
    assert.ok(data[0].count < data[1].count * 0.7)
    assert.ok(data[4].geometries <= data[2].geometries + 2)
    assert.ok(data[4].textures <= data[2].textures + 1)
    assert.deepEqual(errors, [])
    console.log(mode, data)
    await p.close()
  }
} finally {
  await b.close()
}
