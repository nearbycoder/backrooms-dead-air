// Runs against dev, vite preview and the public Pages subpath. No debug hooks.
import { browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
fs.mkdirSync('.work/shots', { recursive: true })
const b = await browser()
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    const p = await b.newPage({ viewport: { width, height }, hasTouch: width < 600 })
    const errors = monitor(p)
    const loads = []
    p.on('request', (r) => loads.push(new URL(r.url()).pathname))
    await p.goto(local, { waitUntil: 'networkidle' })
    await p.evaluate(() => document.fonts.ready)
    await p.waitForSelector('#play')
    assert.ok(
      !loads.some(
        (url) =>
          url.endsWith('.mp4') ||
          url.includes('/light/') ||
          url.includes('/geometry/') ||
          url.includes('/lighting/'),
      ),
    )
    await p.click('#about')
    assert.equal(
      await p.getByRole('link', { name: 'Compare lighting in six scenes' }).getAttribute('href'),
      './lighting/',
    )
    await p.click('#closeModal')
    await p.waitForSelector('dialog', { state: 'hidden' })
    const landing = await p.evaluate(() =>
      performance.getEntriesByType('resource').reduce((a, r) => a + r.transferSize, 0),
    )
    for (let n = 1; n <= 5; n++) {
      await p.click('#next')
      await p.waitForFunction(
        (n) => document.querySelector('#viewNumber').textContent === '0' + (1 + (n % 5)),
        n,
      )
    }
    assert.equal(await p.locator('#scenes img').count(), 5)
    assert.ok(await p.evaluate(() => Array.from(document.images, (el) => el.naturalWidth > 0).every(Boolean)))
    await p.click('#trailer')
    await p.waitForFunction(() => document.querySelector('video')?.currentTime > 0.04)
    const facts = await p.evaluate(async () => {
      const el = document.querySelector('video')
      el.textTracks[0].mode = 'showing'
      el.currentTime = 21
      await new Promise((r) => el.addEventListener('seeked', r, { once: true }))
      return [el.videoWidth, el.videoHeight, el.duration, el.src]
    })
    await p.waitForFunction(() => document.querySelector('video').textTracks[0].activeCues?.length > 0)
    const captions = await p.evaluate(() => document.querySelector('video').textTracks[0].cues.length)
    assert.equal(facts[0], width > 960 ? 1920 : 960)
    assert.ok(Math.abs(facts[2] - 39.375) < 0.05)
    assert.ok(captions >= 15)
    console.log(width, { landing, facts, captions })
    await p.screenshot({ path: '.work/shots/trailer-' + width + '.jpg' })
    await p.click('#closeModal')
    await p.waitForSelector('dialog', { state: 'hidden' })
    assert.equal(await p.locator('video').count(), 0)
    await p.click('#settings')
    await p.locator('#quality').fill('0')
    await p.getByRole('button', { name: 'Done' }).click()
    await p.reload({ waitUntil: 'networkidle' })
    await p.click('#settings')
    assert.equal(await p.inputValue('#quality'), '0')
    assert.equal(errors.length, 0, errors.join('\n'))
    await p.close()
  }
} finally {
  await b.close()
}
