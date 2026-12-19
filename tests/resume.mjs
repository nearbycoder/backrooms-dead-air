import { byteColorBuffers, browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = monitor(p)
  if (process.env.BYTE) await p.addInitScript(byteColorBuffers)
  await p.goto(local)
  await p.click('#play')
  const ready = () => p.waitForSelector('#hud:not([hidden])')
  await ready()
  const seed = await p.evaluate(async () => {
    const g = game
    cancelAnimationFrame(g.frameId)
    await g.stream.enter(0, 8)
    g.player.reset(false)
    g.fallen = true
    g.action('signal')
    g.player.pitch = -1.39
    g.tick(1 / 60)
    g.draw()
    g.action('chalk')
    g.action('torch')
    g.hunt.spawn('listener', { x: 0, y: 0, z: 2.1 }, true)
    g.tapes.add('yellow')
    g.reels.add('hotel')
    g.exploration.pairs.set('0,2', '46,28')
    g.pause()
    return g.seed
  })
  await p.getByRole('button', { name: 'Save and return to menu' }).click()
  await p.reload()
  await p.click('#play')
  await p.waitForSelector('[data-to=continue]')
  await p.screenshot({ path: '.work/shots/resume.jpg' })
  await p.click('[data-to=continue]')
  await ready()
  const state = await p.evaluate(() => {
    const g = game
    cancelAnimationFrame(g.frameId)
    return [
      g.seed,
      g.current.key,
      g.hunt.hunter?.mode,
      g.player.torch,
      g.exploration.visibleMarks.size,
      g.tapes.size,
      g.reels.size,
      g.exploration.pairs.size,
      g.exploration.tracking,
    ]
  })
  console.log('restored', state)
  assert.deepEqual(state, [seed, '0,0', 'perched', true, 1, 1, 1, 1, true])
  await p.evaluate(() => game.finish(false))
  assert.equal(await p.evaluate(() => localStorage.getItem('deadair.run.1')), null)
  await p.click('[data-to=quit]')
  await p.click('#play')
  await ready()
  const fresh = await p.evaluate(
    (old) => [
      game.current.key,
      game.seed !== old,
      game.tapes.size,
      game.reels.size,
      game.hunt.hunter === undefined,
    ],
    seed,
  )
  assert.deepEqual(fresh, ['store', true, 0, 0, true])
  assert.equal(errors.length, 0)
  console.log('success')
} finally {
  await b.close()
}
