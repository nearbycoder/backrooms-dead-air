import assert from 'node:assert/strict'
import { preview } from 'vite'
import { browser, monitor } from './browser.mjs'
// Run against the production build. Include worker requests, which page
// resource timing alone misses. Set SITE to measure a public Pages build.
const site = process.env.SITE
const server = site
  ? undefined
  : await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })
const url = site ?? server.resolvedUrls.local[0]
const b = await browser()
try {
  for (const mobile of [true, false]) {
    const context = await b.newContext({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1660, height: 929 },
      isMobile: mobile,
      hasTouch: mobile,
      deviceScaleFactor: mobile ? 3 : 1,
    })
    let assets = []
    context.on('requestfinished', (req) => {
      if (!req.url().startsWith('http')) return
      const path = req.url().slice(url.length)
      assets.push(
        req.sizes().then(
          (s) => [path, s.responseBodySize],
          () => [path, 0],
        ),
      )
    })
    const p = await context.newPage()
    const errors = monitor(p)
    if (process.env.THROTTLE) {
      const devtools = await context.newCDPSession(p)
      await devtools.send('Network.enable')
      await devtools.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: 70,
        downloadThroughput: Number(process.env.THROTTLE) * 125000,
        uploadThroughput: 362500,
      })
    }
    const start = Date.now()
    await p.goto(url, { waitUntil: 'load' })
    await p.evaluate(() => document.fonts.ready)
    await p.waitForSelector('.thumb img')
    const landed = Date.now()
    await p.waitForTimeout(200)
    const sum = async (list) => (await Promise.all(list)).reduce((a, [, b]) => a + b, 0)
    const landing = await sum(assets)
    console.log({ mobile, landingMS: landed - start, requests: assets.length, landing })
    if (process.env.LIST) console.log(await Promise.all(assets))
    assert.ok(
      !(await Promise.all(assets)).some(([path]) => /^(light|materials|props|meshes)\/|\.mp4/.test(path)),
    )
    assets = []
    await p.locator('#play').click()
    const click = Date.now()
    await p.waitForSelector('#hud:not([hidden])', { timeout: 70000 })
    const playMS = Date.now() - click
    await p.waitForTimeout(200)
    const started = await sum(assets)
    const canvas = await p.locator('#world').evaluate((n) => [n.width, n.height])
    console.log({ mobile, playMS, requests: assets.length, started, canvas })
    if (process.env.LIST) console.log(await Promise.all(assets))
    assert.deepEqual(errors, [])
    assert.ok(!mobile || canvas[0] * canvas[1] <= 680000)
    await context.close()
  }
} finally {
  await b.close()
  await server?.close()
}
