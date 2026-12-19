import assert from 'node:assert/strict'
import { browser, local, monitor } from './browser.mjs'

const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 864, height: 486 } })
  const errors = monitor(p)
  const requests = []
  await p.route(/\/light\/(?:compact\/)?canopy\.webp(?:\?.*)?$/, async (r) => {
    requests.push(Date.now())
    if (requests.length <= 2) return r.fulfill({ status: 503, body: 'Try again' })
    return r.continue()
  })
  await p.goto(local)
  await p.click('#play')
  await p.waitForSelector('#hud:not([hidden])')
  await p.evaluate(async () => {
    const { snapshot } = await import('/src/game/save.ts')
    const state = snapshot(game)
    Object.assign(state, { seed: 74, time: 5, elapsed: 4 })
    Object.assign(state.player, { x: 11.43, y: 0, z: 0, yaw: -Math.PI / 2, pitch: 0 })
    await game.begin(() => {}, state)
    window.steps = 0
    game.sound.foot = () => {
      window.steps++
    }
    game.hunt.next = 80
  })
  await p.keyboard.down('w')
  await p.waitForFunction(() => game.stream.waiting > 0.51)
  const snap = () =>
    p.evaluate(() => [
      game.current.key,
      game.player.dist,
      game.player.stride,
      game.elapsed,
      window.steps,
      game.player.x,
      game.player.y,
    ])
  const before = await snap()
  assert.equal(before[0], '0,0')
  assert.ok(before[5] < 12)
  assert.match(await p.textContent('#message'), /Loading the next room/)
  await p.waitForTimeout(749)
  const after = await snap()
  assert.deepEqual(after, before)
  await p.waitForFunction(() => game.player.x > 12.75, null, { timeout: 9000 })
  await p.keyboard.up('w')
  const arrived = await snap()
  assert.equal(arrived[0], '1,0')
  assert.ok(arrived[1] > after[1] && arrived[4] > after[4])
  assert.equal(requests.length, 3)
  const intervals = requests.slice(1).map((n, i) => n - requests[i])
  assert.ok(intervals[0] >= 875 && intervals[1] >= 1770)
  assert.deepEqual(
    errors.filter((e) => !/status of 503/.test(e)),
    [],
  )
  console.log({ before, after, arrived, intervals })
} finally {
  await b.close()
}
