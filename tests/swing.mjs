// Hold the actual panel geometry, exposure and camera still. Read pixels
// with and without the moving slab's transport on both sides of the hinge.
import { browser, monitor, local } from './browser.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const b = await browser()
fs.mkdirSync('.work/shots', { recursive: true })
try {
  const p = await b.newPage({ viewport: { width: 1100, height: 658 } })
  const errors = monitor(p)
  await p.goto(local)
  await p.click('#play')
  await p.waitForSelector('#hud:not([hidden])')
  await p.evaluate(() => cancelAnimationFrame(game.frameId))
  await p.waitForFunction(
    () => game.engine.active?.data.swing.texture && game.stream.stagedHall?.data.swing.texture,
  )
  await p.evaluate(() => {
    const g = game
    g.stream.openDoor()
    g.fx.film = 0
    g.fx.torch = false
    g.fx.time = g.time = 1.5
    g.fx.dt = 0.1
    g.engine.quality(3)
    g.engine.skipAdaptive = true
  })
  for (const [name, x, z, angle, turn] of [
    ['shop', 0.038, 13.94, 1.69, 0],
    ['hall', -0.043, 9.86, -1.69, Math.PI],
  ]) {
    const result = await p.evaluate(
      ([x, z, angle, turn]) => {
        const g = game,
          e = g.engine
        const floor = e.plates.get('store'),
          hall = e.plates.get('0,0')
        const key = z > 12 ? 'store' : '0,0'
        e.use(key)
        e.camera.position.set(x, 1.32, z)
        e.camera.rotation.set(-0.477, turn, 0, 'YXZ')
        floor.hinge(angle)
        hall.hinge(angle)
        for (let i = 0; i < 9; i++) g.draw()
        const w = e.canvas.width,
          h = e.canvas.height,
          gl = e.gl.getContext()
        window.picture = () => e.canvas.toDataURL('image/jpeg', 0.964).split(',')[1]
        function pixels(k) {
          g.fx.exposureLock = true
          for (const plate of [floor, hall]) plate.set({ uDoorFrame: k })
          g.draw()
          const a = new Uint8Array(w * h * 4)
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a)
          return a
        }
        const staticReference = pixels(-1)
        const at = angle > 0 ? 12 : 0
        const half = pixels((6 + at) * 0.5)
        const full = pixels(at)
        let energy = 0,
          count = 0,
          max = 0,
          cross = 0
        const diff = new ImageData(w, h)
        for (let i = 0; i < full.length; i += 4) {
          const y = Math.floor(i / (w * 4)),
            j = (h - 1 - y) * w * 4 + (i % (w * 4))
          let peak = 0
          for (let k = 0; k < 3; k++) {
            const delta = full[i + k] - staticReference[i + k]
            energy += Math.abs(delta)
            if (Math.abs(half[i + k] - full[i + k]) > 3) cross++
            peak = Math.max(peak, Math.abs(delta))
            diff.data[j + k] = Math.abs(delta) * 7
          }
          if (peak > 3) count++
          max = Math.max(peak, max)
          diff.data[j + 3] = 255
        }
        const out = document.createElement('canvas')
        out.width = w
        out.height = h
        out.getContext('2d').putImageData(diff, 0, 0)
        return {
          metrics: { energy, count, max, cross },
          change: out.toDataURL('image/jpeg', 0.95).split(',')[1],
          picture: picture(),
        }
      },
      [x, z, angle, turn],
    )
    const m = result.metrics
    console.log(name, m)
    for (const key of ['picture', 'change'])
      fs.writeFileSync('.work/shots/spill-' + name + '-' + key + '.jpg', Buffer.from(result[key], 'base64'))
    assert.ok(m.count > 500 && m.max > 9 && m.cross > 500)
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
