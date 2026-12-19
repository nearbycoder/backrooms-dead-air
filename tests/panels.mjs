// Integrate GGX over the actual rectangle using uniform-area quadrature.
// Compare the result with the linearly transformed cosines in the WebGL
// shader. Shading normal points along Z and the light faces the receiver.
import assert from 'node:assert/strict'
import { browser, local, monitor } from './browser.mjs'

function quadrature(rough, halfWidth, halfHeight, offset) {
  const a2 = rough ** 4
  const steps = 240
  let sum = 0
  for (let j = 0; j < steps; j++) {
    const y = ((2 * j + 1) / steps - 1) * halfHeight
    for (let i = 0; i < steps; i++) {
      const x = offset + ((2 * i + 1) / steps - 1) * halfWidth
      const d2 = x * x + y * y + 1
      const nl = 1 / Math.sqrt(d2)
      const nh2 = (1 + nl) / 2
      const gv = Math.sqrt(a2 + (1 - a2) * nl * nl)
      const d = a2 / (Math.PI * (1 + (a2 - 1) * nh2) ** 2)
      sum += (((d * nl) / (2 * (gv + nl))) * nl) / d2
    }
  }
  return (4 * halfWidth * halfHeight * sum) / (steps * steps)
}
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 720, height: 405 } })
  const errors = monitor(p)
  await p.goto(local + 'tests/lab.html?level=4&solo')
  await p.waitForFunction(() => window.labReady)
  const results = await p.evaluate(async () => {
    const { g, view } = window
    const { FullPass, target } = await import('/src/engine/optics.ts')
    await view('store')
    const rt = target(1, 1, false)
    const shader = g.active.shader
    const src = shader.fragmentShader
    const integral = src.slice(src.indexOf('mat3 panelBasis('), src.indexOf('vec3 finishResponse('))
    const sample = new FullPass(
      `
      precision highp sampler2DArray;
      uniform sampler2DArray uNormal;
      uniform float rough;
      uniform float angle;
      uniform float offset;
      uniform float quarter;
      uniform float w;
      uniform float h;
      out vec4 color;
      ${integral}
      void main(){
        vec3 n=vec3(0,0,1);
        vec3 v=vec3(sin(angle),0,cos(angle));
        mat3 m=panelBasis(n,v,v.z,rough);
        vec3 p=vec3(offset,0,1.);
        vec3 u=w*vec3(cos(quarter),sin(quarter),0);
        vec3 t=h*vec3(sin(quarter),-cos(quarter),0);
        float lobe=panelIntegral(m*p,m*u,m*t);
        ivec3 size=textureSize(uNormal,0);
        vec2 pt=vec2(sqrt(v.z),rough)*63.+.5;
        vec4 df=textureLod(uNormal,vec3(pt/vec2(size.xy),float(size.z-1)),0.);
        float amplitude=(256.*df.r+df.g)/257.;
        float q=round(lobe*amplitude*65535.);
        color=vec4(floor(q/256.),mod(q,256.),0.,255.)/255.;
      }
    `,
      {
        uNormal: shader.uniforms.uNormal.value,
        w: 0.37,
        h: 0.112,
        angle: 0,
        quarter: 0,
        rough: 0.28,
        offset: 0,
      },
    )
    const pixel = new Uint8Array(4)
    const read = (params) => {
      sample.set(params)
      sample.draw(g.gl, rt)
      g.gl.readRenderTargetPixels(rt, 0, 0, 1, 1, pixel)
      return (pixel[0] * 256 + pixel[1]) / 65535
    }
    const results = []
    for (const rough of [0.16, 0.25, 0.35, 0.48, 0.62, 0.8]) {
      const profile = [0, 0.12, 0.25, 0.37, 0.51, 0.72].map((offset) => read({ rough, offset }))
      const turn = read({ quarter: Math.PI / 2, offset: 0.25 })
      const across = read({ quarter: 0, offset: 0.25, w: 0.112, h: 0.37 })
      const oblique = read({ angle: Math.atan(0.51), offset: -0.51, w: 0.37, h: 0.112 })
      const wrongSide = read({ offset: 0.51 })
      read({ angle: 0 })
      results.push({ rough, profile, turn, across, oblique, wrongSide })
    }
    g.gl.setRenderTarget(null)
    sample.dispose()
    rt.dispose()
    return results
  })
  assert.deepEqual(errors, [])
  const out = []
  for (const { rough, profile, turn, across, oblique, wrongSide } of results) {
    const trueValues = [0, 0.12, 0.25, 0.37, 0.51, 0.72].map((d) => quadrature(rough, 0.37, 0.112, d))
    const max = Math.max(...trueValues.map((t, i) => Math.abs(t - profile[i])))
    out.push({ rough, center: profile[0], expected: trueValues[0], max, turn, across, oblique, wrongSide })
    assert.ok(profile.every((v, i) => !i || v <= profile[i - 1] + 0.0001))
    assert.ok(Math.abs(turn - across) < 0.0001 && turn < profile[2])
    assert.ok(oblique > wrongSide)
  }
  console.table(out)
  assert.ok(out.every((row) => row.max < 0.05))
} finally {
  await b.close()
}
