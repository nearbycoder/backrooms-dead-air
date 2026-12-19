// Check the rendered hemisphere on both sides of a cache rotation. Use
// the actual cloud volume and its fallback, without the post lens.
import assert from 'node:assert/strict'
import { browser, local, monitor } from './browser.mjs'
const b = await browser()
try {
  const page = await b.newPage({ viewport: { width: 844, height: 474 } })
  const errors = monitor(page)
  await page.goto(local + 'tests/lab.html?level=3')
  await page.waitForFunction(() => window.labReady)
  const results = await page.evaluate(async () => {
    const { g, view } = window
    const { target } = await import('/src/engine/optics.ts')
    const scene = new g.scene.constructor()
    const rt = target(376, 212, false)
    const cam = new g.camera.constructor(69, 376 / 212, 0.03, 600)
    cam.layers.enable(1)
    cam.rotation.set(0.539, 0.24, 0, 'YXZ')
    const frame = (sky, time, level) => {
      const u = sky.material.uniforms
      u.time.value = time
      u.level.value = level
      sky.prepare(g.gl, time, level)
      g.gl.setRenderTarget(rt)
      g.gl.render(scene, cam)
      const pixels = new Uint8Array(rt.width * rt.height * 4)
      g.gl.readRenderTargetPixels(rt, 0, 0, rt.width, rt.height, pixels)
      g.gl.setRenderTarget(null)
      return pixels
    }
    const delta = (a, b) => {
      let sum = 0,
        peak = 0
      for (let i = 0; i < a.length; i++)
        if (i % 4 !== 3) {
          const v = Math.abs(a[i] - b[i])
          sum += v
          peak = Math.max(peak, v)
        }
      return [(sum * 4) / (3 * a.length), peak]
    }
    const rows = []
    for (const id of ['hollow-point', 'innings', 'relay', 'farrow']) {
      await view(id)
      const p = g.active,
        sky = p.sky
      scene.add(sky)
      try {
        for (const level of [3, 0]) {
          if (!level) await sky.stream(true)
          const u = sky.material.uniforms,
            t = u.interval.value
          const first = frame(sky, t - 0.00005, level)
          const next = u.nextSky.value
          const second = frame(sky, t + 0.00005, level)
          const shared = u.previousSky.value === next
          const later = frame(sky, t + 52, level)
          const repeat = frame(sky, t - 0.00005, level)
          rows.push({
            id,
            level,
            ready: u.fill.value,
            side: next?.image.width,
            shared,
            seam: delta(first, second),
            motion: delta(first, later),
            repeat: delta(first, repeat),
          })
        }
      } finally {
        p.scene.add(sky)
      }
    }
    rt.dispose()
    return rows
  })
  for (const r of results) {
    console.log(r.id, r.level, r.seam, r.motion, r.repeat)
    assert.equal(r.ready, 1)
    assert.equal(r.side, r.level ? 640 : 256)
    assert.ok(r.shared)
    assert.ok(r.seam[0] < 0.01 && r.seam[1] < 5)
    assert.ok(r.motion[0] > 0.28)
    assert.ok(r.repeat[0] < 0.002 && r.repeat[1] <= 1)
  }
  // A missing sky must never block a portal.
  await page.route('**/sky/camp*.webp', (route) =>
    route.fulfill({ status: 200, contentType: 'image/webp', body: 'truncated' }),
  )
  const available = await page.evaluate(async () => {
    await window.view('camp', 0, 0, 0, 0.873)
    const { g } = window
    return [g.active.sky.material.uniforms.fill.value, g.gl.info.render.triangles > 0]
  })
  assert.deepEqual(available, [0, true])
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
