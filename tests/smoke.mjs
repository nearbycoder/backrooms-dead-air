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
  const storePrompt = await p.innerText('#message')
  console.log('started', storePrompt)
  assert.match(storePrompt, /STAFF ONLY/i)
  await shot('shop')
  await p.keyboard.down('KeyW')
  await p.waitForFunction(
    () => document.querySelector('#usePrompt').textContent.includes('Open door'),
    null,
    { timeout: 45000 },
  )
  await p.keyboard.press('e')
  await p.waitForFunction(() => document.querySelector('#message').textContent.includes('static'), null, {
    timeout: 18000,
  })
  await p.keyboard.up('KeyW')
  await p.waitForTimeout(330)
  await shot('fall')
  console.log('entered', await p.innerText('#message'))
  assert.equal(await p.innerText('#tally'), '0 / 8')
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
  const size = await p.locator('#world').evaluate((c) => [c.width, c.height])
  console.log('switched to Phone', size)
  assert.ok(size[0] * size[1] > 0 && size[0] * size[1] <= 350000)
  assert.equal(await p.locator('dialog[open]').count(), 0)
  assert.ok(await p.locator('#hud').isVisible())
  assert.equal(errors.length, 0, errors.join('\n'))
} finally {
  await b.close()
}
