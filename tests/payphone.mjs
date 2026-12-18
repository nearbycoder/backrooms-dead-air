// Check actual calls from two phones on a fixed map. One is a short walk
// from the shop, and the other leads to a service elevator.
import { browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await browser()
try {
  const p = await b.newPage()
  const errors = monitor(p)
  const loads = []
  p.on('request', (r) => {
    if (r.url().includes('recordings/call-')) loads.push(r.url().split('/').at(-1))
  })
  await p.goto(local)
  await p.click('#play')
  await p.waitForSelector('#hud:not([hidden])')
  const ids = await p.evaluate(async () => {
    const g = game
    cancelAnimationFrame(g.frameId)
    const { calls, records } = await import('/src/game/tapes.ts')
    const { targetAt, beside } = await import('/src/game/records.ts')
    const { snapshot } = await import('/src/game/save.ts')
    const s = snapshot(g)
    s.seed = 1
    window.call = async (line, muted = false) => {
      const near = line === 'door',
        far = line === 'lift'
      const t = targetAt(s.seed, ...(near ? [0, -1] : [2, -2]), 'phone')
      if (!g.fallen || g.current.key !== t.section) {
        Object.assign(s.player, beside(t.point, 1.36), { yaw: t.point.a, pitch: -0.09 })
        await g.begin(() => {}, s)
        cancelAnimationFrame(g.frameId)
        g.tick(1 / 30)
      }
      if (g.exploration.nearby()?.kind !== 'phone') throw Error('Out of reach')
      g.tapes = new Set(near || far ? Object.keys(records) : line === 'first' ? [] : [line])
      g.prefs.narration = !muted
      g.sound.sync()
      g.action('use')
      const text = document.getElementById('subtitle').textContent
      if (text !== '“' + calls[line] + '”') throw Error('Incorrect reply ' + text)
      if ((near || far) && g.exploration.target.kind !== (near ? 'return' : 'lift'))
        throw Error('Wrong way home')
    }
    return ['first', ...Object.keys(records), 'lift', 'door']
  })
  assert.equal(loads.length, 0)
  await p.evaluate(() => call('first', true))
  assert.equal(loads.length, 0)
  for (const id of ids) {
    await p.evaluate((id) => call(id), id)
    await p.waitForFunction(() => game.sound.recording, null, { timeout: 6000 })
    const { seconds, until, peak } = await p.evaluate(() => {
      const g = game,
        buffer = g.sound.recording.buffer
      const data = buffer.getChannelData(0)
      let peak = 0
      for (const sample of data) peak = Math.max(peak, Math.abs(sample))
      return { seconds: buffer.duration, until: g.captionEnd - g.time, peak }
    })
    assert.equal(loads.at(-1), 'call-' + id + '.mp3')
    assert.ok(seconds > 2.8 && seconds < 7 && until >= seconds && until <= seconds + 0.8)
    assert.ok(peak > 0.15 && peak < 1)
  }
  assert.equal(loads.length, 11)
  await p.evaluate(() => game.pause())
  assert.equal(await p.evaluate(() => !!game.sound.recording), false)
  assert.deepEqual(errors, [])
  console.log('Verified', loads.length, 'calls, directions, captions, mute and pause')
} finally {
  await b.close()
}
