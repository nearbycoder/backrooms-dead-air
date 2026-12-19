// A reflected program and a tighter footprint for moving casters should
// produce the same image as the full program with unbounded lookups.
import assert from 'node:assert/strict'
import { browser, local, monitor } from './browser.mjs'
const b = await browser()
try {
  const page = await b.newPage({ viewport: { width: 1824, height: 1024 } })
  const errors = monitor(page)
  await page.goto(local + 'tests/lab.html?level=5')
  await page.waitForFunction(() => window.labReady)
  const report = await page.evaluate(async () => {
    const { view, g, fx } = window
    const gl = g.gl.getContext()
    const moving = g.movingSun.bind(g)
    const draws = []
    fx.film = 0
    for (const args of [
      ['store'],
      ['threshold'],
      ['dry-hall', 2.122, 7.63, 0.923, -0.167, 1.6, true],
      ['deep-end', 2.2, 9.23, 0.34, -0.19, 1.66, true],
    ]) {
      fx.exposureLock = false
      await view(...args)
      fx.dt = 0
      fx.exposureLock = true
      const plates = [...g.plates.values()]
      const original = plates.map((p) => p.mirrorPass)
      let count = 0,
        casters = 0
      const collect = g.collectCaster
      g.collectCaster = (...args) => {
        casters++
        collect(...args)
      }
      const regular = plates.flatMap((p) => [...p.programs])
      const flags = regular.map((m) => m.defines)
      const frame = (reference) => {
        for (const [i, material] of regular.entries()) {
          const next = reference ? {} : flags[i]
          if (material.defines !== next) {
            material.defines = next
            material.needsUpdate = true
          }
        }
        g.movingSun = reference
          ? (p) => {
              moving(p)
              g.motionBounds.set(-1, -1, 1, 1)
            }
          : moving
        for (const [i, p] of plates.entries())
          p.mirrorPass = function (active) {
            if (!reference) {
              original[i].call(this, active)
              if (active && this.base.material === this.reflected) count++
            }
          }
        g.render(fx)
        const out = new Uint8Array(g.width * g.height * 4)
        gl.readPixels(0, 0, g.width, g.height, gl.RGBA, gl.UNSIGNED_BYTE, out)
        for (const [i, p] of plates.entries()) {
          p.mirrorPass = original[i]
          if ([p.base, p.near, p.grit, ...p.props].some((m) => m.material !== p.shader))
            throw Error('Leaked mirror material')
        }
        g.movingSun = moving
        return out
      }
      for (let i = 0; i < 5; i++) g.render(fx)
      const a = frame(false),
        b = frame(true),
        c = frame(false)
      let sum = 0,
        outliers = 0,
        drift = 0,
        max = 0
      for (let i = 0; i < a.length; i += 4) {
        const d = Math.max(...[0, 1, 2].map((j) => Math.abs(a[i + j] - b[i + j])))
        if (d > 3) outliers++
        sum += d
        if (d > max) max = d
        if (Math.abs(a[i] - c[i]) > 2) drift++
      }
      draws.push({
        name: args[0],
        flags: Object.keys(g.active.shader.defines).join(','),
        count,
        casters,
        max,
        mean: sum / (a.length / 4),
        outliers,
        drift,
      })
      g.collectCaster = collect
    }
    return draws
  })
  console.table(report)
  assert.deepEqual(errors, [])
  assert.ok(report.find((d) => d.name === 'store').flags === 'BUILDING')
  assert.ok(report.find((d) => d.name === 'threshold').flags.includes('WINDOWLESS'))
  assert.ok(report.find((d) => d.name === 'deep-end').flags === 'AQUATIC')
  assert.ok(report.some((d) => d.casters > 0))
  assert.ok(report.find((d) => d.name === 'deep-end').count > 0)
  for (const d of report) {
    assert.equal(d.drift, 0)
    assert.ok(d.mean < 0.05 && d.outliers < 300)
  }
} finally {
  await b.close()
}
