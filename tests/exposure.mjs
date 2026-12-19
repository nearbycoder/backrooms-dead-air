// Move from the shop to sunlight to a dark corridor. Keep the new image
// fixed while stepping the real light meter at different refresh rates.
import { browser, local, monitor, byteColorBuffers } from './browser.mjs'
import assert from 'node:assert/strict'

const b = await browser()
try {
  for (const bytes of [false, true]) {
    const p = await b.newPage({ viewport: { width: 800, height: 450 } })
    const errors = monitor(p)
    if (bytes) await p.addInitScript(byteColorBuffers)
    await p.goto(local + 'tests/lab.html?solo&level=2')
    await p.waitForFunction(() => window.labReady)
    const reports = await p.evaluate(async () => {
      const { g, view, fx } = window
      const { adapt, adaptation } = g.optics
      function measure() {
        const raw = new Uint8Array(8)
        g.gl.readRenderTargetPixels(adaptation[0], 0, 0, 2, 1, raw)
        return Array.from(raw.slice(0, 4), (v, i) => ((v + raw[i + 4] / 255) / 255) * (i ? 2 : 2.25))
      }
      function step(n, delta, hold = 0) {
        for (let i = 0; i < n; i++) {
          adapt.set({ previous: adaptation[0].texture, hold, delta })
          adapt.draw(g.gl, adaptation[1])
          adaptation.reverse()
        }
        g.gl.setRenderTarget(null)
        return measure()
      }
      const results = []
      for (const rate of [30, 120, 240]) {
        fx.exposureLock = false
        await view('store')
        step(12, 1)
        fx.exposureLock = true
        for (const args of [
          ['deep-end', 2.2, 9.23, 0.34, -0.19, 1.66, true],
          ['rupture', 0.01, 8.5, 0.18, 0.004, 1.61],
          ['threshold', -0.67, 7.45, 0.152, -0.052],
        ]) {
          const before = measure()
          await view(...args)
          const locked = step(24, 1 / rate, 1)
          const half = step(rate / 2, 1 / rate)
          const last = step(3.5 * rate, 1 / rate)
          const target = step(16, 1)
          results.push({ room: args[0], rate, before, locked, half, last, target })
        }
      }
      if (g.gl.getContext().getError()) throw Error('Invalid exposure framebuffer')
      return results
    })
    for (const v of reports) {
      const { rate, before, locked, half, last, target } = v
      assert.deepEqual(before, locked)
      assert.ok(Math.abs(target[0] - before[0]) > 0.15)
      for (let k = 0; k < 4; k++) {
        const decay = k ? 0.89 : target[k] < before[k] ? 5 : 1.45
        const expected = (t) => target[k] + (before[k] - target[k]) * Math.exp(-t * decay)
        assert.ok(Math.abs(half[k] - expected(0.5)) < 0.003, JSON.stringify(v))
        assert.ok(Math.abs(last[k] - expected(4)) < 0.005, JSON.stringify(v))
      }
      console.log({ bytes, room: v.room, rate, exposure: last[0], target: target[0] })
    }
    assert.deepEqual(errors, [])
    await p.close()
  }
} finally {
  await b.close()
}
