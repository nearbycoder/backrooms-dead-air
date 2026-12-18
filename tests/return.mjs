// Resume on both sides of the original door. Exercise a real reload so a
// stale copy of the shop, a hunter or an open hinge cannot mask a bad save.
import { browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 1152, height: 648 } })
  const errors = monitor(p)
  const hud = () => p.waitForSelector('#hud:not([hidden])')
  const reload = async () => {
    await p.evaluate(() => game.pause())
    await p.click('[data-to=quit]')
    await p.reload()
    await p.click('#play')
    await p.click('[data-to=continue]')
    await hud()
    await p.evaluate(() => cancelAnimationFrame(game.frameId))
  }
  await p.goto(local)
  await p.click('#play')
  await hud()
  const locked = await p.evaluate(async () => {
    const g = game,
      p = g.player
    cancelAnimationFrame(g.frameId)
    Object.assign(p, { x: -6.25, z: 29.34, yaw: Math.PI / 2 })
    g.action('use')
    g.controls.keys.add('KeyW')
    for (let i = 0; i < 48; i++) g.tick(1 / 30)
    g.controls.keys.clear()
    const stopped = p.x
    const { zones } = await import('/src/world/atlas.ts')
    p.reset(false)
    await g.stream.enter()
    Object.assign(p, { x: 0, z: 10.47, yaw: Math.PI, vx: 0, vz: 0 })
    g.stockroom.state = 'latched'
    g.fallen = g.exploration.called = true
    g.tapes = new Set(zones)
    g.reels = new Set(zones)
    g.exploration.tune(false)
    g.tick(0.03)
    return stopped
  })
  assert.ok(locked > -7.79 && locked < -7.61)
  await reload()
  const hall = await p.evaluate(() => {
    game.tick(0.03)
    const before = [game.exploration.active?.kind, game.current.key, game.stockroom.state]
    game.action('use')
    return before
  })
  assert.deepEqual(hall, ['return', '0,0', 'latched'])
  await p.waitForFunction(() => game.world.inStore)
  await p.evaluate(() => {
    const g = game
    for (let i = 0; i < 36; i++) g.tick(1 / 30)
    g.controls.keys.add('KeyW')
    for (let i = 0; i < 104; i++) g.tick(1 / 30)
    g.controls.keys.clear()
    if (!g.exploration.ending) throw Error('No return to shop')
  })
  await reload()
  const store = await p.evaluate(() => {
    const g = game
    const sample = [g.current.key, g.world.inStore, g.exploration.ending?.goal.kind, g.engine.plates.size]
    Object.assign(g.player, { x: 3.37, z: 27.646, yaw: 0, pitch: -0.31 })
    g.tick(0.02)
    g.action('use')
    return sample
  })
  assert.deepEqual(store, ['store', true, 'counter', 1])
  await reload()
  assert.deepEqual(
    await p.evaluate(() => [
      game.exploration.ending?.goal.kind,
      game.exploration.ending?.returned,
      game.stockroom.state,
    ]),
    ['street', true, 'latched'],
  )
  assert.deepEqual(errors, [])
  console.log(
    'Front door held, return trip resumed at the first hall, the counter and after delivering all reels',
  )
} finally {
  await b.close()
}
