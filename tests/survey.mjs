import { browser, monitor, local } from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
fs.mkdirSync('.work/shots', { recursive: true })
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = monitor(p)
  p.setDefaultTimeout(7000)
  await p.goto(local)
  await p.click('#play')
  await p.waitForSelector('#hud:not([hidden])')
  const total = await p.evaluate(async () => {
    const { identify } = await import('/src/world/atlas.ts')
    const { snapshot } = await import('/src/game/save.ts')
    const keys = new Set()
    const s = snapshot(game)
    s.seed = 54377
    for (let i = 0; i < 1200; i++) {
      const x = 5 + i,
        z = 20
      s.studied.push(x + ',' + z)
      const plan = identify(s.seed, x, z).name
      if (plan.startsWith('wing')) keys.add(plan)
    }
    Object.assign(s.player, { x: 0, z: 8, y: 0 })
    s.encountered = ['attendant', 'spool']
    s.studied.push('camp', '0,0')
    await game.begin(() => {}, s)
    game.action('log')
    return keys.size
  })
  assert.ok(total > 150 && total < 1200)
  assert.match(await p.textContent('#survey summary small'), new RegExp('^' + total + ' / 2,048$'))
  await p.locator('#field-notes summary').click()
  assert.match(await p.textContent('#field-notes'), /The Attendant/)
  assert.doesNotMatch(await p.textContent('#field-notes'), /The Listener/)
  await p.locator('#field-notes summary').click()
  await p.locator('#survey summary').click()
  await p.waitForSelector('.blueprint path:last-child')
  const number = () => p.textContent('#plan-number')
  const first = await number(),
    back = p.getByRole('button', { name: 'Previous plan' }),
    forward = p.getByRole('button', { name: 'Next plan' })
  await forward.click()
  assert.notEqual(await number(), first)
  await back.click()
  assert.equal(await number(), first)
  const items = await p.locator('#survey option:enabled').evaluateAll((els) => els.map((o) => o.value))
  for (const id of items) {
    await p.selectOption('#survey select', id)
    if (+id >= 0) {
      const n = parseInt((await number()).slice(-4)) - 1
      assert.equal(Math.floor(n / 256), Number(id))
    }
  }
  await p.selectOption('#survey select', '0')
  for (const width of [1440, 390, 320]) {
    await p.setViewportSize({ width, height: width === 320 ? 630 : 850 })
    await p.locator('.blueprint').scrollIntoViewIfNeeded()
    assert.ok(
      await p.evaluate(() => {
        const d = document.querySelector('dialog')
        return d.scrollWidth <= d.clientWidth + 1
      }),
    )
    const card = await p.locator('.blueprint svg').boundingBox()
    assert.ok(card.width > 190 && Math.abs(card.height - card.width) < 1)
    await p.screenshot({ path: '.work/shots/survey-' + width + '.jpg', quality: 92 })
  }
  console.log({ total, first, groups: items.length - 1 })
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
