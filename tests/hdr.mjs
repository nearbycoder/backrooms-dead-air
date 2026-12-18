import { browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } })
  const errors = monitor(p)
  // Exercise the half-float presentation path even on an SDR test display.
  await p.addInitScript(() => {
    const original = window.matchMedia.bind(window)
    window.matchMedia = (q) => (q === '(dynamic-range: high)' ? original('(min-width: 1px)') : original(q))
  })
  await p.goto(local + 'tests/lab.html?level=2&solo')
  await p.waitForFunction(() => window.labReady)
  const values = await p.evaluate(async () => {
    const { g, fx } = window
    await view('store')
    const a = await navigator.gpu?.requestAdapter()
    if (!a) return null
    const d = g.display
    await d.enable(true, () => {})
    if (!d.ready) throw Error('HDR setup failed')
    g.render(fx)
    const gpu = d.device
    const read = gpu.createBuffer({
      size: 960 * 540 * 8,
      usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
    })
    const encoder = gpu.createCommandEncoder()
    encoder.copyTextureToBuffer(
      { texture: d.ctx.getCurrentTexture() },
      { buffer: read, bytesPerRow: 960 * 8 },
      [960, 540],
    )
    gpu.queue.submit([encoder.finish()])
    await read.mapAsync(GPUMapMode.READ)
    const pixels = new Uint16Array(read.getMappedRange())
    // Positive IEEE754 half floats have a monotonically increasing encoding.
    let bright = 0,
      standard = 0,
      black = 0
    for (let i = 0; i < pixels.length; i += 4) {
      const red = pixels[i]
      if (red > 0x3c00) bright++
      else if (red > 0x2400) standard++
      else black++
    }
    read.unmap()
    read.destroy()
    const info = {
      adapter: a.info.vendor,
      mode: d.ctx.getConfiguration().toneMapping.mode,
      bright,
      standard,
      black,
    }
    await d.enable(false, () => {})
    g.render(fx)
    return { ...info, returnedToSDR: !d.ready && !d.canvas.isConnected }
  })
  console.log(values)
  if (values) {
    assert.equal(values.mode, 'extended')
    assert.ok(values.bright > 1000 && values.standard > 50000 && values.returnedToSDR)
  } else if (process.env.VULKAN) assert.fail('WebGPU adapter unavailable')
  assert.equal(errors.length, 0)
} finally {
  await b.close()
}
