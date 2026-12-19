import { browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
fs.mkdirSync('.work/shots', { recursive: true })
const b = await browser()
try {
  for (const mobile of [false, true]) {
    const p = await b.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      hasTouch: mobile,
      isMobile: mobile,
    })
    const errors = monitor(p),
      loads = []
    p.on('request', (r) => {
      if (r.url().includes('/recordings/')) loads.push(new URL(r.url()).pathname.split('/').at(-1))
    })
    await p.goto(local)
    if (mobile)
      await p.evaluate(() =>
        localStorage.setItem('deadair.settings', JSON.stringify({ audio: false, quality: 0 })),
      )
    if (mobile) await p.reload()
    await p.click('#play')
    await p.waitForSelector('#hud:not([hidden])')
    await p.evaluate(() => {
      const g = window.game
      cancelAnimationFrame(g.frameId)
      window.step = (count, keys = []) => {
        g.controls.keys = new Set(keys)
        for (let i = 0; i < count; i++) {
          g.tick(1 / 60)
        }
        g.controls.keys.clear()
        g.draw()
      }
      step(440, ['KeyW'])
    })
    await p.waitForFunction(() => !!window.game.stream.stagedHall)
    assert.equal(loads.length, 0)
    await p.evaluate(() => {
      game.action('use')
      step(67)
      step(92, ['KeyW'])
      step(92)
      if (!game.fallen) throw Error('Door should have latched')
      step(248, ['KeyW'])
      step(43, ['KeyA'])
      step(9)
      game.action('use')
      step(14)
    })
    assert.equal(await p.evaluate(() => game.tapes.size), 1)
    await p.waitForFunction(() => window.game.engine.active.deck?.texture)
    const index = await p.evaluate(() => {
      step(10)
      return game.engine.active.deck.frame.x
    })
    assert.ok(index >= -1)
    if (!mobile) {
      await p.waitForFunction(() => game.sound.recording)
      assert.ok(await p.evaluate(() => game.captionEnd - game.time > 8.5))
      await p.waitForFunction(() => game.engine.active.deck?.clock?.() > 0.47)
      const difference = await p.evaluate(() => {
        step(1)
        const deck = game.engine.active.deck
        return Math.abs(deck.frame.x / 12 - deck.clock())
      })
      assert.ok(difference < 0.14, 'TV drifted ' + difference + ' seconds from its audio')
      await p.evaluate(async () => {
        const original = game.sound.recording
        game.exploration.narrate('reel-office', 'Two')
        game.exploration.narrate('tape-garage', 'Three')
        window.original = original
      })
      await p.waitForFunction(() => game.sound.recording && game.sound.recording !== window.original)
      assert.ok(await p.evaluate(() => Math.abs(game.sound.recording.buffer.duration - 8.606) < 0.13))
    } else {
      assert.deepEqual(loads, [])
      assert.ok(index >= 0)
    }
    await p.evaluate(async () => {
      const { zones } = await import('/src/world/atlas.ts')
      game.tapes = new Set(zones)
      game.reels = new Set(zones)
      game.action('log')
    })
    assert.ok(await p.evaluate(() => !game.sound.recording))
    await p.waitForSelector('.entry')
    assert.ok(!loads.some((src) => src.endsWith('.mp4')))
    const entries = p.locator('details.entry:has(.replay)')
    assert.equal(await entries.count(), 16)
    for (const i of mobile ? [0, 8] : Array.from({ length: 16 }, (_, i) => i)) {
      const entry = entries.nth(i)
      await entry.locator('summary').click()
      await entry.locator('button').click()
      await p.waitForFunction(
        () => {
          const el = document.querySelector('.tape')
          return el && el.currentTime > 0.13 && el.textTracks[0].activeCues?.length
        },
        null,
        { timeout: 5000 },
      )
      const result = await entry
        .locator('video')
        .evaluate((v) => [v.duration, v.muted, v.videoWidth, v.textTracks[0].cues.length])
      assert.ok(result[0] > 5.6 && result[0] < 10)
      assert.equal(result[1], mobile)
      assert.equal(result[2], 720)
      if (i === 0 || i === 8)
        await p.screenshot({
          path: '.work/shots/replay-' + (mobile ? 'phone' : 'desktop') + i + '.jpg',
          quality: 92,
        })
      await entry.locator('summary').click()
      await p.waitForFunction(() => !document.querySelector('video'))
    }
    console.log(mobile ? 'mobile' : 'desktop', loads.filter((x) => x.endsWith('.mp4')).length, 'files')
    await p.click('#closeModal')
    assert.equal(await p.evaluate(() => !game.paused), true)
    assert.deepEqual(errors, [])
    await p.close()
  }
} finally {
  await b.close()
}
