// Compare the output after exposure and tone mapping on the same driver.
// Only the two floating-point color attachment extensions are withheld.
import { browser, local, monitor, byteColorBuffers } from './browser.mjs'
import assert from 'node:assert/strict'
import sharp from 'sharp'

const levels = (process.env.LEVELS || '0,2').split(',').map(Number)
const viewport = { width: Number(process.env.W || 1024), height: Number(process.env.H || 576) }
const scenes = [
  ['store'],
  ['threshold', -0.67, 7.45, 0.152, -0.052],
  ['deep-end', 2.2, 9.23, 0.34, -0.19, 1.66, true],
  ['dry-hall', 2.122, 7.63, 0.923, -0.167, 1.61],
  ['rupture', 0.01, 8.5, 0.18, 0.004, 1.61],
  ['camp', 0.846, 27.981, 0.22, 0.039, 1.64, true],
  ['lantern-bath', -0.633, 7.88, 0, -0.125, 1.48],
]
async function capture(b, bytes, level) {
  const p = await b.newPage({ viewport })
  try {
    const errors = monitor(p)
    if (bytes) await p.addInitScript(byteColorBuffers)
    await p.goto(local + 'tests/lab.html?solo&level=' + level)
    await p.waitForFunction(() => window.labReady)
    const result = []
    for (const scene of scenes) {
      const image = await p.evaluate(async (args) => {
        const { g, fx, view } = window
        fx.film = 0
        await view(...args)
        fx.dt = 1
        for (let n = 0; n < 10; n++) g.render(fx)
        const gl = g.gl.getContext()
        if (gl.getError() !== gl.NO_ERROR) throw Error('Invalid framebuffer for ' + args[0])
        return g.gl.domElement.toDataURL().split(',')[1]
      }, scene)
      result.push(await sharp(Buffer.from(image, 'base64')).removeAlpha().raw().toBuffer())
    }
    const gpu = await p.evaluate(() => {
      const { g } = window,
        gl = g.gl.getContext()
      const textures = new Set([
        gl.SAMPLER_2D,
        gl.SAMPLER_2D_ARRAY,
        gl.SAMPLER_CUBE,
        gl.SAMPLER_3D,
        gl.SAMPLER_2D_SHADOW,
      ])
      let units = 0
      for (const { program } of g.gl.info.programs) {
        let count = 0
        for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
          const u = gl.getActiveUniform(program, i)
          if (textures.has(u.type)) count += u.size
        }
        units = Math.max(units, count)
      }
      return { float: g.hdr, units }
    })
    assert.ok(gpu.units > 0 && gpu.units <= 16, JSON.stringify(gpu))
    if (bytes) assert.equal(gpu.float, false)
    assert.deepEqual(errors, [])
    return { images: result, ...gpu }
  } finally {
    await p.close()
  }
}
function compare(ref, limited) {
  assert.equal(ref.length, limited.length)
  let delta = 0,
    light = 0,
    white = 0,
    missing = 0,
    black = 0,
    clipped = 0
  const luma = (rgb, k) => 0.2126 * rgb[k] + 0.7152 * rgb[k + 1] + 0.0722 * rgb[k + 2]
  for (let i = 0; i < ref.length; i += 3) {
    const a = luma(ref, i),
      b = luma(limited, i)
    delta += Math.abs(a - b)
    light += b - a
    if (a > 220) white++
    if (a > 220 && b < 175) missing++
    if (a < 6) black++
    if (a >= 16 && b < 6) clipped++
  }
  const n = ref.length / 3
  return { error: +(delta / n).toFixed(3), shift: +(light / n).toFixed(3), white, missing, black, clipped }
}
const b = await browser()
try {
  for (const level of levels) {
    const full = await capture(b, false, level)
    const low = await capture(b, true, level)
    const results = scenes.map(([name], i) => ({ name, ...compare(full.images[i], low.images[i]) }))
    console.log({ level, referenceFloat: full.float, samplers: Math.max(full.units, low.units) })
    console.table(results)
    for (const row of results) {
      assert.ok(Math.abs(row.shift) < 2 && row.error < 3, JSON.stringify(row))
      assert.ok(row.clipped < 400 && row.missing < Math.max(100, row.white * 0.04), JSON.stringify(row))
    }
  }
} finally {
  await b.close()
}
