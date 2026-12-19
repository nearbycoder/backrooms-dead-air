import assert from 'node:assert/strict'
import fs from 'node:fs'
import sharp from 'sharp'
import { browser, local, monitor } from './browser.mjs'
const b = await browser()
fs.mkdirSync('.work/shots', { recursive: true })
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } })
  const errors = monitor(p)
  for (const level of [0, 3]) {
    await p.goto(local + 'tests/lab.html?solo&level=' + level)
    await p.waitForFunction(() => window.labReady)
    await p.evaluate(() => window.view('rose', 0, 2.85, 0, -0.859, 1.59))
    const shape = await p.evaluate(() => {
      const u = window.g.active.shader.uniforms
      if (!u.uWetField.value) return null
      const { width, height, depth } = u.uRipples.value.image
      return [width, height, depth]
    })
    assert.deepEqual(shape, level === 0 ? [80, 80, 40] : [144, 144, 72])
    const snapshot = async (name) => {
      const data = await p.screenshot()
      await sharp(data)
        .jpeg({ quality: 95 })
        .toFile('.work/shots/' + name + level + '.jpg')
      return sharp(data).raw().toBuffer()
    }
    await p.evaluate(() => {
      window.fx.time = 6.52
      window.fx.film = 0
      window.fx.exposureLock = true
      window.g.render(window.fx)
    })
    const a = await snapshot('flat')
    await p.evaluate(() => {
      const { g, fx } = window
      for (let i = 0; i < 2; i++)
        g.traces.step(
          { x: 0, z: 0.38 + 0.817 * i, vx: 0, vz: 2.49, y: 0, yaw: 0 },
          5.46 + i * 0.466,
          i ? 1 : -1,
          true,
        )
      g.render(fx)
    })
    const wake = await snapshot('wake')
    let diff = 0
    for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i + 1] - wake[i + 1]) > 7) diff++
    const pushed = await p.evaluate(() => {
      const { g, decor, fx } = window
      const toy = decor[0].objects[0]

      const startX = toy.x,
        startZ = toy.z
      const foot = { x: startX - 0.19, z: startZ + 0.17, y: 0 }
      for (let i = 1; i <= 28; i++) decor[0].update(fx.time + i / 60, false, false, false, foot)
      const dx = toy.x - startX,
        dz = toy.z - startZ
      for (let i = 0; i < 54; i++) {
        g.traces.step(
          { x: 0, z: 0.38 + 0.39 * (i - 51), vx: 0, vz: 1.58, y: 0, yaw: Math.PI },
          6.6 + i * 0.026,
          i % 2 ? 1 : -1,
          false,
        )
      }
      fx.time = 8.133
      g.render(fx)
      return { dx, dz, count: g.traces.prints.count }
    })

    assert.equal(pushed.count, 40)
    assert.ok(pushed.dx > 0 && pushed.dz < 0)
    assert.ok(diff > 1500)
    const snow = await p.evaluate(async () => {
      const { g, view, fx } = window
      await view('last-train', -11, -19, 0, -0.936)
      if (g.traces.prints.visible || g.traces.prints.count || g.traces.waves.some((w) => w.w)) return false
      for (let i = 0; i < 9; i++)
        g.traces.step(
          { x: -11, z: -19.53 - i * 0.636, vx: 0, vz: -2.4, y: 0, yaw: 0 },
          9 + i * 0.37,
          i % 2 ? 1 : -1,
          false,
          'last-train',
        )
      fx.time = 13
      g.render(fx)
      return g.traces.prints.visible
    })
    assert.ok(snow)
    await snapshot('snow')
    await p.evaluate(() => {
      window.fx.time = 83
      window.g.render(window.fx)
    })
    assert.equal(await p.evaluate(() => window.g.traces.prints.visible), false)
    console.log({ level, diff, pushed, snow })
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
