// Compare the real flashlight's first-hit colors to the entire opaque mesh.
// This catches missing parts when new material IDs meet a foliage cutout.
// Also isolate the ambient contact term with a fixed camera and exposure.
import assert from 'node:assert/strict'
import { browser, local, monitor } from './browser.mjs'
import fs from 'node:fs'

fs.mkdirSync('.work/shots', { recursive: true })
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 1152, height: 704 } })
  const errors = monitor(p)
  let requests = 0
  p.on('request', (r) => {
    if (r.resourceType() === 'fetch' && r.url().includes('hunters.bin')) requests++
  })
  await p.goto(local + 'tests/lab.html?level=3')
  await p.waitForFunction(() => window.labReady)
  const cases = await p.evaluate(async () => {
    const { g, fx, decor, view } = window
    const { Creature, idle } = await import('/src/engine/creature.ts')
    await view('threshold', -0.65, 8.25, 0, 0, 1.596, true)
    const gl = g.gl.getContext()
    function draw() {
      g.render(fx)
      const frame = new Uint8Array(4 * g.width * g.height)
      gl.readPixels(0, 0, g.width, g.height, gl.RGBA, gl.UNSIGNED_BYTE, frame)
      return frame
    }
    function torch() {
      g.torch(false)
      const { width, height } = g.torchRT
      const frame = new Uint8Array(width * height * 4)
      g.gl.readRenderTargetPixels(g.torchRT, 0, 0, width, height, frame)
      return frame
    }
    function diff(a, b, tolerance = 1) {
      let count = 0
      for (let i = 0; i < a.length; i += 4)
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > tolerance)
          count++
      return count
    }
    const report = []
    for (const level of [3, 0]) {
      g.quality(level)
      for (const id of ['attendant', 'listener', 'spool']) {
        const spider = id === 'spool'
        const model = new Creature(id, decor[0].mobile)
        const pose = { ...idle, time: 2.581, alert: 0.89, phase: 1.37, speed: 0.52 }
        const eye = g.camera
        eye.rotation.set(spider ? -0.493 : 0.26, 0, 0, 'YXZ')
        model.place(-0.65, 0, 8.25 - (spider ? 2.46 : 1.975), 0.14, 0)
        await model.ready
        model.pose(pose)
        const blank = torch()
        model.attach(g.scene)
        const normal = torch()
        const mesh = model.body.geometry
        const response = mesh.getAttribute('response')
        const saved = Array.from({ length: response.count }, (_, i) => response.getX(i))
        saved.forEach((_, i) => response.setX(i, 0))
        response.needsUpdate = true
        const opaque = torch()
        saved.forEach((s, i) => response.setX(i, s))
        response.needsUpdate = true
        fx.dt = 0.45
        fx.time = 0.25
        fx.exposureLock = false
        fx.film = 0
        for (let i = 0; i < 5; i++) g.render(fx)
        fx.dt = 0
        fx.exposureLock = true
        const withContact = draw()
        const jpeg = g.gl.domElement.toDataURL('image/jpeg', 0.96).split(',')[1]
        const lux = mesh.getAttribute('lux')
        for (let i = 0; i < lux.count; i++) lux.setY(i, 1)
        lux.needsUpdate = true
        const without = draw()
        model.pose(pose)
        const restored = draw()
        report.push({
          level,
          id,
          jpeg,
          coverage: diff(blank, normal),
          holes: diff(normal, opaque),
          contact: diff(withContact, without, 5),
          drift: diff(withContact, restored, 4),
        })
        model.dispose()
      }
    }
    return report
  })
  for (const { jpeg, ...row } of cases) {
    fs.writeFileSync('.work/shots/posed-' + row.id + row.level + '.jpg', Buffer.from(jpeg, 'base64'))
    console.log(row)
    assert.ok(row.coverage > 1000 && row.holes === 0)
    assert.ok(row.contact > 600 && row.drift < 25)
  }
  assert.equal(requests, 1)
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
