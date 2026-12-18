// Exercise the actual panel, camera and collision solver at a low frame rate.
import { browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
fs.mkdirSync('.work/shots', { recursive: true })
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = monitor(p)
  const shot = async (name) => p.screenshot({ path: '.work/shots/stock-' + name + '.jpg', quality: 92 })
  await p.goto(local)
  await p.click('#play')
  await p.waitForSelector('#hud:not([hidden])')
  await p.waitForFunction(() => !!game.stream.stagedHall)
  const stopped = await p.evaluate(() => {
    const g = game,
      p = g.player
    cancelAnimationFrame(g.frameId)
    window.walk = (n, keys = [], dt = 1 / 30) => {
      g.controls.keys = new Set(keys)
      for (let i = 0; i < n; i++) {
        const { x, z, yaw, pitch } = p
        g.tick(dt)
        const camera = g.engine.camera.position
        if (Math.hypot(p.x - x, p.z - z) > 5.18 * dt + 0.005) throw Error('Position jumped')
        if (p.yaw !== yaw || p.pitch !== pitch) throw Error('Camera was turned')
        if (g.fx.fade || g.fx.glitch) throw Error('Frame interrupted')
        if (Math.hypot(camera.x - p.x, camera.z - p.z) > 0.045) throw Error('Camera left player')
        if (g.world.entrance) {
          const panel = g.engine.plates.get('store').panel
          const pos = panel.localToWorld(new camera.constructor(-0.66, 0, 0))
          const solid = g.world.entrance.hall.panel
          if (Math.hypot(pos.x - solid.x, pos.z - solid.z) > 0.00001)
            throw Error('Panel and collision do not match')
        }
      }
      g.controls.keys.clear()
      g.draw()
      return [p.z, g.stockroom.state, g.current.key, p.dist]
    }
    walk(150, ['KeyW', 'ShiftLeft'])
    return walk(65)
  })
  assert.ok(stopped[0] > 12 && stopped[0] < 12.14 && stopped[1] === 'shut')
  assert.match(await p.innerText('#usePrompt'), /Open door/)
  await shot('shut')
  await p.mouse.down()
  await p.mouse.up()
  const swinging = await p.evaluate(() => walk(11))
  assert.equal(swinging[1], 'opening')
  await shot('swinging')
  const still = await p.evaluate(() => walk(70))
  assert.equal(still[1], 'open')
  assert.equal(still[0], stopped[0])
  const through = await p.evaluate(() => walk(24, ['KeyW']))
  assert.ok(through[0] < 11 && through[1] === 'open')
  await shot('open')
  const back = await p.evaluate(() => walk(50, ['KeyS']))
  assert.ok(back[0] > 13 && back[1] === 'open' && back[2] === 'store')
  await shot('retreat')
  const swingBack = await p.evaluate(() => {
    let sample
    do {
      sample = walk(1, ['KeyW'])
    } while (sample[1] === 'open' && sample[0] > 9.42)
    return sample
  })
  assert.equal(swingBack[1], 'closing')
  const returnAgain = await p.evaluate(() => walk(28, ['KeyS', 'ShiftLeft']))
  assert.ok(returnAgain[0] > 12 && returnAgain[1] === 'open')
  const latched = await p.evaluate(() => walk(24, ['KeyW', 'ShiftLeft'], 1 / 12))
  assert.ok(latched[0] < 9 && latched[1] === 'latched')
  const locked = await p.evaluate(() => walk(63, ['KeyS', 'ShiftLeft']))
  assert.ok(locked[0] < 11.65 && locked[0] > 11.4 && locked[2] === '0,0')
  assert.deepEqual(errors, [])
  console.log({ stopped, through, back, returnAgain, latched, locked })
} finally {
  await b.close()
}
