// Read the actual GPU light volume. Shift its origin by one placement and
// rotate a copy of the same hall. Every overlapping probe should agree.
import assert from 'node:assert/strict'
import { browser, local, monitor } from './browser.mjs'
const b = await browser()
try {
  const page = await b.newPage({ viewport: { width: 1152, height: 648 } })
  const errors = monitor(page)
  await page.goto(local + 'tests/lab.html?level=4&solo')
  await page.waitForFunction(() => window.labReady)
  const report = await page.evaluate(async () => {
    const { g, view, fx } = window
    const air = g.atmosphere
    fx.film = 0
    await view('threshold')
    const a = g.active
    const b = await g.prepare({ ...a.place, key: 'neighbor', x: 1, turn: 1 })
    const read = (origin, bounce) => {
      if (!air.update(g.gl, origin, [a, b], bounce)) throw Error('Missing atlas')
      const bytes = new Uint8Array(48 * 480 * 4)
      g.gl.readRenderTargetPixels(air.atlas, 0, 0, 48, 480, bytes)
      return bytes
    }
    const start = air.draws
    const left = read(a, true)
    read(a, true)
    const reused = air.draws - start
    const right = read(b, true)
    const direct = read(b, false)
    let rotated = 0,
      travel = 0,
      bounced = 0,
      illumination = 0
    for (let h = 0; h < 10; h++)
      for (let z = 0; z < 16; z++)
        for (let x = 0; x < 16; x++)
          for (let c = 0; c < 4; c++) {
            const address = (x, z) => ((48 * h + 16 + z) * 48 + x) * 4 + c
            const source = left[address(16 + x, z)]
            const turned = left[address(32 + z, 15 - x)]
            const other = right[address(x, z)]
            rotated = Math.max(rotated, Math.abs(source - turned))
            travel = Math.max(travel, Math.abs(source - other))
            if (c !== 3) {
              illumination += source
              bounced += other - direct[address(x, z)]
            }
          }
    g.release(b)
    const gl = g.gl.getContext()
    const frame = () => {
      g.render(fx)
      const data = new Uint8Array(g.width * g.height * 4)
      gl.readPixels(0, 0, g.width, g.height, gl.RGBA, gl.UNSIGNED_BYTE, data)
      return data
    }
    const compare = (x, y) => {
      let n = 0,
        max = 0,
        chroma = 0
      for (let k = 0; k < x.length; k += 4) {
        const r = x[k] - y[k],
          g = x[k + 1] - y[k + 1],
          b = x[k + 2] - y[k + 2]
        const d = Math.max(Math.abs(r), Math.abs(g), Math.abs(b))
        max = Math.max(max, d)
        n += Number(d > 2)
        chroma += Number(Math.max(r, g, b) - Math.min(r, g, b) > 5)
      }
      return { n, max, chroma }
    }
    const frames = {}
    for (const room of ['threshold', 'lantern-bath', 'store']) {
      fx.exposureLock = false
      await view(room)
      fx.dt = 0
      fx.exposureLock = true
      const p = g.active
      for (let i = 0; i < 4; i++) g.render(fx)
      const baseline = frame()
      air.enabled = false
      const absent = frame()
      air.enabled = true
      const matrix = p.sunPane.clone()
      p.sunPane.multiplyScalar(0)
      const white = frame()
      p.sunPane.copy(matrix)
      const restored = frame()
      frames[room] = {
        scattering: compare(baseline, absent),
        filter: compare(baseline, white),
        stable: compare(baseline, restored),
      }
    }
    return { reused, rotated, travel, bounced, illumination, frames }
  })
  console.log(JSON.stringify(report))
  assert.deepEqual(errors, [])
  assert.equal(report.reused, 2)
  assert.ok(report.rotated <= 1 && report.travel <= 1)
  assert.ok(report.bounced > 5000 && report.illumination > report.bounced)
  for (const [room, v] of Object.entries(report.frames)) {
    assert.equal(v.stable.n, 0)
    assert.ok(v.scattering.n > 500, room)
    if (room === 'lantern-bath') assert.ok(v.filter.chroma > 300)
    else assert.equal(v.filter.n, 0)
  }
} finally {
  await b.close()
}
