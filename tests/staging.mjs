// Hold back a high resolution scan. Verify a slow connection can play,
// and that choosing Phone while the upgrade is in flight always wins.
import { browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'

const b = await browser()
try {
  for (const manual of [false, true]) {
    const p = await b.newPage({ viewport: { width: 972, height: 580 } })
    const errors = monitor(p)
    await p.addInitScript(() => {
      Object.defineProperty(navigator, 'hardwareConcurrency', { value: 12 })
      Object.defineProperty(navigator, 'deviceMemory', { value: 8 })
      const entries = performance.getEntriesByType.bind(performance)
      performance.getEntriesByType = (type) =>
        type === 'resource'
          ? [
              ...entries(type),
              { responseStart: 104, responseEnd: 470, transferSize: 240020, encodedBodySize: 240000 },
            ]
          : entries(type)
    })
    const hold = Promise.withResolvers()
    const scan = /\/materials\/carpet\.webp(\?.*)?$/
    await p.route(scan, async (r) => {
      await hold.promise
      await r.continue()
    })
    await p.goto(local)
    await p.evaluate(async () => {
      const { Engine } = await import('/src/engine/renderer.ts')
      const start = Engine.prototype.init
      Engine.prototype.init = function (...args) {
        this.fillTime = 0.8
        this.skipAdaptive = true
        return start.apply(this, args)
      }
    })
    const requested = p.waitForRequest(scan)
    await p.click('#play')
    await p.waitForSelector('#hud:not([hidden])')
    const status = () =>
      p.evaluate(() => {
        const g = game.engine
        return [
          g.auto,
          g.maps.albedo.image.width,
          g.maps.normal.image.width,
          g.active.compact,
          g.active.data.map.image.width,
          [...g.plates.values(), ...g.detached].every(
            (p) =>
              p.shader.uniforms.uAlbedo.value === g.maps.albedo &&
              p.shader.uniforms.uNormal.value === g.maps.normal,
          ),
        ]
      })
    assert.deepEqual(await status(), [true, 512, 256, false, 2048, true])
    await requested
    if (manual) await p.evaluate(() => game.engine.quality(0))
    hold.resolve()
    await p.waitForFunction(
      manual
        ? () => game.engine.active.compact && game.engine.active.data.compactLighting
        : () => !game.engine.compact,
    )
    await p.waitForTimeout(450)
    const result = await status()
    console.log(manual ? 'Override' : 'Automatic refinement', result)
    assert.deepEqual(
      result,
      manual ? [false, 512, 256, true, 1280, true] : [true, 1024, 512, false, 2048, true],
    )
    assert.deepEqual(errors, [])
    await p.close()
  }
} finally {
  await b.close()
}
