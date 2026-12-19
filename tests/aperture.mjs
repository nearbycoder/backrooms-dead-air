// Render the unchanged view with and without the cropped lighting passes
// and early depth rejection. Include projected corners behind the camera.
import assert from 'node:assert/strict'
import { browser, monitor, byteColorBuffers, local } from './browser.mjs'
import { atDoor } from './at-door.mjs'
const b = await browser()
try {
  const p = await b.newPage({
    viewport: { width: Number(process.env.W || 1920), height: Number(process.env.H || 1080) },
  })
  const errors = monitor(p)
  if (process.env.BYTE) await p.addInitScript(byteColorBuffers)
  await p.goto(local)
  await p.click('#play')
  await p.waitForSelector('#hud:not([hidden])')
  const names = process.argv.slice(2)
  for (const name of names.length ? names : ['relay', 'farrow', 'innings']) {
    await atDoor(p, name, Number(process.env.LEVEL ?? 3), 3.2)
    const checks = await p.evaluate(async () => {
      const g = game,
        e = g.engine,
        view = g.crossings.view,
        door = g.current.door
      const { turn } = await import('/src/world/math.ts')
      await view.dest.skyReady
      const gl = e.gl.getContext(),
        raw = new Uint8Array(e.width * e.height * 4)
      const read = () => {
        g.draw()
        gl.readPixels(0, 0, e.width, e.height, gl.RGBA, gl.UNSIGNED_BYTE, raw)
        return raw
      }
      g.time += 1
      g.player.torch = true
      Object.assign(g.fx, { dt: 0, torch: true, film: 0, exposureLock: true, pressure: 0 })
      const crop = view.crop,
        mirror = view.cropMirror,
        order = view.pane.renderOrder,
        checks = []
      for (const [distance, side, angle, pitch] of [
        [3.035, 0, -0.21, -0.14],
        [2.335, -0.398, -0.55, -0.41],
        [2.721, 0.281, 0.51, 0.128],
        [1.751, 0, -0.07, -0.13],
        [1.67, 0.84, 0.83, -0.311],
        [1.318, -0.52, -0.44, 0.135],
        [0.723, 0.25, -0.754, 0.29],
        [0.216, 0.249, 0.213, -0.11],
      ]) {
        const [dx, dz] = turn(side, distance, door.a)
        Object.assign(g.player, { x: door.x + dx, z: door.z + dz, yaw: door.a + angle, pitch })
        g.player.apply(e.camera, g.time, g.prefs)
        for (let i = 0; i < 3; i++) g.draw()
        const base = read().slice()
        const rt = e.level === 0 ? view.target : view.light
        const ratio = rt.scissorTest ? (rt.scissor.z * rt.scissor.w) / (rt.width * rt.height) : 1
        view.crop = function () {
          crop.call(this)
          this.target.scissorTest = this.light.scissorTest = false
        }
        view.cropMirror = () => {}
        view.pane.renderOrder = 4
        const ref = read()
        view.cropMirror = mirror
        view.crop = crop
        view.pane.renderOrder = order
        if (e.mirror.scissorTest) throw Error('Primary reflection was cropped')
        let error = 0,
          large = 0
        for (let i = 0; i < raw.length; i++) {
          const d = Math.abs(base[i] - ref[i])
          error += d
          if (d > 5) large++
        }
        checks.push({
          distance,
          side,
          angle,
          pitch,
          ratio: +ratio.toFixed(3),
          error: error / raw.length,
          large,
        })
        for (const t of [e.optics.indirect, e.optics.scattered]) {
          if (t.scissorTest || t.viewport.z !== t.width || t.viewport.w !== t.height)
            throw Error('Main viewport changed')
        }
      }
      if (gl.getError()) throw Error('Invalid framebuffer')
      return checks
    })
    console.log(name)
    console.table(checks)
    assert.ok(checks.some((v) => v.ratio < 0.8))
    for (const row of checks) assert.ok(row.error < 0.01 && row.large < 180, JSON.stringify(row))
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
