import { browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await browser()
try {
  const p = await b.newPage({
    viewport: { width: Number(process.env.W || 800), height: Number(process.env.H || 450) },
  })
  const errors = monitor(p)
  await p.goto(local + 'tests/lab.html?level=' + (process.env.LEVEL ?? 3) + '&solo')
  await p.waitForFunction(() => window.labReady)
  let fail = 0
  for (const [a, b] of [
    ['threshold', 'warren'],
    ['rose', 'switchback'],
    ['bays', 'tide'],
    ['rose', 'tide'],
    ['basin', 'wash'],
    ['concourse', 'guest'],
  ]) {
    const samples = await p.evaluate(
      async ([left, right]) => {
        const { generate } = await import('/src/world/catalog.ts')
        const { g, fx } = window
        g.clear()
        for (const [idx, id] of [left, right].entries()) {
          await g.insert({ key: id, x: 0, z: idx, turn: 0, seed: idx + 11, room: generate(id) })
        }
        const gl = g.gl.getContext()
        Object.assign(fx, {
          time: 14,
          dt: 0,
          film: 0,
          glitch: 0,
          pressure: 0,
          torch: false,
          exposureLock: true,
        })
        const frame = (side) => {
          g.use(side < 0 ? left : right)
          g.camera.position.set(0.091, 1.61, 12 + side * 0.000005)
          g.render(fx)
          const data = new Uint8Array(g.width * g.height * 4)
          gl.readPixels(0, 0, g.width, g.height, gl.RGBA, gl.UNSIGNED_BYTE, data)
          return data
        }
        const result = []
        for (const yaw of [0, Math.PI]) {
          g.camera.rotation.set(-0.087, yaw, 0, 'YXZ')
          for (const light of [false, true]) {
            fx.torch = light
            for (const s of [-1, 1, -1, 1, -1, 1]) frame(s)
            const a = frame(-1),
              b = frame(1)
            let sum = 0,
              pixels = 0
            for (let i = 0; i < a.length; i += 4) {
              const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])
              if (d > 36) pixels++
              sum += d
            }
            result.push({
              mean: Math.round((sum * 1e4) / (a.length * 0.75)) / 1e4,
              outliers: Math.round((pixels / (a.length * 0.25)) * 1e6) / 1e4,
            })
          }
        }
        return result
      },
      [a, b],
    )
    console.log(a, b, samples.map((v) => v.mean + '/' + v.outliers + '%').join(' '))
    fail += samples.filter((v) => v.mean > 0.12 || v.outliers > 0.16).length
  }
  assert.equal(errors.length, 0)
  assert.equal(fail, 0, 'visible lighting change across a 10 micrometre step')
} finally {
  await b.close()
}
