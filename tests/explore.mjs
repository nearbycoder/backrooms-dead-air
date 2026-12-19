import { browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
fs.mkdirSync('.work/shots', { recursive: true })
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = monitor(p)
  const photo = (name) => p.screenshot({ path: '.work/shots/run-' + name + '.jpg', quality: 92 })
  if (process.env.SEED)
    await p.addInitScript((seed) => {
      const original = crypto.getRandomValues.bind(crypto)
      crypto.getRandomValues = (a) => {
        if (a instanceof Uint32Array && a.length === 1) {
          a[0] = seed
          return a
        }
        return original(a)
      }
    }, Number(process.env.SEED))
  await p.goto(local)
  await p.click('#play')
  await p.waitForSelector('#hud:not([hidden])')
  console.log('Exploration seed', await p.evaluate(() => game.seed))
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
      if (point) {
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
  const end = await p.evaluate(async (upper) => {
    const g = game,
      p = g.player
    if (!g.exploration.called || g.fx.fade) throw Error('Phone did not give control back')
    const signal = g.exploration.target
    if (!['lift', 'return'].includes(signal?.kind)) throw Error('Lost the return signal')
    const { findSignal, targetAt } = await import('/src/game/records.ts')
    // Exercise the last elevator trip even if the phone was closer to
    // the start than the nearest elevator.
    let goal =
      signal.kind === 'lift' ? signal : findSignal(g.seed, { x: 578.8, z: 374.18, y: 0 }, g.tapes, true)
    if (upper) {
      // A late call may lead back via the top of an escalator.
      for (let i = 3; i <= 128 && goal.point.y < 2; i++)
        for (let j = -24; j < 24; j++) {
          const candidate = targetAt(g.seed, i, j, 'lift')
          if (candidate?.point.y > 2) {
            goal = candidate
            break
          }
        }
      if (goal.point.y < 2) throw Error('No mezzanine in sample area')
    }
    console.log('Returning from ' + goal.section + ' at height ' + goal.point.y)
    const at = await takeMe(goal, 1.28)
    if (at.kind !== 'lift') throw Error('Missing final lift ' + JSON.stringify(at))
    g.action('use')
    window.walkTo = (x, z, yaw, pitch = -0.12) => {
      const d = Math.hypot(x - p.x, z - p.z)
      p.yaw = Math.atan2(p.x - x, p.z - z)
      p.pitch = pitch
      step(Math.round((d * 60) / 2.54), ['KeyW'])
      step(21)
      if (g.fx.fade || Math.hypot(x - p.x, z - p.z) > 0.13)
        throw Error('Walk to ' + [x, z] + ' stopped at ' + [p.x, p.z, g.current.key, g.stockroom.state])
      if (yaw !== undefined) p.yaw = yaw
      step(2)
    }
    return [signal.kind, g.lift.destination?.section, goal.point.y]
  }, !!process.env.BONUS)
  if (process.env.BONUS) assert.ok(end[2] > 3.99)
  assert.equal(end[1], '0,0')
  await p.waitForFunction(() => !!game.lift.view?.dest)
  await p.evaluate(() => {
    step(114)
    step(61, ['KeyW'])
    step(117)
    game.player.yaw += Math.PI
    game.player.pitch = -0.087
  })
  await p.waitForFunction(() => !game.lift.loading)
  await p.evaluate(() => step(313))
  await photo('return-lift')
  const again = await p.evaluate(() => {
    step(76, ['KeyW'])
    step(154)
    if (game.current.key !== '0,0') throw Error('Wrong landing ' + game.current.key)
    walkTo(0, 10.36, Math.PI)
    return [game.exploration.active?.kind, game.exploration.target?.kind, game.fx.fade]
  })
  assert.deepEqual(again, ['return', 'return', 0])
  await p.evaluate(() => game.action('use'))
  await p.waitForFunction(() => game.world.inStore)
  await p.evaluate(() => step(74))
  await photo('return-door')
  const walkBack = await p.evaluate(() => {
    walkTo(0, 12.91, Math.PI)
    walkTo(0, 7.84, Math.PI)
    step(87)
    return [game.current.key, game.stockroom.state, game.world.inStore, game.fx.fade]
  })
  assert.deepEqual(walkBack, ['0,0', 'latched', false, 0])
  await p.evaluate(() => {
    walkTo(0.02, 10.31, Math.PI)
    game.action('use')
  })
  await p.waitForFunction(() => game.world.inStore)
  await p.evaluate(() => {
    step(63)
    walkTo(0, 18.06, Math.PI)
    if (!game.exploration.ending) throw Error('The shop did not latch')
    walkTo(0.12, 28.026, Math.PI)
    walkTo(3.52, 28.078, 0, -0.271)
    if (!game.exploration.ending.near) throw Error('No return prompt')
  })
  await photo(process.env.BONUS ? 'extra-return' : 'return')
  await p.evaluate(() => {
    game.action('use')
    if (!game.exploration.ending.returned) throw Error('Failed to return the tapes')
    step(186)
  })
  if (process.env.BONUS) {
    const active = await p.evaluate(() => {
      walkTo(3.52, 29.386)
      walkTo(-6.426, 29.339, Math.PI / 2)
      step(88, ['KeyW'])
      return [game.player.x, game.exploration.ending.near, game.fx.fade]
    })
    assert.ok(active[0] > -8 && active[1] && !active[2])
    await photo('extra-front')
    await p.evaluate(() => {
      step(26, ['KeyS'])
      step(32)
      game.action('use')
      step(75)
    })
    await photo('extra-final')
    await p.evaluate(() => step(77, ['KeyW']))
  } else {
    await p.evaluate(() => {
      game.player.pitch = 0.051
      step(136)
    })
    await photo('final')
    await p.evaluate(() => step(141))
  }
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
