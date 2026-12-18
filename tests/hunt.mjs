import { browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
fs.mkdirSync('.work/shots', { recursive: true })
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = monitor(p)
  const photo = (name) => p.screenshot({ path: '.work/shots/hunt-' + name + '.jpg', quality: 94 })
  await p.goto(local)
  await p.click('#play')
  await p.waitForSelector('#hud:not([hidden])')
  await p.evaluate(async () => {
    const g = window.game
    cancelAnimationFrame(g.frameId)
    await g.stream.enter(0, 8)
    g.engine.quality(3)
    g.player.reset(false)
    g.fallen = g.loaded = true
    Object.assign(window, {
      step: (count, keys = []) => {
        g.controls.keys = new Set(keys)
        for (let i = 0; i < count; i++) {
          if (g.paused) break
          g.tick(1 / 60)
        }
        g.controls.keys.clear()
        g.draw()
        const h = g.hunt.hunter
        return {
          t: g.elapsed,
          mode: h?.mode,
          x: h?.x,
          z: h?.z,
          player: [g.player.x, g.player.z],
          stun: h?.stunned,
          perch: h?.lift,
          paused: g.paused,
        }
      },
      spawn: (type, dist = 6, perch = false) => {
        g.player.reset(false)
        g.hunt.end()
        g.player.x = 0
        g.player.z = 8
        g.player.pitch = -0.084
        g.player.yaw = 0
        g.hunt.spawn(type, { x: 0, y: 0, z: g.player.z - dist }, perch)
        g.player.torch = true
      },
    })
    step(7)
  })
  for (const name of ['listener', 'attendant', 'spool']) {
    const st = await p.evaluate((type) => {
      spawn(type, 3.84, type === 'listener')
      if (type === 'spool') game.player.pitch = -0.23
      if (type === 'listener') game.player.pitch = 0.13
      return step(39)
    }, name)
    await photo(name)
    console.log(name, st)
    if (name === 'attendant') {
      const pinned = await p.evaluate(() => step(377))
      assert.equal(pinned.z, st.z)
      await p.evaluate(() => {
        game.player.yaw += Math.PI
        return step(25)
      })
      assert.ok((await p.evaluate(() => game.hunt.hunter.z)) > st.z)
    }
    if (name === 'spool') {
      assert.ok(st.stun > 0)
      await p.evaluate(() => {
        game.player.torch = false
        step(59)
      })
      await photo('recoil')
    }
  }
  const perched = await p.evaluate(() => {
    spawn('listener', 5.91, true)
    game.player.torch = false
    return step(186, ['KeyC'])
  })
  assert.equal(perched.mode, 'perched')
  const drop = await p.evaluate(() => {
    game.player.torch = true
    return step(66)
  })
  console.log('drop', drop)
  await photo('drop')
  assert.equal(drop.mode, 'dropping')
  const chase = await p.evaluate(() => step(76))
  console.log('chase', chase)
  await photo('chase')
  assert.equal(chase.mode, 'chasing')
  const outcome = await p.evaluate(() => {
    game.archive.visit('wing-0028')
    game.archive.visit('wing-0028')
    game.archive.visit('wing-0627')
    game.tapes.add('yellow')
    game.reels.add('night')
    game.crossings.photos.add('camp')
    for (let i = 0; i < 420 && game.hunt.hunter?.mode !== 'caught'; i++) game.tick(1 / 60)
    return step(18)
  })
  console.log('caught', outcome)
  assert.equal(outcome.mode, 'caught')
  await photo('caught')
  await p.evaluate(() => step(87))
  await photo('lost')
  assert.equal(await p.evaluate(() => game.gameOver && !game.won), true)
  await p.click('[data-to=play]')
  await p.waitForSelector('#hud:not([hidden])')
  assert.equal(
    await p.evaluate(
      () => game.hunt.hunter === undefined && game.hunt.count === 0 && game.current.key === 'store',
    ),
    true,
  )
  const progress = () =>
    p.evaluate(() => [
      game.archive.count,
      game.tapes.size,
      game.reels.size,
      game.crossings.photos.size,
      game.studied.size,
      localStorage.getItem('deadair.run.1'),
    ])
  assert.deepEqual(await progress(), [2, 0, 0, 0, 0, null])
  await p.reload({ waitUntil: 'networkidle' })
  await p.click('#play')
  await p.waitForSelector('#hud:not([hidden])')
  assert.deepEqual(await progress(), [2, 0, 0, 0, 0, null])
  await p.keyboard.press('j')
  await p.click('#survey summary')
  await p.waitForSelector('.blueprint path')
  assert.match(await p.textContent('#plan-number'), /0628/)
  assert.match(await p.textContent('#survey summary small'), /^2 \/ 2,048$/)
  await p.locator('#plan-position').fill('1')
  assert.match(await p.textContent('#plan-number'), /0029/)
  assert.equal(errors.length, 0)
  console.log('success')
} finally {
  await b.close()
}
