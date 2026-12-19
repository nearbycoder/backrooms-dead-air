// Use the live shop and both installed halves of the stockroom. Only the
// camera's view of the door should change when the panel is moved.
import { browser, monitor, local } from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 1152, height: 648 } })
  const errors = monitor(p)
  await p.goto(local)
  await p.click('#play')
  await p.waitForSelector('#hud:not([hidden])')
  await p.evaluate(() => cancelAnimationFrame(game.frameId))
  await p.waitForFunction(
    () => game.stream.stagedHall?.data.swing.texture && game.engine.active?.data.swing.texture,
  )
  const data = await p.evaluate(() => {
    const g = window.game,
      e = g.engine,
      src = e.active
    g.stream.openDoor()
    const hall = e.plates.get('0,0')
    e.skipAdaptive = true
    g.fx.film = 0
    g.fx.dt = 0.29
    g.fx.torch = false
    e.camera.position.set(5.593, 1.421, 26.77)
    e.camera.rotation.set(-0.141, -0.376, 0, 'YXZ')
    const images = [],
      runs = []
    for (const level of [3, 0]) {
      e.quality(level)
      const snap = (angle, advance = true) => {
        src.hinge(angle)
        hall.hinge(angle)
        // An update alternates cameras. Two field periods cover both.
        for (let i = 0; i < 2; i++) {
          if (advance) g.time += 0.27
          g.draw()
        }
        const t = e.monitors.map
        const result = []
        for (let i = 0; i < 2; ++i) {
          const rgb = new Uint8Array(t.width * t.height * 2)
          e.gl.readRenderTargetPixels(t, (t.width * i) / 2, 0, t.width / 2, t.height, rgb)
          result.push(rgb)
        }
        return result
      }
      const diff = (a, b) =>
        a.map((view, i) => {
          let count = 0
          for (let j = 0; j < view.length; j += 4) {
            if (Math.abs(view[j] - b[i][j]) > 4) count++
          }
          return +((count * 4) / view.length).toFixed(5)
        })
      snap(0)
      const closed = snap(0),
        hold = snap(1.69, false)
      const moving = snap(0.81),
        open = snap(1.69)
      images.push(e.canvas.toDataURL('image/jpeg', 0.944).split(',')[1])
      const again = snap(0)
      runs.push({
        level,
        w: e.monitors.map.width,
        hold: diff(closed, hold),
        moving: diff(closed, moving),
        change: diff(closed, open),
        step: diff(moving, open),
        restored: diff(closed, again),
      })
    }
    e.use('0,0')
    g.draw()
    if (e.monitors.map) throw Error('Store camera retained outside the store')
    if (e.gl.getContext().getError()) throw Error('Monitor readback error')
    return { runs, images }
  })
  console.log(data.runs)
  fs.mkdirSync('.work/shots', { recursive: true })
  for (const [i, run] of data.runs.entries()) {
    fs.writeFileSync('.work/shots/monitor-open-' + run.level + '.jpg', Buffer.from(data.images[i], 'base64'))
    assert.equal(run.w, run.level === 3 ? 512 : 320)
    assert.deepEqual(run.hold, [0, 0])
    assert.ok(run.change[0] > 0.042 && run.change[1] < 0.032)
    assert.ok(
      Math.min(run.moving[0], run.step[0]) > run.change[0] * 0.32 && run.moving[0] < run.change[0] * 0.77,
    )
    assert.ok(Math.max(...run.restored) < 0.034)
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
