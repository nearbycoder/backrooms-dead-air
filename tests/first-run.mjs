// Follow the visible receiver to the first tape, leave and come back. This
// works on the public site with ordinary player input and no game internals.
import { byteColorBuffers, browser, monitor, local } from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
fs.mkdirSync('.work/shots', { recursive: true })
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } })
  const errors = monitor(p)
  if (process.env.BYTE) await p.addInitScript(byteColorBuffers)
  const photo = async (name) => p.screenshot({ path: '.work/shots/first-' + name + '.jpg', quality: 92 })
  await p.goto(local, { waitUntil: 'load' })
  await p.click('#play')
  await p.waitForSelector('#hud:not([hidden])', { timeout: 60000 })
  await p.keyboard.down('w')
  await p.waitForFunction(
    () => document.querySelector('#usePrompt').textContent.includes('Open door'),
    null,
    { timeout: 45000 },
  )
  await p.keyboard.press('e')
  await p.waitForFunction(() => document.querySelector('#message').textContent.includes('static'))
  await p.keyboard.press('r')
  // Keep the post to our left. Turn toward the noise once we're past it.
  const bearing = (threshold) => {
    const m = new DOMMatrix(getComputedStyle(document.querySelector('#bearing')).transform)
    return Math.atan2(m.b, m.a) * Math.sign(threshold) > Math.abs(threshold)
  }
  await p.waitForFunction(bearing, -0.94)
  await p.keyboard.up('w')
  await p.keyboard.down('ArrowLeft')
  await p.waitForFunction(bearing, 0.013)
  await p.keyboard.up('ArrowLeft')
  await p.keyboard.down('w')
  await p.waitForFunction(() => !document.querySelector('#usePrompt').hidden, null, { timeout: 10000 })
  await p.keyboard.up('w')
  console.log('First tape', await p.innerText('#usePrompt'), await p.innerText('#timer'))
  await photo('find')
  await p.keyboard.press('e')
  await p.waitForFunction(() => document.querySelector('#tally').textContent === '1 / 8')
  await p.keyboard.press('Tab')
  await p.locator('summary').filter({ hasText: 'Closing time' }).click()
  await p.click('[data-replay="tape-yellow"]')
  await p.waitForFunction(() => document.querySelector('video.tape')?.currentTime > 0.7)
  await photo('recording')
  await p.click('[data-to=resume]')
  await p.keyboard.press('p')
  await p.click('[data-to=quit]')
  await p.reload({ waitUntil: 'load' })
  await p.click('#play')
  await p.click('[data-to=continue]')
  await p.waitForSelector('#hud:not([hidden])', { timeout: 45000 })
  assert.equal(await p.innerText('#tally'), '1 / 8')
  assert.match(await p.innerText('#message'), /Recording resumed/)
  await photo('continue')
  assert.deepEqual(errors, [])
  console.log('Resumed at the first TV with one tape after a full reload')
} finally {
  await b.close()
}
