// Measure actual GPU work per pass. CPU submission time and vsync can conceal
// the cost of shadows, screen effects or overdraw at high resolutions.
import { browser, monitor, local } from './browser.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const width = Number(process.env.W || 3840),
  height = Number(process.env.H || 2160)
const level = process.env.LEVEL || 5
const runs = Number(process.env.BENCH || 44)
const scenes = {
  shop: ['store'],
  carousel: ['wing-0245', 0, 2.485, 0, -0.0873, 1.59],
  yellow: ['threshold', -0.67, 8.15, 0.012, -0.027],
  hall: ['dry-hall', 2.122, 7.63, 0.923, -0.167, 1.6, true],
  swim: ['deep-end', 2.2, 9.23, 0.34, -0.19, 1.66, true],
  pines: ['camp', 0.846, 27.981, 0.22, 0.039, 1.64, true],
  garage: ['wing-0361', -1, 10.8, 0.33, -0.1, 1.62, true],
}
const output = '.work/passes/' + (process.env.REPORT || 'run')
fs.mkdirSync(output, { recursive: true })
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width, height } })
  const errors = monitor(p)
  const connect = process.env.CONNECTED ? '&connected=' + Number(process.env.CONNECTED) : ''
  await p.goto(local + 'tests/lab.html?level=' + level + (process.env.SOLO ? '&solo' : connect))
  await p.waitForFunction(() => window.labReady)
  const available = await p.evaluate((shadows) => {
    window.g.fixtureShadows.enabled = shadows
    const { g } = window
    const renderer = g.gl,
      c = renderer.getContext()
    const ext = c.getExtension('EXT_disjoint_timer_query_webgl2')
    if (!ext) return false
    const render = renderer.render.bind(renderer)
    const pending = []
    let active = false,
      frame = 0
    window.clockGPU = (n) => {
      frame = n
    }
    window.recordGPU = (on) => {
      active = on
    }
    window.readTimers = () => {
      if (c.getParameter(ext.GPU_DISJOINT_EXT)) throw Error('GPU clock reset')
      if (pending.some(({ id }) => !c.getQueryParameter(id, c.QUERY_RESULT_AVAILABLE))) return
      const grouped = {}
      for (const { id, name, frame: index } of pending.splice(0)) {
        // Accumulate by frame. A mirror can have two planes and a depth
        // prepass. Taking one median across those different draws biases it.
        const cost = (grouped[name] ??= [])
        cost[index] = (cost[index] ?? 0) + c.getQueryParameter(id, c.QUERY_RESULT) * 1e-6
        c.deleteQuery(id)
      }
      return grouped
    }
    renderer.render = (scene, camera) => {
      if (!active) return render(scene, camera)
      const t = renderer.getRenderTarget()
      const fx = g.optics
      const name = !t
        ? 'composite'
        : t === fx.scene
          ? scene.overrideMaterial
            ? 'depth'
            : 'scene'
          : t === g.mirror || t === g.alternate
            ? 'reflection'
            : t === g.fixtureShadows.map
              ? 'fluorescent'
              : t === g.motion
                ? 'motion'
                : t === g.torchRT
                  ? 'torch'
                  : t === g.grid
                    ? 'bounce'
                    : t === fx.scattered
                      ? 'scattering'
                      : t === fx.indirect
                        ? 'effects'
                        : t === fx.bloom || t === fx.temp || t === fx.veil || t === fx.farTemp
                          ? 'glow'
                          : fx.adaptation.includes(t)
                            ? 'meter'
                            : 'other'
      const id = c.createQuery()
      c.beginQuery(ext.TIME_ELAPSED_EXT, id)
      render(scene, camera)
      c.endQuery(ext.TIME_ELAPSED_EXT)
      pending.push({ id, name, frame })
    }
    return true
  }, process.env.SHADOWS !== '0')
  if (!available) throw Error('GPU timer queries unavailable')
  const report = {}
  for (const key of (process.env.SCENES || 'shop,yellow,hall,swim,pines').split(',')) {
    const still = await p.evaluate(async (camera) => {
      const { g, fx, view } = window
      fx.film = 0
      await view(...camera)
      for (let i = 0; i < 6; i++) g.render(fx)
      return g.gl.domElement.toDataURL('image/png').split(',')[1]
    }, scenes[key])
    fs.writeFileSync(output + '/' + key + '.png', Buffer.from(still, 'base64'))
    await p.evaluate(async (runs) => {
      const { g, fx, decor } = window
      window.recordGPU(true)
      for (let i = 0; i < runs; i++) {
        await new Promise(requestAnimationFrame)
        fx.time += 0.0167
        g.camera.rotation.y += 0.001
        decor.forEach((d) => d.update(fx.time, false, false))
        window.clockGPU(i)
        g.render(fx)
      }
      window.recordGPU(false)
    }, runs)
    const readings = await (await p.waitForFunction(() => window.readTimers())).jsonValue()
    const result = {}
    let total = 0
    for (const [name, ms] of Object.entries(readings)) {
      const valid = ms.filter(Number.isFinite)
      assert.ok(valid.length, name + ' missing GPU timings')
      valid.sort((a, b) => a - b)
      const cost = (valid[Math.floor(valid.length / 2)] * valid.length) / runs
      total += cost
      result[name] = +cost.toFixed(3)
    }
    result.total = +total.toFixed(3)
    report[key] = result
    console.log(key, JSON.stringify(result))
    assert.deepEqual(errors, [])
  }
  fs.writeFileSync(output + '/times.json', JSON.stringify(report, null, 2))
} finally {
  await b.close()
}
