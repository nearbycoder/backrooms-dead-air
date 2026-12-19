// Force the large-frame depth path on a small buffer. All material programs
// must agree on which side of the wall (or cutout) reached the eye.
import assert from 'node:assert/strict'
import { browser, local, monitor } from './browser.mjs'
const b = await browser()
try {
  const p = await b.newPage({
    viewport: { width: Number(process.env.W || 1024), height: Number(process.env.H || 576) },
  })
  const errors = monitor(p)
  await p.goto(local + 'tests/lab.html?level=5&connected=9')
  await p.waitForFunction(() => window.labReady)
  const cases = process.argv.slice(2)
  const rows = await p.evaluate(
    async (cases) => {
      const { view, g, fx } = window
      const gl = g.gl.getContext()
      const results = []
      const color = g.colorPass.bind(g)
      const shot = (pixels) => {
        g.colorPass = (eye) => color(eye, pixels)
        g.render(fx)
        const out = new Uint8Array(g.width * g.height * 4)
        gl.readPixels(0, 0, g.width, g.height, gl.RGBA, gl.UNSIGNED_BYTE, out)
        return out
      }
      fx.film = 0
      for (const id of cases) {
        fx.exposureLock = false
        await view(id)
        fx.dt = 0
        fx.exposureLock = true
        fx.torch = true
        for (let i = 0; i < 4; i++) g.render(fx)
        const a = shot(3840 * 2160),
          b = shot(0)
        const samples = a.length / 4
        let total = 0,
          large = 0,
          peak = 0
        for (let i = 0; i < a.length; i += 4) {
          const r = Math.abs(a[i] - b[i]),
            g = Math.abs(a[i + 1] - b[i + 1]),
            b0 = Math.abs(a[i + 2] - b[i + 2])
          const delta = Math.max(r, g, b0)
          if (delta > 15) large++
          total += delta
          peak = Math.max(peak, delta)
        }
        results.push({ id, error: total / samples, large: large / samples, peak })
        if (gl.getError()) throw Error('WebGL missed a depth target')
      }
      return results
    },
    cases.length
      ? cases
      : [
          'canopy',
          'passage',
          'threshold',
          'sales',
          'keys',
          'assembly',
          'steamworks',
          'avenue',
          'foodcourt',
          'baths',
        ],
  )
  console.table(rows)
  assert.deepEqual(errors, [])
  for (const r of rows) assert.ok(r.error < 0.15 && r.large < 0.0015, JSON.stringify(r))
} finally {
  await b.close()
}
