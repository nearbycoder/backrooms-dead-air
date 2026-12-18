import { browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
fs.mkdirSync('.work/shots', { recursive: true })
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = monitor(p)
  const shot = async (name) => p.screenshot({ path: '.work/shots/' + name + '.jpg', quality: 91 })
  await p.goto(local, { waitUntil: 'networkidle' })
  await p.evaluate(() => document.fonts.ready)
  await shot('home')
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [768, 1024],
    [1280, 720],
  ]) {
    await p.setViewportSize({ width, height })
    await shot('home-' + width)
  }
  await p.getByRole('button', { name: 'Settings' }).click()
  await shot('settings')
  await p.keyboard.press('Escape')
  await p.locator('#play').click()
  await p.waitForSelector('#hud:not([hidden])', { timeout: 30000 })
  await p.waitForTimeout(530)
  console.log(
    'started',
    await p.evaluate(() => [
      !!document.pointerLockElement,
      window.game?.live,
      window.game?.paused,
      document.querySelector('#message').innerText,
    ]),
  )
  await shot('shop')
  await p.keyboard.down('KeyW')
  await p.waitForFunction(() => document.querySelector('#message').textContent.includes('static'), null, {
    timeout: 18000,
  })
  await p.keyboard.up('KeyW')
  await p.waitForTimeout(330)
  await shot('fall')
  console.log(
    'entered',
    await p.evaluate(() => [
      window.game?.player.x,
      window.game?.player.z,
      window.game?.current.room.id,
      window.game?.engine.gl.info.memory,
    ]),
  )
  await p.keyboard.press('KeyF')
  await p.waitForTimeout(340)
  await shot('after')
  await p.keyboard.press('KeyP')
  await p.waitForSelector('dialog[open]')
  await shot('pause')
  await p.getByRole('button', { name: 'Settings' }).click()
  await p.locator('#quality').fill('0')
  await p.getByRole('button', { name: 'Done' }).click()
  await p.getByRole('button', { name: 'Resume' }).click()
  await p.waitForTimeout(220)
  await shot('phone-setting')
  console.log(
    await p.evaluate(() => [
      window.game?.engine.level,
      window.game?.engine.width,
      window.game?.paused,
      document.title,
    ]),
  )
  assert.equal(errors.length, 0, errors.join('\n'))
} finally {
  await b.close()
}
