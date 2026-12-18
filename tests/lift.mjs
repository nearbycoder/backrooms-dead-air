// Exercise the passenger sensor and a missing destination at 20 Hz. Tick the
// real input/physics loop, including the step through each open threshold.
import { browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await browser()
try {
  const page = await b.newPage({ viewport: { width: 1046, height: 588 } })
  const errors = monitor(page)
  await page.goto(local)
  await page.click('#play')
  await page.waitForSelector('#hud:not([hidden])')
  const initial = await page.evaluate(async () => {
    const g = game
    cancelAnimationFrame(g.frameId)
    const { targetAt, beside } = await import('/src/game/records.ts')
    const { readRun } = await import('/src/game/save.ts')
    const { relative } = await import('/src/world/outside/destinations.ts')
    const p = g.player
    let target
    for (let i = 2; i < 300 && !target; i++) target = targetAt(g.seed, i, 3, 'lift')
    const from = beside(target.point, 1.28)
    await g.stream.enter(from.x, from.z)
    Object.assign(p, from, { yaw: target.point.a, pitch: -0.1 })
    g.engine.quality(0)
    g.fallen = true
    window.walk = (count, keys = []) => {
      g.controls.keys = new Set(keys)
      for (let i = 0; i < count; i++) {
        const pitch = p.pitch,
          yaw = p.yaw,
          was = g.lift.view?.door,
          x = p.x,
          z = p.z
        g.tick(0.05)
        if (g.fx.fade || Math.abs(p.pitch - pitch) > 0.001) throw Error('Camera was taken away')
        if (g.lift.view && was && g.lift.view.door !== was) {
          const [u, v] = relative(was, x, z),
            [a, b] = relative(g.lift.view.door, p.x, p.z)
          if (
            Math.abs(u + a) > 0.01 ||
            Math.abs(v + b - 0.43) > 0.135 ||
            Math.cos(p.yaw - yaw - was.a * -1 - g.lift.view.door.a - Math.PI) < 0.9999
          )
            throw Error('Sill discontinuity')
        }
      }
      g.controls.keys.clear()
      g.draw()
      return { key: g.current.key, phase: g.lift.phase, gap: g.lift.gap, torch: p.torch }
    }
    walk(4)
    g.action('use')
    const dest = g.lift.destination.section
    const prep = g.engine.prepare.bind(g.engine)
    // Simulate a bad fetch for this exact section, not any adjacent view.
    g.engine.prepare = (s, valid) => (s.key === dest ? Promise.reject(Error('Offline')) : prep(s, valid))
    window.saved = () => readRun()?.player
    return [g.current.key, dest]
  })
  await page.waitForFunction(() => game.lift.view?.dest)
  const door = await page.evaluate(() => {
    const panels = game.engine.active.doors
    const x = panels.panel.geometry.getAttribute('position')
    const span = () => Array.from({ length: x.count }, (_, i) => x.getX(i))
    const old = span()
    walk(23)
    const f = game.lift.gap
    const displacement = Math.min(...span().map((v, i) => Math.abs(v) - Math.abs(old[i])))
    if (f < 0.25 || f > 0.85 || displacement < -0.0001 || Math.min(...span().map(Math.abs)) < 0.22)
      throw Error('Panel escaped its track')
    return walk(18)
  })
  assert.equal(door.phase, 'open')
  const aboard = await page.evaluate(() => walk(15, ['KeyW']))
  assert.equal(aboard.key, 'service-car')
  const back = await page.evaluate(() => walk(12, ['KeyS']))
  assert.equal(back.key, initial[0])
  const again = await page.evaluate(() => {
    walk(17, ['KeyW'])
    return walk(5)
  })
  assert.equal(again.phase, 'closing')
  const sensor = await page.evaluate(() => walk(12, ['KeyS']))
  assert.ok(['opening', 'open'].includes(sensor.phase), JSON.stringify(sensor))
  await page.evaluate(() => {
    walk(19)
    walk(29, ['KeyW'])
    walk(38)
  })
  await page.waitForFunction(() => !game.lift.loading)
  const safety = await page.evaluate(() => {
    const g = game
    const before = saved()
    g.pause()
    const valid = JSON.stringify(before) === JSON.stringify(saved())
    g.resume()
    cancelAnimationFrame(g.frameId)
    g.action('torch')
    const out = walk(109)
    return [valid, out, g.lift.view.dest.place.key, g.engine.active.doors.indicator.position.z]
  })
  assert.ok(safety[0])
  assert.equal(safety[1].phase, 'open')
  assert.equal(safety[1].key, 'service-car')
  assert.equal(safety[1].torch, true)
  assert.equal(safety[2], initial[0])
  assert.ok(safety[3] > 0.88)
  const exit = await page.evaluate(() => {
    game.player.yaw += Math.PI
    walk(30, ['KeyW'])
    return walk(61)
  })
  assert.equal(exit.key, initial[0])
  assert.equal(exit.phase, 'idle')
  assert.deepEqual(errors, [])
  console.log('Elevator sensor, canceled boarding, in-car save and offline fallback passed', initial)
} finally {
  await b.close()
}
