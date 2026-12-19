// Compare the carpet on the same side of the opening, with time and
// exposure locked. Separate the beam, sun, skylight and bounced radiance.
import assert from 'node:assert/strict'
import { browser, byteColorBuffers, monitor, local } from './browser.mjs'
import { atDoor } from './at-door.mjs'
const b = await browser()
try {
  const level = Number(process.env.LEVEL ?? 3)
  const p = await b.newPage({
    viewport: { width: Number(process.env.W || 1024), height: Number(process.env.H || 576) },
  })
  const errors = monitor(p)
  if (process.env.BYTE) await p.addInitScript(byteColorBuffers)
  await p.goto(local)
  await p.click('#play')
  await p.waitForSelector('#hud:not([hidden])')
  const rows = []
  const names = await p.evaluate(async () =>
    Object.keys((await import('/src/world/outside/catalog.ts')).builders),
  )
  for (const name of names) {
    await atDoor(p, name, level, 3.2)
    const totals = await p.evaluate(async () => {
      const g = game,
        e = g.engine,
        room = e.active,
        u = room.shader.uniforms
      const gl = e.gl.getContext()
      const { turn } = await import('/src/world/math.ts')
      const d = g.current.door
      const [x, z] = turn(-0.29, 2.7, d.a)
      Object.assign(g.player, { torch: false, x: d.x + x, z: d.z + z, yaw: d.a + 0.31, pitch: -0.57 })
      await g.crossings.view.dest.skyReady
      g.time += 1
      Object.assign(g.fx, { film: 0, dt: 0, exposureLock: true, torch: false, pressure: 0 })
      g.player.apply(e.camera, g.time, g.prefs)
      for (let i = 0; i < 5; i++) g.draw()
      function frame() {
        g.draw()
        const out = new Uint8Array(e.width * e.height * 4)
        gl.readPixels(0, 0, e.width, e.height, gl.RGBA, gl.UNSIGNED_BYTE, out)
        return out
      }
      function mean(a, b) {
        let energy = 0
        for (let i = 0; i < a.length; i += 4)
          for (let j = 0; j < 3; j++) energy += Math.abs(a[i + j] - b[i + j])
        return (4 * energy) / (3 * a.length)
      }
      const active = frame()
      const beam = room.exitBeam
      room.exitBeam = undefined
      const clear = frame(),
        wavelengths = u.uExitPower.value.clone()
      u.uExitPower.value.set(0, 0, 0, wavelengths.w)
      const soft = frame()
      const indirect = u.uExitBounce.value.clone()
      u.uExitBounce.value.set(0, 0, 0)
      const sky = frame()
      const reach = u.uExitRay.value.w
      u.uExitRay.value.w = 0
      const off = frame()
      room.exitBeam = beam
      u.uExitRay.value.w = reach
      u.uExitBounce.value.copy(indirect)
      u.uExitPower.value.copy(wavelengths)
      const again = frame()
      if (gl.getError()) throw Error('Invalid exit lighting draw')
      return {
        shaft: mean(active, clear),
        sun: mean(clear, soft),
        bounce: mean(soft, sky),
        sky: mean(sky, off),
        total: mean(active, off),
        drift: mean(again, active),
      }
    })
    rows.push({ name, ...totals })
  }
  console.table(rows)
  assert.deepEqual(errors, [])
  for (const r of rows) {
    assert.ok(r.drift < 0.004, JSON.stringify(r))
    assert.ok(r.total > 0.2 && r.sky > 0.05 && r.bounce > 0.004, JSON.stringify(r))
    if (r.name === 'farrow') assert.ok(!r.sun && !r.shaft && r.bounce > 0.45)
    else {
      assert.ok(r.sun > 0.15, JSON.stringify(r))
      if (level > 0) assert.ok(r.shaft > 0.001, JSON.stringify(r))
    }
  }
} finally {
  await b.close()
}
