// An exposed standard controller in the second slot. Only the gamepad API
// is substituted. Menu events, input sampling, play, pause and reload run live.
import { browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } })
  const errors = monitor(p)
  await p.addInitScript(() => {
    const pad = (window.testPad = {
      index: 1,
      mapping: 'standard',
      connected: true,
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
      axes: [0, 0, 0, 0],
    })
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true,
      value: () => [null, pad.connected ? pad : null],
    })
    const frames = (n) =>
      new Promise((resolve) => {
        const tick = () => {
          if (!--n) resolve()
          else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      })
    window.push = async (button, hold = 4) => {
      pad.buttons[button].pressed = true
      await frames(hold)
      pad.buttons[button].pressed = false
      await frames(4)
      return document.activeElement.dataset.to || document.activeElement.id
    }
  })
  const press = (button) => p.evaluate((button) => push(button), button)
  await p.goto(local)
  await p.waitForSelector('#home:not([inert])')
  assert.equal(await press(12), 'sound')
  assert.equal(await press(12), 'settings')
  assert.equal(await press(0), 'quality')
  await press(15)
  assert.equal(await p.innerText('#gpuName'), 'Phone')
  await press(1)
  assert.equal(await p.locator('#modal').isVisible(), false)
  await press(9)
  await p.waitForSelector('#hud:not([hidden])')
  await p.evaluate(() => {
    testPad.axes[1] = -1
    testPad.buttons[7].pressed = true
  })
  await p.waitForSelector('#usePrompt:not([hidden])', { timeout: 25000 })
  await p.evaluate(() => {
    testPad.axes[1] = 0
    testPad.buttons[7].pressed = false
  })
  assert.match(await p.innerText('#usePrompt'), /A\s*Open door/i)
  await press(0)
  await p.waitForFunction(() => document.querySelector('#usePrompt').hidden)
  await p.evaluate(() => {
    testPad.axes[1] = -1
  })
  await p.waitForFunction(() => document.querySelector('#message').textContent.includes('static'))
  await p.evaluate(() => {
    testPad.axes[1] = 0
  })
  await press(3)
  assert.ok(await p.locator('#signal').isVisible())
  assert.equal(await p.evaluate(() => push(9, 13)), 'resume')
  assert.equal(await press(13), 'log')
  assert.equal(await press(13), 'guide')
  assert.equal(await press(13), 'settings')
  assert.equal(await press(0), 'quality')
  // The first input can block while the driver compiles a new variant.
  // Losing animation frames must not turn one tap into two.
  await p.evaluate(() => {
    document.querySelector('#quality').addEventListener(
      'input',
      () => {
        const end = performance.now() + 455
        while (performance.now() < end) {}
      },
      { once: true },
    )
  })
  for (const expected of ['Low', 'Balanced', 'High']) {
    await press(15)
    assert.equal(await p.innerText('#gpuName'), expected)
  }
  // A real hold can still reach the end of the scale.
  await p.evaluate(async () => {
    testPad.buttons[15].pressed = true
    const start = performance.now()
    while (document.querySelector('#gpuName').textContent !== 'Native' && performance.now() - start < 5000)
      await new Promise(requestAnimationFrame)
    testPad.buttons[15].pressed = false
    await new Promise(requestAnimationFrame)
  })
  assert.equal(await p.innerText('#gpuName'), 'Native')
  await press(14)
  await press(14)
  assert.equal(await p.innerText('#gpuName'), 'High')
  await p.screenshot({ path: '.work/shots/controller-gpu.jpg' })
  await press(1)
  await p.waitForSelector('[data-to=resume]')
  await press(9)
  await p.waitForFunction(() => !document.querySelector('#modal').open)
  await press(8)
  assert.equal(await p.textContent('#dialogTitle'), 'Tape log')
  await press(1)
  await p.waitForFunction(() => !document.querySelector('#modal').open)
  await p.evaluate(() => {
    testPad.connected = false
  })
  await p.waitForFunction(() => !document.body.classList.contains('using-pad'))
  await p.keyboard.press('p')
  await p.waitForSelector('[data-to=resume]')
  assert.deepEqual(errors, [])
  console.log(
    'Controller slot 2, held Start, stockroom door, radio, pause, GPU slider, log and keyboard handoff passed',
  )
} finally {
  await b.close()
}
