import assert from 'node:assert/strict'
import { browser, local, monitor } from './browser.mjs'
const b = await browser()
const storeMap = /\/light\/(?:compact\/)?store\.webp(?:\?.*)?$/
try {
  const p = await b.newPage({ viewport: { width: 900, height: 515 } })
  const errors = monitor(p)
  await p.addInitScript(() => localStorage.setItem('deadair.settings', JSON.stringify({ quality: 1 })))
  let failed = 0
  await p.route(storeMap, async (request) => {
    if (!failed++) await request.fulfill({ status: 503, body: 'Try later' })
    else await request.continue()
  })
  await p.goto(local)
  await p.click('#play')
  await p.waitForSelector('#errorText')
  await p.click('[data-to=retry]')
  await p.waitForSelector('#hud:not([hidden])')
  assert.equal(failed, 2)
  await p.keyboard.down('w')
  await p.waitForFunction(
    () => document.querySelector('#usePrompt').textContent.includes('Open door'),
    null,
    { timeout: 45000 },
  )
  await p.keyboard.press('e')
  await p.waitForFunction(() => game.fallen)
  await p.keyboard.up('w')
  await p.waitForTimeout(181)
  const saved = await p.evaluate(() => {
    game.hunt.next = 800
    // Context loss is delivered asynchronously. Capture a stationary player.
    game.player.vx = game.player.vz = 0
    const state = [game.seed, game.player.x, game.player.z, game.current.key]
    window.loss = game.engine.gl.getContext().getExtension('WEBGL_lose_context')
    window.loss.loseContext()
    return state
  })
  await p.waitForSelector('#errorText')
  assert.ok(await p.locator('[data-to=retry]').isDisabled())
  await p.evaluate(() => window.loss.restoreContext())
  await p.waitForSelector('[data-to=retry]:enabled')
  await p.click('[data-to=retry]')
  await p.waitForSelector('#hud:not([hidden])')
  const restored = await p.evaluate(() => [game.seed, game.player.x, game.player.z, game.current.key])
  assert.deepEqual(restored, saved)
  await p.keyboard.press('f')
  await p.waitForTimeout(240)
  assert.equal(await p.evaluate(() => game.fx.torch), true)
  assert.equal(await p.evaluate(() => game.engine.gl.getContext().getError()), 0)
  const pixels = await p.evaluate(() => {
    const { gl, optics } = game.engine,
      target = optics.scene
    const c = gl.getContext()
    game.draw()
    gl.setRenderTarget(target)
    const data = new Float32Array(12 * 12 * 4)
    c.readPixels(target.width >> 1, target.height >> 1, 12, 12, c.RGBA, c.FLOAT, data)
    gl.setRenderTarget(null)
    return data.filter((_, i) => i % 4 !== 3).reduce((sum, v) => sum + Math.max(0, v), 0)
  })
  assert.ok(pixels > 1.1)
  assert.ok(await p.evaluate(() => game.engine.gl.info.render.triangles > 2000))
  console.log({ saved, restored, pixels })
  assert.deepEqual(
    errors.filter((e) => !/503|[Gg]raphics context lost|[Uu]navailable asset|CONTEXT_LOST_WEBGL/.test(e)),
    [],
  )
  await p.close()
  const q = await b.newPage()
  const other = monitor(q)
  let unblock
  const hold = new Promise((resolve) => {
    unblock = resolve
  })
  await q.route(storeMap, async (request) => {
    await hold
    await request.continue()
  })
  await q.goto(local)
  const download = q.waitForRequest(storeMap)
  await q.click('#play')
  await download
  await q.click('#cancelLoad')
  await q.waitForSelector('#play')
  unblock()
  await q.waitForTimeout(800)
  assert.ok(await q.locator('#play').isVisible())
  assert.ok(await q.locator('#hud').isHidden())
  await q.click('#play')
  await q.waitForSelector('#hud:not([hidden])')
  assert.equal(await q.evaluate(() => game.current.key), 'store')
  assert.deepEqual(other, [])
  console.log('Cancelled and restarted')
} finally {
  await b.close()
}
