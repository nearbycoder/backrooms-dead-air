// Exercise the standalone comparison gallery on either a dev server or
// the public project subdirectory, including slow and failed images.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { browser, monitor, local } from './browser.mjs'
fs.mkdirSync('.work/shots', { recursive: true })
const b = await browser()
try {
  for (const [width, height] of [
    [1440, 900],
    [1920, 1080],
    [1366, 768],
    [390, 844],
    [320, 640],
    [1024, 768],
    [844, 390],
  ]) {
    const touch = width < 900
    const p = await b.newPage({ viewport: { width, height }, hasTouch: touch })
    const errors = monitor(p),
      paths = []
    p.on('request', (r) => paths.push(new URL(r.url()).pathname))
    if (width === 1440) {
      await p.route(
        /\.css(\?|$)/,
        async (r) => {
          await new Promise((resolve) => setTimeout(resolve, 240))
          await r.continue()
        },
        { times: 1 },
      )
    }
    await p.goto(new URL('lighting/', local).href)
    const captured = async (id) => {
      await p.waitForSelector('#compare[data-ready=true][aria-busy=false][data-scene=' + id + ']')
      const check = await p.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - innerWidth,
        files: Array.from(document.querySelectorAll('#images img'), (i) => [i.naturalWidth, i.naturalHeight]),
        captions: document.querySelectorAll('#images span').length,
        selected: document.querySelectorAll('#playlist [aria-pressed=true]').length,
        width: document.getElementById('compare').clientWidth,
      }))
      assert.equal(check.overflow, 0)
      assert.equal(check.selected, 1)
      assert.equal(check.captions, 2)
      assert.equal(check.files.length, 2)
      assert.deepEqual(check.files[0], check.files[1])
      assert.equal(check.files[0][0] * 9, check.files[0][1] * 16)
      assert.equal(check.files[0][0], check.width <= 960 ? 960 : 1920)
      return check
    }
    const first = await captured('lobby')
    await p.evaluate(() => document.fonts.ready)
    console.log(width, first.files[0], first.width)
    if (width === 1920) assert.deepEqual(first.files[0], [1920, 1080])
    if (width === 1440)
      assert.ok(
        !paths.some((path) => /lobby-(on|off)\.webp/.test(path)),
        'Oversized frame requested before layout',
      )
    const shot = async (suffix) =>
      p.screenshot({ path: '.work/shots/studies-' + width + suffix + '.jpg', quality: 94, fullPage: true })
    await shot('')
    const box = await p.locator('#wipe').boundingBox()
    const y = box.y + box.height * 0.45
    if (touch) await p.touchscreen.tap(box.x + box.width * 0.75, y)
    else {
      await p.mouse.move(box.x + box.width * 0.44, y)
      await p.mouse.down()
      await p.mouse.move(box.x + box.width * 0.75, y, { steps: 10 })
      await p.mouse.up()
    }
    const portion = Number(await p.inputValue('#wipe'))
    assert.ok(Math.abs(portion - 75) < 3, 'Pointer at ' + portion)
    await p.focus('#wipe')
    await p.keyboard.press('ArrowLeft')
    assert.equal(Number(await p.inputValue('#wipe')), portion - 1)
    await p.click('#expand')
    assert.equal(await p.getAttribute('#expand', 'aria-pressed'), 'true')
    await captured('lobby')
    await p.keyboard.press('Escape')
    assert.equal(await p.getAttribute('#expand', 'aria-pressed'), 'false')
    await captured('lobby')
    if ([1440, 1920, 390, 320].includes(width)) {
      // Register the faults on a cold URL. A decoded image in Firefox's
      // memory cache can serve a repeat visit without a network request.
      if (width === 1440) {
        await p.route(
          /hall-on(-small)?\.webp/,
          (route) => route.fulfill({ contentType: 'image/webp', body: 'broken' }),
          { times: 1 },
        )
        await p.locator('#playlist button').nth(1).click()
        await p.waitForSelector('#retry:visible')
        const reload = p.waitForRequest(/hall-on(-small)?\.webp.*[&]retry=1/)
        await p.click('#retry')
        await reload
        await captured('hall')
        const field = /field-on(-small)?\.webp/
        const hold = Promise.withResolvers()
        await p.route(
          field,
          async (r) => {
            await hold.promise
            await r.continue()
          },
          { times: 1 },
        )
        const requested = p.waitForRequest(field)
        const answered = p.waitForResponse(field)
        await p.locator('#playlist button').last().click()
        await requested
        await p.locator('#playlist button').first().click()
        await captured('lobby')
        hold.resolve()
        await (await answered).finished()
        await p.waitForLoadState('networkidle')
        await captured('lobby')
      }
      const menuTop = () => p.locator('#playlist').evaluate((el) => el.getBoundingClientRect().top + scrollY)
      const start = await menuTop()
      let i = 0
      for (const id of ['lobby', 'hall', 'bath', 'pipes', 'relay', 'field']) {
        await p.locator('#playlist button').nth(i++).click()
        await captured(id)
        assert.ok(Math.abs((await menuTop()) - start) <= 1, 'Layout shift on ' + id)
        if (id === 'bath' || id === 'field') await shot('-' + id)
      }
      await p.goBack()
      await captured('relay')
      await p.reload()
      await captured('relay')
      assert.ok(!paths.some((path) => /session-|three-|\/light\/|\.mp4/.test(path)))
      await p.click('.play')
      await p.waitForSelector('#play')
    }
    assert.deepEqual(errors, [])
    await p.close()
  }
} finally {
  await b.close()
}
