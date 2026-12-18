import { browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
fs.mkdirSync('.work/shots', { recursive: true })
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = monitor(p)
  const photo = (name) => p.screenshot({ path: '.work/shots/run-' + name + '.jpg', quality: 92 })
  await p.goto(local)
  await p.click('#play')
  await p.waitForSelector('#hud:not([hidden])')
  await p.evaluate(() => {
    const g = window.game
    cancelAnimationFrame(g.frameId)
    g.engine.quality(2)
    Object.assign(window, {
      step: (count, keys = []) => {
        g.controls.keys = new Set(keys)
        for (let i = 0; i < count; i++) {
          g.tick(1 / 60)
        }
        g.controls.keys.clear()
        g.draw()
      },
    })
    step(440, ['KeyW'])
  })
  await p.waitForFunction(() => !!game.stream.stagedHall)
  await p.evaluate(() => {
    game.action('use')
    step(67)
    step(92, ['KeyW'])
    step(92)
    if (!game.fallen) throw Error('Door should have latched')
    game.action('signal')
    step(3)
  })
  await photo('signal')
  await p.evaluate(() => {
    step(248, ['KeyW'])
    step(43, ['KeyA'])
    step(9)
  })
  console.log(
    'walked to tape',
    await p.evaluate(() => [game.player.x, game.player.z, game.exploration.nearby()]),
  )
  await photo('take')
  await p.evaluate(() => {
    game.action('use')
    step(14)
    game.action('chalk')
    step(15)
  })
  await photo('tape')
  assert.equal(await p.evaluate(() => game.tapes.size), 1)
  const result = await p.evaluate(async () => {
    const g = game
    const { targetAt, beside } = await import('/src/game/records.ts')
    window.takeMe = async (t, dist = 1.13) => {
      const spot = beside(t.point, dist)
      await g.stream.enter(spot.x, spot.z)
      Object.assign(g.player, { ...spot, rise: spot.y, vx: 0, vz: 0, yaw: t.point.a, pitch: -0.24 })
      g.player.apply(g.engine.camera, g.time, g.prefs)
      step(4)
      return { spot, at: g.current.key, kind: g.exploration.nearby()?.kind }
    }
    let t
    for (let i = 0; i < 320; i++) {
      const point = targetAt(g.seed, i + 3, 3, 'lift')
      if (point && point.point.y < 1.9) {
        t = point
        break
      }
    }
    if (!t) throw Error('lift missing')
    return await takeMe(t)
  })
  console.log('elevator', result)
  await photo('lift')
  for (let j = 0; j < 2; j++) {
    const goal = await p.evaluate(() => {
      const g = game
      if (g.exploration.nearby()?.kind !== 'lift') throw Error('Missed elevator on ' + g.current.key)
      g.action('use')
      step(33)
      return g.lift.destination?.section
    })
    assert.ok(goal)
    await p.waitForFunction(() => !game.lift.loading)
    await p.evaluate(() => step(44))
    if (!j) await photo('lift-moving')
    await p.evaluate(() => step(48))
    if (!j) await photo('lift-open')
    const ride = await p.evaluate(() => {
      const g = game
      step(61, ['KeyW'])
      step(11)
      if (!g.world.car) throw Error('Still on landing ' + g.current.key + ' ' + g.lift.phase)
      g.player.yaw += Math.PI
      g.player.pitch = -0.12
      step(33)
      return [g.current.key, g.player.z, g.lift.phase, g.fx.fade]
    })
    console.log('elevator ride', ride, 'to', goal)
    if (!j) await photo('lift-inside')
    assert.equal(ride[3], 0)
    await p.evaluate(() => step(123))
    if (!j) await photo('lift-transit')
    await p.waitForFunction(() => !game.lift.loading)
    await p.evaluate(() => step(262))
    if (!j) await photo('lift-arrived')
    const at = await p.evaluate(() => {
      step(61, ['KeyW'])
      step(142)
      game.player.yaw += Math.PI
      step(2)
      return [game.current.key, game.lift.phase, game.fx.fade]
    })
    assert.deepEqual(at, [goal, 'idle', 0])
  }
  assert.equal(await p.evaluate(() => game.current.key), result.at)
  if (process.env.BONUS) {
    await p.evaluate(() => game.action('log'))
    await p.click('[data-to=tune]')
    await p.evaluate(() => {
      cancelAnimationFrame(game.frameId)
      step(3)
    })
    for (let i = 1; i <= 8; i++) {
      const reel = await p.evaluate(async () => {
        const g = game
        g.exploration.scan()
        const t = g.exploration.target
        if (!t) return ['no target']
        const spot = await takeMe(t, 1.12)
        if (spot.kind === 'reel') {
          g.action('use')
          step(2)
        }
        return [g.reels.size, t.kind, t.zone, g.current.room.id, spot.kind]
      })
      console.log('bonus', reel)
      assert.equal(reel[0], i)
      assert.equal(reel[1], 'reel')
    }
  }
  for (let i = 1; i <= 8; i++) {
    const next = await p.evaluate(async () => {
      const g = game
      g.exploration.scan()
      const goal = g.exploration.target
      if (!goal) return ['no target']
      const spot = await takeMe(goal, 0.98)
      if (spot.kind === goal.kind) {
        g.action('use')
        step(3)
      }
      return [
        g.tapes.size,
        goal.kind,
        goal.zone,
        g.current.room.id,
        spot.kind,
        g.player.x,
        g.player.z,
        performance.memory?.usedJSHeapSize,
      ]
    })
    console.log(next)
    assert.equal(next[0], Math.min(i + 1, 8))
    assert.equal(next[1], next[4])
    if (process.env.PHOTOS) await photo('tape-' + i)
  }
  await p.evaluate(() => step(49))
  await p.waitForFunction(() => game.exploration.ending)
  await p.evaluate(() => step(202))
  await photo(process.env.BONUS ? 'extra-return' : 'return')
  await p.evaluate(() => step(147))
  await photo(process.env.BONUS ? 'extra-final' : 'final')
  await p.evaluate(() => step(97))
  assert.equal(await p.evaluate(() => game.won), true)
  await photo(process.env.BONUS ? 'extra-win' : 'win')
  await p.click('[data-to=play]')
  await p.waitForSelector('#hud:not([hidden])')
  assert.equal(await p.evaluate(() => game.tapes.size), 0)
  assert.equal(await p.evaluate(() => game.current.key), 'store')
  assert.equal(errors.length, 0)
  console.log('success')
} finally {
  await b.close()
}
