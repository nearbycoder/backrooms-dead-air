// An accelerated run on the full client from the store to the ending.
// Drive the existing input axes and interaction button. No loading, warping
// or filling the inventory from the test. Run against a local dev build.
import { browser, monitor, local } from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const b = await browser()
try {
  const page = await b.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = monitor(page)
  const seed = Number(process.env.SEED ?? 3)
  const quality = Number(process.env.LEVEL ?? 0)
  await page.addInitScript(
    ([seed, quality]) => {
      localStorage.setItem('deadair.settings', JSON.stringify({ guide: true, audio: false, quality }))
      const rng = crypto.getRandomValues.bind(crypto)
      crypto.getRandomValues = (a) => {
        if (a instanceof Uint32Array && a.length === 1) {
          a[0] = seed
          return a
        }
        return rng(a)
      }
    },
    [seed, quality],
  )
  await page.goto(local)
  await page.click('#play')
  await page.waitForSelector('#hud:not([hidden])')
  const start = await page.evaluate(
    async (opts) => {
      cancelAnimationFrame(game.frameId)
      const { journey } = await import('/tests/pilot.mjs')
      window.advance = journey(game, opts)
      return [game.seed, game.current.key, game.tapes.size]
    },
    {
      bonus: !!process.env.BONUS,
      interval: Number(process.env.INTERVAL ?? 9),
      dt: Number(process.env.DT ?? 0.04),
    },
  )
  assert.deepEqual(start, [seed, 'store', 0])
  let last
  for (let i = 0; i < 240; i++) {
    last = await page.evaluate(() => advance(24))
    console.log(JSON.stringify(last))
    if (last.done || last.issue) break
  }
  fs.mkdirSync('.work/shots', { recursive: true })
  await page.screenshot({ path: '.work/shots/journey-' + seed + '.jpg', quality: 95 })
  assert.deepEqual(errors, [])
  assert.ok(last.won, JSON.stringify(last))
  assert.ok(last.tapes === 8 && last.called && last.dist > 100)
  if (process.env.BONUS) assert.equal(last.reels, 8)
} finally {
  await b.close()
}
