// Isolate moving shadows by hiding the moving geometry in the main camera.
// Lighting, stationary furniture, view, exposure and film noise stay fixed.
import { byteColorBuffers, browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 1152, height: 648 } })
  const errors = monitor(p)
  if (process.env.BYTE) await p.addInitScript(byteColorBuffers)
  await p.goto(local + 'tests/lab.html?level=4&solo')
  await p.waitForFunction(() => window.labReady)
  const report = await p.evaluate(async () => {
    const { Creature, idle } = await import('/src/engine/creature.ts')
    const { g, fx, decor, view } = window
    const shadow = g.fixtureShadows,
      webgl = g.gl.getContext()
    async function load(...args) {
      fx.film = 0
      fx.exposureLock = false
      await view(...args)
      fx.exposureLock = true
      fx.dt = 0
    }
    function draw(enabled = true) {
      shadow.enabled = enabled
      g.render(fx)
      const pixels = new Uint8Array(g.width * g.height * 4)
      webgl.readPixels(0, 0, g.width, g.height, webgl.RGBA, webgl.UNSIGNED_BYTE, pixels)
      return pixels
    }
    function compare(a, b) {
      let dark = 0,
        bright = 0
      for (let i = 0; i < a.length; i += 4) {
        const d = a[i] - b[i]
        if (d > 2) dark++
        if (d < -2) bright++
      }
      return { dark, bright }
    }
    const rooms = {}
    for (const shot of [
      ['threshold', 0.15, 5.249, -0.503, -0.324],
      ['store'],
      ['wing-0245', 0, 2.485, 0, -0.0873],
      ['wing-1811', -5, -9.9675, Math.PI, 0.16235],
      ['deep-end'],
    ]) {
      await load(...shot)
      const unlit = draw(false),
        lit = draw()
      rooms[shot[0]] = {
        count: g.active.area.uAreaCount.value,
        difference: compare(unlit, lit),
        stable: compare(lit, draw()),
        redraws: shadow.draws,
        restored: compare(unlit, draw(false)),
      }
      shadow.enabled = true
    }
    await load('wing-0245', 0, 2.485, 0, -0.0873)
    g.camera.layers.disable(2)
    const before = draw(false),
      staticLit = draw()
    decor[0].update(3.811, false, false)
    const rotated = compare(staticLit, draw()),
      hidden = compare(before, draw(false))
    shadow.enabled = true
    await load('threshold', 0.01, 6.63, 0, -0.398)
    const blank = draw()
    const actor = new Creature('attendant', decor[0].mobile)
    actor.attach(g.scene)
    actor.shade.visible = false
    actor.place(-0.7, 0, 2.87, 0, 0)
    actor.pose({ ...idle, phase: 0.5, speed: 1 })
    const left = draw()
    actor.place(0.76, 0, 2.87, 0, 0)
    const right = draw()
    actor.dispose()
    const hunter = { left: compare(blank, left), move: compare(left, right), gone: compare(blank, draw()) }
    g.camera.layers.enable(2)
    const levels = []
    for (const level of [5, 4, 3, 2, 1, 0]) {
      g.quality(level)
      draw()
      const first = shadow.draws
      draw()
      levels.push([level, shadow.map?.width ?? 0, first, shadow.draws, g.active.area.uAreaCount.value])
    }
    if (webgl.getError()) throw Error('Invalid state after shadow pass')
    return { float: g.hdr, rooms, rotated, hidden, hunter, levels }
  })
  console.log(JSON.stringify(report))
  if (process.env.BYTE) assert.equal(report.float, false)
  assert.deepEqual(errors, [])
  const steady = ({ dark, bright }) => assert.ok(dark + bright < 48)
  for (const [room, values] of Object.entries(report.rooms)) {
    steady(values.stable)
    steady(values.restored)
    if (room === 'deep-end') {
      assert.equal(values.count, 0)
      steady(values.difference)
    } else {
      assert.ok(values.difference.dark > 1000)
      assert.ok(values.difference.dark > 10 * values.difference.bright)
      if (room.startsWith('wing-')) assert.ok(values.redraws > 0)
      else assert.equal(values.redraws, 0)
    }
  }
  steady(report.hidden)
  assert.ok(report.rotated.bright > 100 && report.rotated.dark > 100)
  assert.ok(report.hunter.left.dark > 200)
  assert.ok(report.hunter.move.bright > 200 && report.hunter.move.dark > 200)
  steady(report.hunter.gone)
  const count = [0, 0, 1, 2, 4, 4]
  for (const [level, width, first, cached, active] of report.levels) {
    assert.equal(width, [0, 0, 512, 768, 1024, 1536][level])
    assert.equal(first, count[level])
    assert.equal(active, count[level])
    assert.equal(cached, 0)
  }
} finally {
  await b.close()
}
