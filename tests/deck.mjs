// Keep the same exposure and the same pixels on the tube while toggling
// only the changing light. Then check the image and end-of-tape behavior.
import { browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
fs.mkdirSync('.work/shots', { recursive: true })
const b = await browser()
try {
  for (const level of [3, 0]) {
    const p = await b.newPage({ viewport: { width: 1024, height: 576 } })
    const errors = monitor(p),
      loads = []
    p.on('request', (r) => {
      if (r.url().includes('/media/sets/')) loads.push(r.url())
    })
    await p.goto(local + 'tests/lab.html?level=' + level + '&solo')
    await p.waitForFunction(() => window.labReady)
    // Look down from eye height so the light falling on the carpet is in frame.
    await p.evaluate(() => view('threshold', -3.15, -1.43, 0.16, -0.57, 1.532))
    assert.deepEqual(loads, [])
    await p.evaluate(() => g.active.deck.play(1))
    await p.waitForFunction(() => g.active.deck.texture)
    const result = await p.evaluate(() => {
      const { g, fx, decor } = window,
        p = g.active,
        d = p.deck
      const gl = g.gl.getContext(),
        shots = []
      fx.film = 0
      fx.exposureLock = true
      fx.time = 4.4
      const frame = (save = false) => {
        g.render(fx)
        const rgb = new Uint8Array(g.width * g.height * 4)
        gl.readPixels(0, 0, g.width, g.height, gl.RGBA, gl.UNSIGNED_BYTE, rgb)
        if (save) shots.push(g.canvas.toDataURL('image/jpeg', 0.94).split(',')[1])
        return rgb
      }
      const delta = (a, b) => {
        let n = 0,
          large = 0,
          sum = 0,
          peak = 0
        for (let i = 0; i < a.length; i += 4) {
          const value = Math.max(
            Math.abs(a[i] - b[i]),
            Math.abs(a[i + 1] - b[i + 1]),
            Math.abs(a[i + 2] - b[i + 2]),
          )
          if (value) n++
          if (value > 3) large++
          sum += value
          peak = Math.max(peak, value)
        }
        return { n, large, peak, avg: (sum * 4) / a.length }
      }
      const at = (s) => {
        for (const q of decor) q.update(s, true, false)
      }
      at(2)
      frame()
      const begin = frame(true)
      const emission = d.delta.clone()
      d.delta.set(0, 0, 0)
      const comparison = frame()
      d.delta.copy(emission)
      const back = frame()
      at(8)
      const end = frame(true)
      at(10.91)
      frame(true)
      at(11.72)
      const off = frame(true)
      const released = !d.texture && p.shader.uniforms.uPlayback.value === null && d.frame.x === -2
      at(12.11)
      return {
        light: delta(begin, comparison),
        repeat: delta(begin, back),
        motion: delta(begin, end),
        ended: delta(off, frame()),
        released,
        shots,
      }
    })
    const { shots, ...stats } = result
    console.log(level, stats)
    for (const [i, shot] of shots.entries())
      fs.writeFileSync('.work/shots/transport-' + level + '-tv-' + i + '.jpg', Buffer.from(shot, 'base64'))
    assert.equal(loads.length, 1)
    assert.ok(stats.light.large > 2000 && stats.light.peak > 5)
    assert.ok(stats.repeat.avg < 0.05)
    assert.ok(stats.motion.large > 1200)
    assert.equal(stats.released, true)
    assert.ok(stats.ended.avg < 0.05)
    assert.deepEqual(errors, [])
    await p.close()
  }
} finally {
  await b.close()
}
