// Both halves of the trip must retain the eye height above the *local*
// floor. The three mezzanines have two different rotations and ceiling heights.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { browser, local, monitor } from './browser.mjs'
fs.mkdirSync('.work/shots', { recursive: true })
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = monitor(p)
  await p.goto(local)
  await p.click('#play')
  await p.waitForSelector('#hud:not([hidden])')
  for (const [name, x, z, level] of [
    ['concourse', -18, 4, 3],
    ['atrium', -17, 6, 0],
    ['concierge', -13, -7, 2],
  ]) {
    const from = await p.evaluate(
      async ([x, z, level]) => {
        const g = game,
          { snapshot } = await import('/src/game/save.ts')
        const { targetAt, beside } = await import('/src/game/records.ts')
        const s = snapshot(g),
          seed = 3
        const t = targetAt(seed, x, z, 'lift')
        Object.assign(s, { seed, tracking: false, time: 12, elapsed: 6 })
        Object.assign(s.player, beside(t.point, 1.28), {
          yaw: t.point.a,
          pitch: -0.086,
          torch: false,
          crouch: false,
        })
        await g.begin(() => {}, s)
        cancelAnimationFrame(g.frameId)
        g.engine.quality(level)
        g.fx.film = 0
        window.steps = (n, keys = []) => {
          const player = g.player
          g.controls.keys = new Set(keys)
          for (let i = 0; i < n; i++) {
            const before = g.lift.view?.door
            const localEye = player.eye - (before?.y ?? 0),
              localRise = player.rise - (before?.y ?? 0)
            g.tick(1 / 60)
            if (g.fx.fade) throw Error('Unexpected cut')
            const after = g.lift.view?.door
            if (after && before && after !== before && g.lift.phase === 'open') {
              if (
                Math.abs(player.eye - after.y - localEye) > 0.024 ||
                Math.abs(player.y - after.y) > 0.002 ||
                Math.abs(player.rise - after.y - localRise) > 0.003
              )
                throw Error('Height jump on ' + g.current.key)
            }
          }
          g.controls.keys.clear()
          for (let i = 0; i < 3; i++) g.draw()
          return [g.current.key, g.lift.phase, player.y, player.eye, player.x, player.z]
        }
        steps(9)
        return [g.current.room.id, g.exploration.nearby()?.kind, g.engine.active.doors.panel.position.y]
      },
      [x, z, level],
    )
    assert.equal(from[0], name)
    assert.equal(from[1], 'lift')
    assert.ok(Math.abs(from[2] - 2.642) < 0.001)
    for (let ride = 0; ride < 2; ride++) {
      const goal = await p.evaluate(() => {
        if (game.exploration.nearby()?.kind !== 'lift') throw Error('No prompt at ' + steps(1))
        game.action('use')
        return game.lift.destination.section
      })
      await p.waitForFunction(() => game.lift.view?.dest)
      const opened = await p.evaluate(() => steps(113))
      assert.equal(opened[1], 'open')
      if (ride === 0) {
        await p.screenshot({ path: '.work/shots/upper-' + name + '.jpg', quality: 95 })
        const aboard = await p.evaluate(() => steps(39, ['KeyW']))
        assert.equal(aboard[0], 'service-car')
        const back = await p.evaluate(() => steps(40, ['KeyS']))
        assert.equal(back[0], x + ',' + z)
        assert.ok(Math.abs(back[2] - 2.642) < 0.001)
      }
      const moving = await p.evaluate(() => {
        steps(65, ['KeyW'])
        game.player.yaw += Math.PI
        return steps(118)
      })
      assert.equal(moving[0], 'service-car')
      assert.equal(moving[1], 'moving')
      await p.waitForFunction(() => !game.lift.loading)
      await p.evaluate(() => steps(350))
      if (ride === 1) await p.screenshot({ path: '.work/shots/car-' + name + '.jpg', quality: 95 })
      const at = await p.evaluate(() => {
        steps(61, ['KeyW'])
        steps(144)
        game.player.yaw += Math.PI
        return steps(3)
      })
      console.log(name, level, goal, at)
      assert.equal(at[0], goal)
      assert.equal(at[1], 'idle')
      if (ride === 1) {
        assert.equal(at[0], x + ',' + z)
        assert.ok(Math.abs(at[2] - 2.642) < 0.001)
      }
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
