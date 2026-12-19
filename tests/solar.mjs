// Compare shadow width for a receiver right behind an occluder and a
// receiver farther below it, then verify actual shop and pool framebuffers.
import assert from 'node:assert/strict'
import { browser, local, monitor } from './browser.mjs'
const b = await browser()
try {
  const page = await b.newPage({ viewport: { width: 1088, height: 612 } })
  const errors = monitor(page)
  await page.goto(local + 'tests/lab.html?level=5')
  await page.waitForFunction(() => window.labReady)
  const report = await page.evaluate(async () => {
    const { view, g, fx } = window
    const { FullPass, target } = await import('/src/engine/optics.ts')
    await view('store')
    const { gl } = g
    const src = g.active.shader.fragmentShader
    const taps = src.slice(src.indexOf('vec2 planeSlope('), src.indexOf('// Four slabs per row.'))
    const pattern = target(128, 128, false),
      line = target(512, 1, false)
    const cast = new FullPass(
      `
      in vec2 vUv;out vec4 color;uniform float edge;
      void main(){color=vec4(vec3(mix(.2,.97,step(edge,vUv.x))),1.);}
      `,
      { edge: 0.5 },
    )
    const filter = new FullPass(
      `
      uniform float uLevel;uniform float uPass;uniform float height;
      uniform sampler2D caster;
      in vec2 vUv;out vec4 color;
      ${taps}
      void main(){
         mat4 projection=mat4(1.);
         projection[2].z=.0833333333;
         vec3 clip=vec3((vUv.x-.5)*.125,0.,height*2.-1.);
         float f=solarVisibility(caster,clip,0.,vec2(0.),projection);
         color=vec4(vec3(f),1.);
      }`,
      { caster: pattern.texture, uLevel: 5, uPass: 0, uSunRadius: 0.0047, height: 0 },
    )
    const sample = (height) => {
      filter.set({ height })
      filter.draw(gl, line)
      const buf = new Uint8Array(512 * 4)
      gl.readRenderTargetPixels(line, 0, 0, 512, 1, buf)
      const profile = Array.from({ length: 512 }, (_, i) => buf[i * 4])
      return {
        min: Math.min(...profile),
        max: Math.max(...profile),
        width: profile.filter((v) => v > 16 && v < 239).length,
        dip: Math.max(...profile.slice(1).map((v, i) => profile[i] - v)),
        mean: profile.reduce((a, b) => a + b) / profile.length,
      }
    }
    cast.draw(gl, pattern)
    const near = sample(0.225),
      mid = sample(0.446),
      far = sample(0.835)
    filter.set({ uSunRadius: 0 })
    const hard = sample(0.835)
    gl.setRenderTarget(null)
    for (const v of [pattern, line, cast, filter]) v.dispose()
    const views = []
    for (const [name, ...args] of [['store'], ['dry-hall', 2.122, 7.63, 0.923, -0.167, 1.6], ['threshold']]) {
      fx.film = 0
      fx.exposureLock = false
      await view(name, ...args)
      fx.exposureLock = true
      fx.dt = 0
      const ctx = gl.getContext()
      const frame = (angle) => {
        for (const p of g.plates.values()) p.set({ uSunRadius: angle })
        g.render(fx)
        const data = new Uint8Array(g.width * g.height * 4)
        ctx.readPixels(0, 0, g.width, g.height, ctx.RGBA, ctx.UNSIGNED_BYTE, data)
        return data
      }
      for (let i = 0; i < 4; i++) frame(0.0047)
      const a = frame(0.0047),
        b = frame(0),
        c = frame(0.0047)
      let changes = 0,
        repeat = 0
      for (let i = 0; i < a.length; i += 4) {
        if (Math.abs(a[i] - b[i]) > 3) changes++
        if (Math.abs(a[i] - c[i]) > 2) repeat++
      }
      views.push({ name, changes, repeat })
    }
    return { near, mid, far, hard, views }
  })
  console.log(report)
  assert.deepEqual(errors, [])
  const { near, mid, far, hard, views } = report
  for (const edge of [near, mid, far]) {
    assert.equal(edge.min, 0)
    assert.equal(edge.max, 255)
    assert.ok(Math.abs(edge.mean - 127.5) < 1.5)
    assert.ok(edge.dip <= 2)
  }
  assert.deepEqual(hard, near)
  assert.ok(near.width < mid.width && mid.width < far.width)
  for (const v of views) {
    if (v.name === 'threshold') assert.equal(v.changes, 0)
    else assert.ok(v.changes > 200)
    assert.equal(v.repeat, 0)
  }
} finally {
  await b.close()
}
