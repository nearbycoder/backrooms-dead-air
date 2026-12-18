// In this part of the pool district the car opens directly opposite a
// winter station. Both apertures must remain live on the same landing.
import { browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const b = await browser()
try {
  const page = await b.newPage({ viewport: { width: 1132, height: 654 } })
  const errors = monitor(page)
  await page.goto(local)
  await page.click('#play')
  await page.waitForSelector('#hud:not([hidden])')
  await page.evaluate(
    async (level) => {
      const g = game
      const { snapshot } = await import('/src/game/save.ts')
      const { targetAt, beside } = await import('/src/game/records.ts')
      const s = snapshot(g)
      const seed = 22356,
        t = targetAt(seed, -71, -77, 'lift')
      Object.assign(s, { time: 12, elapsed: 6, seed, tracking: false })
      Object.assign(s.player, beside(t.point, 1.22), { yaw: t.point.a, pitch: -0.08, torch: false })
      await g.begin(() => {}, s)
      cancelAnimationFrame(g.frameId)
      g.engine.quality(level)
      g.fx.film = 0
      window.step = (n, keys = []) => {
        g.controls.keys = new Set(keys)
        for (let i = 0; i < n; i++) {
          g.tick(0.04)
          if (g.fx.fade) throw Error('Unwanted cut')
        }
        g.controls.keys.clear()
        for (let j = 0; j < 4; j++) g.draw()
        return [g.current.key, g.lift.phase, g.crossings.view?.door.id, g.player.x, g.player.z]
      }
      step(3)
      if (g.exploration.nearby()?.kind !== 'lift') throw Error('Wrong landing ' + JSON.stringify(step(0)))
    },
    Number(process.env.LEVEL ?? 3),
  )
  await page.waitForFunction(() => game.crossings.view?.dest)
  await page.evaluate(() => {
    window.station = game.crossings.view
    game.action('use')
    if (!game.lift.active || station !== game.crossings.view) throw Error('Calling a car hid the station')
  })
  await page.waitForFunction(() => game.lift.view?.dest)
  const car = await page.evaluate(() => {
    const g = game
    step(47)
    step(17, ['KeyW'])
    const frames = station.frames
    g.player.yaw += Math.PI
    const pose = step(2)
    return [
      pose,
      station.frames - frames,
      station === g.crossings.view,
      station.pane.parent === g.lift.view?.scene,
    ]
  })
  console.log('Through the car', car)
  assert.equal(car[0][0], 'service-car')
  assert.ok(car[1] > 0 && car[2] && car[3])
  fs.mkdirSync('.work/shots', { recursive: true })
  await page.screenshot({ path: '.work/shots/station-car.jpg', quality: 95 })
  const trip = await page.evaluate(() => {
    const g = game
    const states = []
    for (let j = 0; j < 34; j++) {
      const at = step(1, ['KeyW', 'ShiftLeft'])
      if (at[0] !== states.at(-1)?.[0]) states.push(at)
      if (at[0] === 'last-train') break
    }
    return [
      states,
      station.disposed,
      !g.lift.view,
      g.crossings.view?.dest?.place.key,
      g.crossings.view?.pane.parent === g.engine.scene,
    ]
  })
  console.log('Through the landing', trip)
  assert.deepEqual(
    trip[0].map((v) => v[0]),
    ['service-car', '-71,-77', 'last-train'],
  )
  assert.deepEqual(trip.slice(1), [true, true, '-71,-77', true])
  const exit = await page.evaluate(() => {
    const g = game
    step(9)
    g.player.yaw += Math.PI
    const states = []
    for (let j = 0; j < 24; j++) {
      const at = step(1, ['KeyW'])
      if (at[0] !== states.at(-1)?.[0]) states.push(at)
      if (at[0] === '-71,-77') break
    }
    return [
      states.at(-1).slice(0, 3),
      g.engine.active.doors.panel.visible,
      g.crossings.view?.pane.parent === g.engine.scene,
    ]
  })
  console.log('Return', exit)
  assert.deepEqual(exit, [['-71,-77', 'idle', 'last-train'], true, true])
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
