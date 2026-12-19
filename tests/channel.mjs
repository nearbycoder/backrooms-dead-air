import { browser, monitor, local } from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const mobile = !!process.env.MOBILE
const full = !!process.env.COMPLETE
const label = mobile ? 'phone' : 'desktop'
const size = mobile ? { width: 390, height: 844 } : { width: 1440, height: 864 }
const shots = '.work/shots/channel-' + label
fs.mkdirSync('.work/shots', { recursive: true })
const b = await browser()
try {
  const p = await b.newPage({ viewport: size, hasTouch: mobile })
  p.setDefaultTimeout(15000)
  const errors = monitor(p)
  const calls = new Set()
  p.on('request', (r) => {
    if (r.url().includes('/recordings/channel-')) calls.add(r.url())
  })
  await p.addInitScript(
    (mobile) =>
      localStorage.setItem(
        'deadair.settings',
        JSON.stringify({ touch: mobile, guide: true, quality: mobile ? 0 : 3 }),
      ),
    mobile,
  )
  await p.goto(local)
  await p.click('#play')
  await p.waitForSelector('#hud:not([hidden])')
  await p.evaluate(async () => {
    cancelAnimationFrame(game.frameId)
    const { findBroadcast } = await import('/src/game/channel-guide.ts')
    const { channels } = await import('/src/world/channel/library.ts')
    const { beside } = await import('/src/game/records.ts')
    const { snapshot } = await import('/src/game/save.ts')
    const saved = snapshot(game)
    saved.seed = 33117687
    window.placeSubject = async (i) => {
      const c = channels[i]
      const others = new Set(channels.filter((q) => q.slot !== i).map((q) => q.slot))
      const t = findBroadcast(saved.seed, { x: 0, y: 0, z: 8 }, others)
      if (!t || t.slot !== i) throw Error('No subject ' + i)
      const view = beside(t.point, c.distance)
      Object.assign(saved.player, {
        ...view,
        y: 0,
        yaw: t.point.a,
        pitch: Math.atan2(t.point.y - 1.6, c.distance),
      })
      await game.begin(() => {}, saved)
      cancelAnimationFrame(game.frameId)
      game.tick(0.05)
      game.draw()
      if (game.current.room.id !== c.id) throw Error('Incorrect plan ' + game.current.room.id)
    }
    await window.placeSubject(0)
    game.action('log')
  })
  const log = p.locator('#channel-log')
  await log.locator('summary').click()
  await p.click('[data-to=broadcast]')
  await p.evaluate(() => {
    cancelAnimationFrame(game.frameId)
  })
  const mode = await p.evaluate(() => [
    game.exploration.broadcast,
    game.exploration.target?.slot,
    game.exploration.tracking,
    game.exploration.bonus,
    game.exploration.beyond,
  ])
  assert.deepEqual(mode, [true, 0, true, false, false])
  for (let i = 0; i < (full ? 64 : 8); i++) {
    const check = await p.evaluate(async (i) => {
      if (i) await window.placeSubject(i)
      for (let n = 0; n < 11; n++) game.tick(0.063)
      game.draw()
      return [
        game.current.room.id,
        document.getElementById('framing').hidden,
        document.getElementById('frameHint').textContent,
        game.filming.exposure.progress,
      ]
    }, i)
    assert.ok(!check[1] && check[2] === 'Hold steady' && check[3] > 0 && check[3] < 1, JSON.stringify(check))
    if (i === 0 || (full && i % 8 === 0))
      await p.screenshot({ path: shots + '-hud-' + i + '.jpg', quality: 92 })
    const stored = await p.evaluate(async (i) => {
      for (let n = 0; n < 27; n++) game.tick(0.063)
      game.draw()
      const album = game.filming.album
      const photo = await album.picture(i)
      if (!photo || photo.type !== 'image/jpeg') throw Error('Missing JPEG for ' + i)
      const img = new Image()
      img.src = URL.createObjectURL(photo)
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = 32
      canvas.height = 32
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 0, 0, 32, 32)
      const data = ctx.getImageData(0, 0, 32, 32).data
      URL.revokeObjectURL(img.src)
      const luma = data.filter((_, k) => k % 4 === 1)
      const result = [
        album.have.size,
        album.persistent,
        album.pictures,
        img.width,
        img.height,
        Math.max(...luma) - Math.min(...luma),
        game.exploration.target?.slot ?? -1,
        photo.size,
      ]
      return result
    }, i)
    assert.deepEqual(stored.slice(0, 3), [i + 1, true, true])
    assert.ok(
      (mobile ? stored[4] > stored[3] : stored[3] > stored[4]) && stored[5] > 21 && stored[7] > 800,
      JSON.stringify(stored),
    )
    if (i === 0) assert.notEqual(stored[6], 0)
    if (i % 8 === 7) {
      console.log(label, 'set', i / 8 + 0.125, 'frame', stored)
      await p.waitForFunction(() => !!game.sound.recording)
    }
  }
  await p.evaluate(() => game.action('log'))
  await log.locator('summary').click()
  await p.waitForSelector('.channel-print img:not([hidden])')
  await p.waitForFunction(() => [...document.querySelectorAll('.contact-sheet img')].length === 8)
  await p.click('.contact-sheet button:nth-child(2)')
  await p.waitForFunction(() => document.querySelector('.channel-print img')?.naturalWidth > 0)
  await p.click('.recovered button')
  await p.waitForFunction(() => document.querySelector('.recovered audio')?.currentTime > 0.05)
  for (const width of [size.width, 320, 844]) {
    await p.setViewportSize({ width, height: width === 844 ? 390 : size.height })
    await p.locator('.contact-sheet').evaluate((el) => el.scrollIntoView({ block: 'center' }))
    assert.ok(
      await p.evaluate(() => {
        const d = document.querySelector('dialog')
        return d.scrollWidth <= d.clientWidth + 1
      }),
    )
    await p.screenshot({ path: shots + '-prints-' + width + '.jpg', quality: 93 })
  }
  await p.setViewportSize(size)
  await p.click('[aria-label="Next district"]')
  assert.equal(await p.locator('.contact-sheet button').count(), 8)
  assert.equal(await p.locator('.contact-sheet button:disabled').count(), full ? 0 : 8)
  await p.click('[aria-label="Previous district"]')
  await p.click('[data-to=resume]')
  await p.evaluate(() => {
    game.tapes.add('hotel')
    game.finish(false)
  })
  assert.equal(await p.evaluate(() => localStorage.getItem('deadair.run.1')), null)
  await p.reload()
  await p.click('#play')
  await p.waitForSelector('#hud:not([hidden])')
  assert.deepEqual(
    await p.evaluate(() => [game.current.key, game.tapes.size, game.filming.album.have.size]),
    ['store', 0, full ? 64 : 8],
  )
  await p.evaluate(() => game.action('log'))
  await log.locator('summary').click()
  await p.waitForFunction(() => document.querySelector('.channel-print img')?.naturalWidth > 0)
  assert.equal(await p.locator('[data-to=broadcast]').count(), 0)
  assert.ok(calls.size >= (full ? 8 : 1))
  assert.deepEqual(errors, [])
  console.log('OK', label, full ? '64 frames' : '8 frames', 'with images after death and reload')
} finally {
  await b.close()
}
