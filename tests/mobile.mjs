import { browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
fs.mkdirSync('.work/shots', { recursive: true })
const b = await browser()
try {
  const ctx = await b.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 3,
  })
  const p = await ctx.newPage()
  const errors = monitor(p)
  const photo = (name) =>
    p.screenshot({ path: '.work/shots/phone-' + name + '.jpg', quality: 91, scale: 'css' })
  const cdp = await ctx.newCDPSession(p)
  const touch = async (type, points) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], i) => ({ x, y, id: i + 1 })),
    })
  await p.goto(local)
  const tap = (selector) => p.locator(selector).tap()
  await tap('#settings')
  await p.locator('#quality').fill('0')
  await tap('#showStats')
  await photo('settings')
  await tap('[data-to=back]')
  await tap('#play')
  await p.waitForSelector('#hud:not([hidden])')
  await p.waitForSelector('#pad:not([hidden])')
  assert.equal(
    await p.evaluate(
      () => document.querySelector('canvas').width * document.querySelector('canvas').height <= 350000,
    ),
    true,
  )
  await photo('shop')
  await touch('touchStart', [[90, 674]])
  await touch('touchMove', [[90, 585]])
  await p.waitForFunction(
    () => document.querySelector('#usePrompt').textContent.includes('Open door'),
    null,
    { timeout: 45000 },
  )
  await touch('touchEnd', [])
  await tap('[data-pad=use]')
  await touch('touchStart', [[90, 674]])
  await touch('touchMove', [[90, 585]])
  await p.waitForFunction(() => document.querySelector('#message').textContent.includes('static'), null, {
    timeout: 48000,
  })
  await touch('touchEnd', [])
  await tap('[data-pad=signal]')
  await tap('[data-pad=torch]')
  await photo('record')
  await touch('touchStart', [
    [86, 611],
    [308, 284],
  ])
  await touch('touchMove', [
    [129, 609],
    [259, 399],
  ])
  await p.waitForTimeout(394)
  await touch('touchEnd', [])
  if (await p.evaluate(() => !!window.game?.player)) {
    const info = await p.evaluate(() => [
      game.player.x,
      game.player.pitch,
      game.player.yaw,
      game.player.torch,
      game.exploration.tracking,
    ])
    console.log('multitouch', info)
    assert.ok(info[0] > -0.56 && info[1] < -0.29 && info[2] > 0.141 && info[3] && info[4])
  }
  await tap('[data-pad=duck]')
  await tap('[data-pad=run]')
  await p.setViewportSize({ width: 844, height: 390 })
  await p.waitForTimeout(411)
  await photo('landscape')
  assert.ok(
    await p.evaluate(() => document.querySelector('canvas').width > document.querySelector('canvas').height),
  )
  await tap('[data-pad=log]')
  console.log(
    'log open',
    await p.evaluate(() => [
      document.querySelector('dialog').open,
      document.querySelector('#pad').hidden,
      document.querySelector('#content').textContent.slice(0, 60),
    ]),
  )
  await p.waitForSelector('dialog[open]')
  await photo('log')
  await tap('[data-to=tune]')
  await p.waitForSelector('#signal:not([hidden])')
  await p.waitForFunction(() => document.querySelector('#signal').textContent.includes('Reel'))
  await tap('#gamePause')
  await tap('[data-to=settings]')
  await p.locator('#quality').fill('2')
  await tap('[data-to=back]')
  await tap('[data-to=resume]')
  await p.waitForTimeout(875)
  await photo('balanced')
  console.log('balanced', await p.locator('#stats').textContent())
  await tap('#gamePause')
  await tap('[data-to=quit]')
  await tap('#play')
  await tap('[data-to=continue]')
  await p.waitForSelector('#hud:not([hidden])')
  await p.waitForFunction(() => document.querySelector('#signal').textContent.includes('Reel'))
  assert.equal(errors.length, 0)
  console.log('success')
} finally {
  await b.close()
}
