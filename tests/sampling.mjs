// Compare the real-time resolve with a slow reference rendered at 16
// different positions within each pixel. Measure temporal stability on
// a quarter-pixel pan as well, with the film grain held still.
import assert from 'node:assert/strict'
import { browser, local, monitor } from './browser.mjs'
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 1024, height: 576 } })
  const errors = monitor(p)
  await p.goto(local + 'tests/lab.html?level=3&solo')
  await p.waitForFunction(() => window.labReady)
  const report = await p.evaluate(async () => {
    const { g, fx, view } = window
    const gl = g.gl.getContext(),
      camera = g.camera
    const w = gl.drawingBufferWidth,
      h = gl.drawingBufferHeight
    const stats = {}
    for (const args of [
      ['threshold', -0.66, 8.15, 0.012, -0.027],
      ['store'],
      ['deep-end', 2.2, 9.23, 0.34, -0.19, 1.66],
      ['camp', 0.846, 27.981, 0.22, 0.039, 1.64],
    ]) {
      fx.film = 0
      fx.exposureLock = false
      await view(...args)
      fx.dt = 0
      fx.exposureLock = true
      for (let i = 0; i < 4; i++) g.render(fx)
      const draw = (x, y, filter) => {
        camera.projectionMatrix.elements[8] = (x * 2) / w
        camera.projectionMatrix.elements[9] = (y * 2) / h
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
        g.optics.final.set({ uFilter: filter })
        g.render(fx)
        const a = new Uint8Array(w * h * 4)
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a)
        return a
      }
      const sum = new Float32Array(w * h)
      for (let y = 0; y < 4; y++)
        for (let x = 0; x < 4; x++) {
          const a = draw((x - 1.5) / 4, (y - 1.5) / 4, false)
          for (let i = 0; i < sum.length; i++) sum[i] += a[4 * i + 1] / 16
        }
      const output = []
      for (const filter of [false, true]) {
        const a = draw(-0.125, -0.064, filter)
        const b = draw(0.125, 0.064, filter)
        const sample = draw(0, 0, filter)
        let delta = 0,
          error = 0,
          high = 0
        for (let i = w; i < sum.length - w; i++) {
          const k = 4 * i + 1
          const d = sample[k] - sum[i]
          error += d * d
          delta += (a[k] - b[k]) ** 2
          high += Math.abs(d) > 29 ? 1 : 0
        }
        output.push({
          error: +Math.sqrt(error / (w * h)).toFixed(3),
          motion: +Math.sqrt(delta / (w * h)).toFixed(3),
          high,
        })
      }
      stats[args[0]] = output
    }
    return stats
  })
  console.log(report)
  assert.deepEqual(errors, [])
  for (const row of Object.values(report)) {
    assert.ok(row[1].motion < row[0].motion)
    assert.ok(row[1].error < row[0].error)
  }
} finally {
  await b.close()
}
