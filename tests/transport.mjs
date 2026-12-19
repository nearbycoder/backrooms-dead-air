// Remove one recorded quantity at a time without editing the GLSL. Compare
// actual displayed pixels with the camera, exposure and animation held fixed.
import { browser, local, monitor } from './browser.mjs'
import assert from 'node:assert/strict'
import sharp from 'sharp'

const substitutions = ['slope', 'proximity', 'lamps', 'unblocked', 'cube']
async function modify(id, plane) {
  const { data, info } = await sharp('public/light/' + id + '.webp')
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width, height } = info
  assert.equal(width, 2048)
  for (let y = 0; y < height - 16; y++) {
    const start = y * width * 4
    if (plane === 'slope') data.fill(128, start + 4096, start + 6144)
    if (plane === 'proximity') for (let x = 0; x < 512; x++) data[start + 2048 + 4 * x + 3] = 255
    if (plane === 'lamps' || plane === 'unblocked')
      for (let x = 0; x < 512; x++)
        data.writeUInt32LE(plane === 'unblocked' ? 0xffffffff : 0x80000000, start + 6144 + 4 * x)
  }
  for (let y = height - 16; y < height; y++) {
    const start = y * width * 4
    for (let x = 0; x < 96; x++) {
      if (plane === 'lamps' || plane === 'unblocked')
        data.writeUInt32LE(plane === 'unblocked' ? 0xffffffff : 0x80000000, start + (1152 + x) * 4)
      if (plane === 'cube')
        for (let c = 0; c < 3; c++)
          for (let group = 0; group < 2; group++) {
            const k = start + (group * 576 + x) * 4 + c
            let sum = 0
            for (let a = 0; a < 6; a++) sum += data[k + a * 384] ** 2
            for (let a = 0; a < 6; a++) data[k + a * 384] = Math.round(Math.sqrt(sum / 6))
          }
    }
  }
  return sharp(data, { raw: { width, height, channels: 4 } })
    .webp({ lossless: true, effort: 1 })
    .toBuffer()
}
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 1256, height: 706 } })
  const errors = monitor(p)
  await p.route('**/altered-bake/*', async (r) => {
    const [id, plane] = r.request().url().split('/').at(-1).split('.')
    const content = await modify(id, plane)
    await r.fulfill({ status: 200, body: content, contentType: 'image/webp' })
  })
  await p.goto(local + 'tests/lab.html?level=4&solo')
  await p.waitForFunction(() => window.labReady)
  const counts = await p.evaluate(async (substitutions) => {
    const { g, fx, view } = window
    const gl = g.gl.getContext()
    const draw = () => {
      g.render(fx)
      const rgba = new Uint8Array(4 * gl.drawingBufferWidth * gl.drawingBufferHeight)
      gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, rgba)
      return rgba
    }
    function compare(a, b) {
      let changed = 0,
        peak = 0,
        total = 0
      for (let i = 0; i < a.length; i += 4) {
        const delta = Math.max(
          Math.abs(a[i] - b[i]),
          Math.abs(a[i + 1] - b[i + 1]),
          Math.abs(a[i + 2] - b[i + 2]),
        )
        if (delta > 2) changed++
        peak = Math.max(peak, delta)
        total += delta
      }
      return { changed, peak, mean: +((total * 4) / a.length).toFixed(4) }
    }
    const results = {}
    for (const args of [
      ['threshold', 0.1, 6.18, -0.584, -0.173],
      ['store', -0.2, -10.09, -0.234, 0.01, 1.65],
      ['deep-end', 1.38, 3.77, -0.246, -0.53, 0.899],
    ]) {
      const id = args[0]
      fx.exposureLock = false
      fx.film = 0
      await view(...args)
      fx.dt = 0
      fx.exposureLock = true
      const plate = g.active,
        original = plate.data.map
      for (let j = 0; j < 4; j++) g.render(fx)
      const baseline = draw()
      const report = (results[id] = { stable: compare(baseline, draw()) })
      for (const mode of substitutions) {
        const blob = await fetch('/altered-bake/' + id + '.' + mode).then((r) => r.blob())
        const image = await createImageBitmap(blob, {
          premultiplyAlpha: 'none',
          colorSpaceConversion: 'none',
        })
        const tex = new original.constructor(image)
        tex.minFilter = tex.magFilter = original.magFilter
        tex.flipY = tex.generateMipmaps = false
        tex.needsUpdate = true
        plate.set({ uBake: tex })
        report[mode] = compare(baseline, draw())
        plate.set({ uBake: original })
        tex.dispose()
        image.close()
      }
      const compact = await fetch('/light/compact/' + id + '.webp').then((r) => r.blob())
      const image = await createImageBitmap(compact, {
        premultiplyAlpha: 'none',
        colorSpaceConversion: 'none',
      })
      if (image.width !== 1280) throw Error('Wrong compact layout')
      const light = new original.constructor(image)
      light.minFilter = light.magFilter = original.magFilter
      light.flipY = light.generateMipmaps = false
      light.needsUpdate = true
      plate.set({ uBake: light })
      report.compact = compare(baseline, draw())
      plate.set({ uBake: original })
      light.dispose()
      image.close()
      if (id === 'deep-end') {
        if (!plate.shader.uniforms.uWetField.value) throw Error('Water volume did not load')
        plate.set({ uWetField: false })
        report.water = compare(baseline, draw())
        plate.set({ uWetField: true })
      }
      report.restored = compare(baseline, draw())
    }
    if (gl.getError()) throw Error('WebGL error during comparison')
    return results
  }, substitutions)
  console.log(counts)
  assert.deepEqual(errors, [])
  for (const count of Object.values(counts)) {
    assert.ok(count.compact.mean < 2.2)
    assert.ok(count.stable.changed < 128 && count.restored.changed < 128)
  }
  assert.ok(counts.threshold.unblocked.changed > 250)
  assert.ok(counts.threshold.cube.changed > 900)
  assert.ok(counts.threshold.slope.changed > 15000)
  assert.ok(counts.threshold.proximity.changed > 15000)
  assert.ok(counts.store.lamps.changed > 250)
  assert.ok(counts['deep-end'].water.changed > 150000)
} finally {
  await b.close()
}
