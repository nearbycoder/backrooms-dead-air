// A pool hides the bottom in a top-down draw. Its fragment shader shades
// the refracted hit. Neither a reflection nor a puddle has that guarantee.
import { browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await browser()
try {
  const page = await b.newPage({
    viewport: { width: Number(process.env.W ?? 2152), height: Number(process.env.H ?? 1200) },
  })
  const errors = monitor(page)
  await page.goto(local + 'tests/lab.html?level=5')
  await page.waitForFunction(() => window.labReady)
  const report = await page.evaluate(async () => {
    const { g, fx, view } = window
    const c = g.gl.getContext()
    fx.film = 0
    const draw = g.gl.render.bind(g.gl)
    const results = []
    let grouped = 0
    let include = true
    let depth = 0,
      mirrors = 0
    g.gl.render = (scene, camera) => {
      const use = scene.overrideMaterial?.uniforms?.uFilled
      if (use) {
        if (camera === g.camera) {
          if (!use.value) throw Error('Expected a depth pass for water')
          use.value = include
          depth++
        } else {
          if (use.value) throw Error('Reflection blocked by surface')
          mirrors++
        }
      }
      return draw(scene, camera)
    }
    const render = (on) => {
      include = on
      g.render(fx)
      const a = new Uint8Array(g.width * g.height * 4)
      c.readPixels(0, 0, g.width, g.height, c.RGBA, c.UNSIGNED_BYTE, a)
      if (c.getError() !== 0) throw Error('Render error')
      return a
    }
    for (const pose of [
      ['deep-end', 2.2, 9.23, 0.34, -0.19, 1.66, true],
      ['deep-end', -0.58, 8.95, 0.392, -1.106, 1.65, false],
      ['deep-end', 5.26, -0.41, 1.657, -0.076, -0.582, true],
      ['lantern-bath', -0.17, 6.86, 0.19, -0.288, 1.63, true],
      ['dry-hall', 2.122, 7.63, 0.698, -0.19, 1.6, true],
      ['basin', 1.3, 4.3, 0, -0.4, 1.6, true],
    ]) {
      include = true
      fx.exposureLock = false
      await view(...pose)
      fx.exposureLock = true
      fx.dt = 0
      for (let i = 0; i < 5; i++) g.render(fx)
      const a = render(true),
        b = render(false),
        c = render(true)
      const plate = g.active,
        pool = plate.poolPass
      const split = !!plate.poolPrograms
      if (split) {
        grouped++
        const geo = plate.data.poolSurfaces
        if (
          geo.index.count !== plate.data.shell.index.count ||
          geo.attributes.position !== plate.data.shell.attributes.position
        )
          throw Error('Pool geometry is missing or duplicated')
      }
      plate.poolPass = () => {}
      const regular = render(true)
      plate.poolPass = pool
      if (plate.base.material !== plate.shader || plate.base.geometry !== plate.data.shell)
        throw Error('Pool geometry left active')
      let visible = 0,
        max = 0,
        drift = 0,
        changed = 0,
        total = 0,
        peak = 0
      for (let i = 0; i < a.length; i++) {
        const d = Math.abs(a[i] - b[i])
        max = Math.max(max, d)
        if (d > 3) visible++
        if (Math.abs(c[i] - a[i]) > 3) drift++
        const delta = Math.abs(regular[i] - c[i])
        if (delta > 3) changed++
        peak = Math.max(peak, delta)
        total += delta
      }
      results.push({
        id: pose[0],
        max,
        visible,
        drift,
        split,
        peak,
        changesPerMillion: Math.round((changed * 1e6) / a.length),
        mean: total / a.length,
      })
    }
    return { depth, mirrors, grouped, results }
  })
  console.log(JSON.stringify(report))
  assert.deepEqual(errors, [])
  assert.ok(report.depth > 0 && report.mirrors > 0 && report.grouped >= 4)
  for (const item of report.results) {
    assert.ok(item.visible < 8, item.id)
    assert.equal(item.drift, 0, item.id)
    assert.ok(item.changesPerMillion < 80 && item.mean < 0.003, item.id)
  }
} finally {
  await b.close()
}
