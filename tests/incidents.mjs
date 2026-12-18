import assert from 'node:assert/strict'
import fs from 'node:fs'
import { browser, local, monitor } from './browser.mjs'

const b = await browser()
fs.mkdirSync('.work/shots', { recursive: true })
try {
  const p = await b.newPage({ viewport: { width: 1408, height: 824 } })
  p.setDefaultTimeout(9000)
  const errors = monitor(p)
  const shot = async (name) => p.screenshot({ path: '.work/shots/' + name + '.jpg', quality: 94 })
  await p.goto(local, { waitUntil: 'networkidle' })
  await p.click('#play')
  await p.waitForSelector('#hud:not([hidden])')
  const chairs = await p.evaluate(async () => {
    const { snapshot } = await import('/src/game/save.ts')
    const g = game,
      state = snapshot(g)
    Object.assign(state, { seed: 83, elapsed: 11, time: 15 })
    Object.assign(state.player, { x: 0, z: 6.45, yaw: -0.543, pitch: -0.14 })
    state.hunt.next = 500
    await g.begin(() => {}, state)
    cancelAnimationFrame(g.frameId)
    window.advance = (n = 1) => {
      for (let i = 0; i < n; i++) g.tick(1 / 60)
      g.draw()
    }
    advance(6)
    const watch = g.incidents.seating.get(g.engine.active)
    window.seat = watch.items[0]
    return [watch.items.length, seat.delta, seat.x, seat.z, seat.lastSeen]
  })
  console.log('chair', chairs)
  assert.equal(chairs[1], 0)
  assert.ok(Number.isFinite(chairs[4]))
  await shot('chair-still')
  const turn = await p.evaluate(() => {
    const g = game
    Object.assign(g.player, { x: 0.1, z: -1.47, yaw: 0, pitch: 0 })
    advance(5)
    const delay = seat.delta
    advance(40)
    Object.assign(g.player, { yaw: Math.atan2(g.player.x - seat.x, g.player.z - seat.z), pitch: -0.137 })
    advance(1)
    return [delay, seat.delta, g.engine.active.props[0].geometry.attributes.position.version]
  })
  console.log('after', turn)
  assert.ok(turn[0] === 0 && Math.abs(turn[1]) > 1.14 && turn[2] > 0)
  await shot('chair-turn')
  const base = await p.evaluate(() => {
    const g = game
    Object.assign(g.player, { x: 0, z: 7.44, yaw: -0.024, pitch: 0 })
    g.fx.exposureLock = true
    g.lockUntil = g.time + 35
    g.incidents.nextCut = g.elapsed + 0.137
    window.lightLevel = () => {
      const engine = game.engine,
        gl = engine.gl.getContext()
      const frame = new Uint8Array(engine.width * engine.height * 4)
      gl.readPixels(0, 0, engine.width, engine.height, gl.RGBA, gl.UNSIGNED_BYTE, frame)
      let brightness = 0
      for (let i = 0; i < frame.length; i += 128) brightness += frame[i] + frame[i + 1] + frame[i + 2]
      return (brightness * 128) / frame.length / 3
    }
    advance()
    return lightLevel()
  })
  const sample = async (count, torch) =>
    p.evaluate(
      ([n, on]) => {
        game.player.torch = on
        advance(n)
        return [lightLevel(), game.sound.mains]
      },
      [count, torch],
    )
  await sample(82, false)
  await shot('blackout-start')
  const dim = await sample(150, false)
  await shot('blackout')
  const lit = await sample(27, true)
  await shot('blackout-beam')
  const restored = await sample(353, false)
  console.log({ base, dim, lit, restored })
  assert.ok(base < 233 && base > 55)
  assert.ok(dim[0] < base * 0.46 && dim[1] < 0.05)
  assert.ok(lit[0] > dim[0] + 5)
  assert.ok(Math.abs(base - restored[0]) < 7 && restored[1] === 1)
  assert.equal(
    await p.evaluate(() => {
      game.incidents.nextCut = game.elapsed
      game.prefs.flashes = false
      advance(132)
      return game.engine.breaker.w
    }),
    0,
  )
  for (const level of [0, 3]) {
    const result = await p.evaluate(async (level) => {
      const g = game
      g.engine.quality(level)
      g.incidents.clear()
      await g.stream.enter(0.08, -187.86)
      Object.assign(g.player, { x: 0.08, z: -187.86, yaw: 0, pitch: -0.331 })
      g.hunt.next = g.elapsed + 90
      advance(128)
      const echo = g.incidents.echo
      if (!echo) return { room: g.current.room.id }
      const watcher = echo.apparition
      return {
        name: g.current.room.id,
        step: echo.step,
        drip: g.engine.traces.waves[0].w,
        main: watcher ? watcher.body.layers.test(g.engine.camera.layers) : false,
        mirror: watcher ? watcher.body.layers.test(g.engine.mirrorCam.layers) : false,
        actor: !!g.hunt.hunter,
      }
    }, level)
    console.log({ level, result })
    assert.equal(result.actor, false)
    assert.equal(result.mirror, level > 0)
    assert.equal(result.main, false)
    assert.ok(result.step > 1 && result.drip > 1)
    await shot('reflection' + level)
    if (level === 3) {
      const count = await p.evaluate(() => {
        const g = game,
          actor = g.incidents.echo.apparition.body
        const engine = game.engine,
          gl = engine.gl.getContext()
        const sample = (shown) => {
          actor.visible = shown
          g.draw()
          const data = new Uint8Array(engine.width * engine.height * 4)
          gl.readPixels(0, 0, engine.width, engine.height, gl.RGBA, gl.UNSIGNED_BYTE, data)
          return data
        }
        g.fx.exposureLock = true
        const off = sample(false),
          on = sample(true)
        let pixels = 0
        for (let i = 0; i < off.length; i += 4) if (off[i + 1] - on[i + 1] > 18) pixels++
        return pixels
      })
      console.log('Visible reflection pixels', count)
      assert.ok(count > 2100)
    }
    assert.equal(
      await p.evaluate(() => {
        const body = game.incidents.echo.apparition?.body
        advance(283)
        return !!game.incidents.echo || !!body?.parent
      }),
      false,
    )
    await shot('reflection-empty' + level)
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
