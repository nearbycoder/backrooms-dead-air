// Compare the same lit room against 128 samples along every half-resolution
// view ray. The reference reuses all geometry, bloom, depth, AO and exposure.
import assert from 'node:assert/strict'
import { browser, local, monitor } from './browser.mjs'
const b = await browser()
try {
  const page = await b.newPage({ viewport: { width: 1662, height: 938 } })
  const errors = monitor(page)
  await page.goto(local + 'tests/lab.html?level=3&solo')
  await page.waitForFunction(() => window.labReady)
  const stats = await page.evaluate(async () => {
    const { g, fx, view } = window
    const { FullPass } = await import('/src/engine/optics.ts')
    const o = g.optics,
      gl = g.gl.getContext()
    const source = o.lighting.mat.fragmentShader
    const dense = source.replace(
      'vec4 air=lightingAt(uv,z,uScattered,4,vec2(.083,.028));',
      'vec4 air=scatter(uv,hash(gl_FragCoord.xy),uSteps);',
    )
    if (dense === source || !dense.includes('i<48;i++')) throw Error('Reference shader unavailable')
    const direct = new FullPass(dense, {})
    const reference = new FullPass(
      dense
        .replace('scatter(uv,hash(gl_FragCoord.xy),uSteps)', 'scatter(uv,hash(gl_FragCoord.xy),128)')
        .replace('i<48;i++', 'i<128;i++'),
      {},
    )
    direct.mat.uniforms = reference.mat.uniforms = o.lighting.mat.uniforms
    const read = (pass) => {
      pass.draw(g.gl, o.indirect)
      o.reconstruct.draw(g.gl, null)
      const data = new Uint8Array(g.width * g.height * 4)
      gl.readPixels(0, 0, g.width, g.height, gl.RGBA, gl.UNSIGNED_BYTE, data)
      return data
    }
    const measure = (a, b) => {
      let rms = 0,
        mean = 0,
        tail = 0,
        excess = 0,
        worst = 0
      for (let i = 0; i < a.length; i += 4) {
        const d = Math.max(
          Math.abs(a[i] - b[i]),
          Math.abs(a[i + 1] - b[i + 1]),
          Math.abs(a[i + 2] - b[i + 2]),
        )
        mean += d
        rms += d * d
        tail += Number(d > 8)
        excess += Number(d > 25)
        worst = Math.max(worst, d)
      }
      const n = a.length / 4
      return {
        mean: +(mean / n).toFixed(3),
        rms: +Math.sqrt(rms / n).toFixed(3),
        tail: +(tail / n).toFixed(5),
        excess,
        worst,
      }
    }
    const scenes = {}
    fx.film = 0
    for (const args of [
      ['threshold', -0.67, 8.15, 0.012, -0.027],
      ['store'],
      ['dry-hall', 2.122, 7.63, 0.923, -0.167, 1.6, true],
      ['deep-end', 2.2, 9.23, 0.34, -0.19, 1.66, true],
      ['lantern-bath'],
      ['wing-0584', 0.71, 9.23, 0.34, -0.19, 1.62, true],
    ]) {
      fx.exposureLock = false
      await view(...args)
      fx.dt = 0
      fx.exposureLock = true
      g.render(fx)
      const ideal = read(reference)
      scenes[args[0]] = { coarse: measure(ideal, read(o.lighting)), direct: measure(ideal, read(direct)) }
    }
    direct.dispose()
    reference.dispose()
    return scenes
  })
  console.log(JSON.stringify(stats))
  assert.deepEqual(errors, [])
  for (const { coarse, direct } of Object.values(stats)) {
    assert.ok(coarse.mean < 1.25)
    assert.ok(coarse.tail < 0.008)
    assert.ok(coarse.rms < direct.rms)
    assert.ok(coarse.excess < 60)
  }
} finally {
  await b.close()
}
