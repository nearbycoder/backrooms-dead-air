// Test the normal held movement control through the plane in both directions.
// Fixtures put the player on a clear approach to each entrance, and later by
// its photograph. Run with SLOW=1 to delay the first exterior light map.
import { byteColorBuffers, browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
fs.mkdirSync('.work/shots', { recursive: true })
const b = await browser()
try {
  const page = await b.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = monitor(page)
  if (process.env.BYTE) await page.addInitScript(byteColorBuffers)
  let refused = false
  if (process.env.FAIL)
    await page.route(/\/light\/(?:compact\/)?last-fill\.webp(?:\?.*)?$/, async (route) => {
      if (refused) return route.continue()
      refused = true
      await route.fulfill({ status: 503, body: 'Signal unavailable' })
    })
  if (process.env.SLOW)
    await page.route(/\/light\/(?:compact\/)?last-fill\.webp(?:\?.*)?$/, async (route) => {
      await new Promise((r) => setTimeout(r, 1650))
      await route.continue()
    })
  const photo = async (name) =>
    page.screenshot({ path: '.work/shots/door-' + (process.env.PREFIX || '') + name + '.jpg', quality: 94 })
  const ready = () => page.waitForSelector('#hud:not([hidden])', { timeout: 35000 })
  await page.goto(local)
  await page.evaluate(
    (n) => localStorage.setItem('deadair.settings', JSON.stringify({ quality: n })),
    +(process.env.LEVEL || 3),
  )
  await page.reload()
  await page.click('#play')
  await ready()
  const sites = process.argv.slice(2)
  if (!sites.length)
    sites.push(
      ...(await page.evaluate(async () =>
        Object.keys((await import('/src/world/outside/catalog.ts')).builders),
      )),
    )
  const origin = process.env.DISTANT ? [1024, -768] : [1, 0]
  const home = origin.join(',')
  for (const id of sites) {
    const start = await page.evaluate(
      async ([id, x, z]) => {
        const { doorAt } = await import('/src/world/outside/destinations.ts')
        const { Atlas } = await import('/src/world/atlas.ts')
        const { Physics } = await import('/src/game/physics.ts')
        const { beside } = await import('/src/game/records.ts')
        const { snapshot } = await import('/src/game/save.ts')
        let door
        const g = game,
          s = snapshot(g)
        for (let seed = 1; seed < 3000; seed++) {
          door = doorAt(seed, x, z)
          if (door?.id !== id) continue
          const a = new Atlas(seed),
            phys = new Physics(a)
          phys.inStore = false
          let free = true
          for (let n = 1; n <= 36; n++) {
            const at = beside(door, n * 0.1)
            if (!phys.free(at.x, at.z, 0)) {
              free = false
              break
            }
          }
          if (free) {
            s.seed = seed
            break
          }
        }
        if (door?.id !== id) throw Error('No approach')
        Object.assign(s, { time: 12, elapsed: 6, outside: undefined, tracking: false, enemy: undefined })
        Object.assign(s.player, beside(door, 3.48), { yaw: door.a, pitch: -0.062, torch: false })
        await g.begin(() => {}, s)
        g.messageEnd = 0
        return [g.current.room.id, g.current.door?.id, g.seed, g.player.x, g.player.z]
      },
      [id, ...origin],
    )
    console.log('approach', start)
    assert.equal(start[1], id)
    if (id === 'last-fill' && process.env.FAIL) {
      await page.waitForFunction(() => game.crossings.failedAt > 0)
      assert.ok(refused)
      const known = errors.findIndex((e) => /status of 503/.test(e))
      if (known >= 0) errors.splice(known, 1)
      await page.keyboard.down('Shift')
      await page.keyboard.down('w')
      await page.waitForFunction(() =>
        document.getElementById('message').textContent.startsWith('Signal lost.'),
      )
      await page.keyboard.up('w')
      await page.keyboard.up('Shift')
      const safe = await page.evaluate(() => [
        game.current.key,
        game.fx.fade === 0,
        game.world.free(game.player.x, game.player.z, game.player.y),
      ])
      console.log('after refusal', safe)
      assert.deepEqual(safe, [home, true, true])
      await page.waitForFunction(() => !!game.crossings.view?.dest, null, { timeout: 11000 })
    }
    if (!process.env.SLOW) {
      await page.waitForFunction(() => !!game.crossings.view?.dest, null, { timeout: 16000 })
      await page.waitForTimeout(428)
      await photo(id + '-window')
    }
    await page.keyboard.down('Shift')
    await page.keyboard.down('w')
    await page.waitForFunction(() => game.world.outside && !game.fx.fade, null, { timeout: 23000 })
    await page.keyboard.up('w')
    await page.keyboard.up('Shift')
    await page.waitForTimeout(539)
    await photo(id)
    assert.equal(await page.evaluate(() => game.world.outside.room.id), id)
    const found = await page.evaluate(async () => {
      const g = game
      const { beside } = await import('/src/game/records.ts')
      g.exploration.tune(false)
      const kind = g.exploration.target.kind
      const p = g.current.room.postcard,
        point = beside(p, 1.36)
      point.y = Math.max(0, p.y - 1.09)
      Object.assign(g.player, point, {
        eye: point.y + 1.6,
        yaw: p.a,
        pitch: -0.262,
        vx: 0,
        vz: 0,
        rise: point.y,
      })
      g.player.apply(g.engine.camera, g.time, g.prefs)
      g.action('use')
      return [
        kind,
        g.exploration.target.kind,
        [...g.crossings.photos].includes(g.current.key),
        g.world.free(point.x, point.z, point.y),
      ]
    })
    console.log('photo', found)
    assert.deepEqual(found, ['postcard', 'portal', true, true])
    if (id === sites[0]) {
      await page.keyboard.press('p')
      await page.click('[data-to=quit]')
      await page.reload()
      await page.click('#play')
      await page.click('[data-to=continue]')
      await ready()
      const saved = await page.evaluate(() => [
        game.current.key,
        game.crossings.photos.size,
        game.exploration.target?.kind,
      ])
      assert.deepEqual(saved, [id, 1, 'portal'])
      await page.keyboard.press('Tab')
      await page.waitForSelector('dialog[open]')
      await photo('log')
      const cover = page.locator('dialog .entry:has(.print)').first()
      await cover.locator('summary').click()
      await cover.locator('img').evaluate((img) => img.decode())
      for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height: width === 390 ? 844 : 720 })
        await cover.locator('figure').scrollIntoViewIfNeeded()
        const valid = await cover
          .locator('figure')
          .evaluate(
            (el) =>
              el.clientWidth > 200 &&
              el.closest('dialog').scrollWidth <= el.closest('dialog').clientWidth + 1,
          )
        assert.ok(valid, 'photo clipped at ' + width)
        await photo('print-' + width)
      }
      await page.click('[data-to=resume]')
    }
    await page.evaluate(async () => {
      const g = game
      const { beside } = await import('/src/game/records.ts')
      const door = g.current.door
      Object.assign(g.player, beside(door, 3.67), { yaw: door.a, pitch: -0.068, vx: 0, vz: 0 })
    })
    await page.waitForFunction(() => !!game.crossings.view?.dest)
    await page.waitForTimeout(342)
    const staged = await page.evaluate(() => {
      window.entering = new Map(game.crossings.view.layers)
      return [...window.entering.keys()].map((p) => p.place.key)
    })
    assert.ok(staged.length > 0 && staged.length <= 4)
    console.log('staged', staged)
    await photo(id + '-return')
    await page.keyboard.down('w')
    await page.waitForFunction(() => !game.world.outside && !game.fx.fade, null, { timeout: 8500 })
    await page.keyboard.up('w')
    const returned = await page.evaluate(() => [
      game.current.key,
      game.world.outside === undefined,
      game.player.x,
      game.player.z,
    ])
    const retained = await page.evaluate(() => {
      for (const [p, d] of window.entering) {
        const key = p.place.key
        if (
          game.engine.plates.get(key) !== p ||
          game.exploration.decorations.get(key) !== d ||
          game.engine.detached.has(p)
        )
          return false
      }
      window.entering.clear()
      return true
    })
    console.log('returned', returned)
    assert.ok(retained, 'destination or props reloaded during crossing')
    assert.equal(returned[0], home)
    assert.equal(returned[1], true)
    assert.ok(Math.hypot(returned[2] - start[3], returned[3] - start[4]) <= 3.41)
    assert.equal(errors.length, 0)
  }
} finally {
  await b.close()
}
