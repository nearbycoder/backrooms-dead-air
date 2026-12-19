// A continuously playable world also needs continuous subpixel movement.
// Compare a known view with an identical one 30.72 km from the first hall.
// Then move ten micrometres across the renderer's own coordinate boundary.
import { browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'

const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = monitor(p)
  for (const level of [3, 0]) {
    await p.goto(local + 'tests/lab.html?solo&level=' + level)
    await p.waitForFunction(() => window.labReady)
    const rows = await p.evaluate(async () => {
      const { g, fx } = window
      const { generate } = await import('/src/world/catalog.ts')
      const { SIZE } = await import('/src/world/room.ts')
      const { originStride } = await import('/src/engine/origin.ts')
      const { Creature, idle } = await import('/src/engine/creature.ts')
      const { Decorations } = await import('/src/engine/objects.ts')
      const gl = g.gl.getContext()
      const result = []
      function draw() {
        g.render(fx)
        const pixels = new Uint8Array(g.width * g.height * 4)
        gl.readPixels(0, 0, g.width, g.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        return pixels
      }
      function compare(a, b) {
        let total = 0,
          edges = 0
        for (let i = 0; i < a.length; i += 4) {
          const diff = Math.max(
            Math.abs(a[i] - b[i]),
            Math.abs(a[i + 1] - b[i + 1]),
            Math.abs(a[i + 2] - b[i + 2]),
          )
          total += diff
          if (diff > 17) edges++
        }
        return { mean: +((total * 4) / a.length).toFixed(5), edges }
      }
      for (const [name, ex, ez, yaw, pitch, turn] of [
        ['threshold', -0.67, 7.45, 0.152, -0.052, 0],
        ['deep-end', 2.2, 9.23, 0.34, -0.19, 1],
        ['dry-hall', 2.122, 7.63, 0.923, -0.167, 0],
        ['wing-0678', -0.48, -10.99, Math.PI + 0.038, -0.014, 0],
      ]) {
        let ref, ref2
        for (const [x, z, seam] of [
          [0, 0, false],
          [1024, -768, false],
          [1024 + originStride / (2 * SIZE), -768, true],
        ]) {
          g.clear()
          const key = x + ',' + z
          const a = await g.insert({ key, x, z, turn, seed: 713, room: generate(name) })
          await a.waterReady
          const d = new Decorations(a, new Set())
          g.use(key)
          Object.assign(fx, {
            film: 0,
            dt: 0,
            time: 14,
            torch: true,
            bounce: true,
            glitch: 0,
            pressure: 0,
            exposureLock: true,
          })
          d.update(fx.time, false, g.level === 0)
          const base = a.scene.position.clone()
          const at = (u, v) => base.clone().set(u, 1.61, v).applyQuaternion(a.scene.quaternion).add(base)
          const eye = at(ex, ez)
          if (seam) eye.x = base.x - 0.000005
          const cam = g.camera
          cam.position.copy(eye)
          cam.rotation.set(pitch, yaw + turn * Math.PI * 0.5, 0, 'YXZ')
          const inverse = a.inv.clone()
          let hunter, actor
          if (name === 'threshold') {
            hunter = new Creature('listener', d.mobile)
            actor = at(0.47, 3.74)
            hunter.place(actor.x, 0, actor.z, 0.21, 0)
            hunter.attach(g.scene)
            await hunter.ready
            hunter.pose({ ...idle, alert: 0.9, time: 14, phase: 0.13, speed: 1.53 })
            g.breaker.set(base.x + 1.45, base.z + 5.91, 3.56, 0.475)
          }
          if (name === 'deep-end') g.traces.wake(base.x + 3, base.z - 1.75, 13.5, 0.89)
          for (let i = 0; i < 8; i++) g.render(fx)
          const first = draw()
          if (seam) cam.position.x += 0.00001
          else cam.rotation.y += 0.00001
          const second = draw()
          cam.position.copy(eye)
          cam.rotation.y = yaw + turn * Math.PI * 0.5
          const back = draw()
          // Restore every CPU transform used by collision, picking and marks.
          if (
            cam.position.distanceTo(eye) > 1e-8 ||
            a.scene.position.distanceTo(base) > 1e-8 ||
            base.clone().setFromMatrixPosition(a.base.matrixWorld).distanceTo(base) > 1e-8 ||
            a.inv.elements.some((v, i) => Math.abs(v - inverse.elements[i]) > 1e-7) ||
            (hunter && Math.abs(hunter.body.position.x - actor.x) > 1e-8) ||
            g.origin.offset.lengthSq() !== 0
          )
            throw Error('Displaced world after drawing ' + name)
          if (!x) {
            ref = first
            ref2 = second
          } else {
            const match = seam ? compare(first, second) : compare(ref, first)
            const motion = seam ? compare(first, back) : compare(ref2, second)
            result.push({
              name,
              seam,
              mean: match.mean,
              edges: match.edges,
              motion: motion.mean,
              drift: compare(first, back).edges,
            })
          }
          hunter?.dispose()
          d.dispose()
        }
      }
      return result
    })
    console.log('level', level)
    console.table(rows)
    assert.deepEqual(errors, [])
    for (const row of rows) {
      assert.ok(
        row.mean < 0.25 && row.edges < 1500 && row.motion < 0.16 && row.drift < 12,
        JSON.stringify(row),
      )
    }
  }
} finally {
  await b.close()
}
