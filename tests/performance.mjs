// Run against npm run dev. This uses real animation frames and the selected
// display refresh rate. It does not emulate the performance of a mobile GPU.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { browser, local, monitor } from './browser.mjs'
const width = Number(process.env.W || 1920),
  height = Number(process.env.H || 1080)
const steps = Number(process.env.BENCH || 144)
const levels = (process.env.LEVELS || '0,1,2,3,4,5').split(',').map(Number)
const hunters = ['listener', 'attendant', 'spool']
const scenes = {
  spill: ['wing-0678', -0.48, -10.99, Math.PI + 0.038, -0.014, 1.595, false],
  threshold: ['threshold', -0.67, 8.15, 0.012, -0.027, 1.59, false],
  dry: ['dry-hall', 2.122, 7.63, 0.698, -0.19, 1.6, true],
  hotel: ['court-4', 4.5, 10, 0.23, 0.38, 1.67, false],
  baths: ['deep-end', 2.2, 9.23, 0.34, -0.19, 1.66, true],
  trees: ['camp', 0.846, 27.981, 0.22, 0.039, 1.64, true],
  winter: ['last-train', -5.1, 23.67, 0.435, 0.16, 1.62, false],
  crop: ['farrow', -2.83, 19.56, 0.018, 0.047, 1.61, false],
  square: ['bell-square', 0.51, 28.806, 0.041, 0.064, 1.59, false],
  horizon: ['innings', 7.413, 30.12, 0.176, 0.384, 3.874, false],
  clouds: ['hollow-point', -3.648, 5.686, 0.206, 0.844, 1.62, false],
  coast: ['hollow-point', 5.32, 20.81, 0.26, 0.02, 1.6, false],
  market: ['store', undefined, undefined, undefined, undefined, 1.62, false],
}
const b = await browser()
try {
  const page = await b.newPage({
    viewport: { width, height },
    deviceScaleFactor: Number(process.env.DPR || 1),
  })
  const errors = monitor(page)
  const connect = process.env.CONNECTED ? '&connected=' + Number(process.env.CONNECTED) : ''
  await page.goto(local + 'tests/lab.html?level=' + levels[0] + connect, { waitUntil: 'load' })
  await page.waitForFunction(() => window.labReady, null, { timeout: 45000 })
  const renderer = await page.evaluate(() => {
    const gl = g.gl.getContext(),
      ext = gl.getExtension('WEBGL_debug_renderer_info')
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'Unknown'
  })
  console.log('GPU', renderer)
  const report = { renderer, steps, width, height, connected: process.env.CONNECTED, measurements: [] }
  for (const name of (process.env.SCENES || 'threshold,dry,hotel,baths').split(',')) {
    const hunter = hunters.includes(name) ? name : null
    const shot = hunter
      ? ['threshold', -0.65, 8.25, 0, hunter === 'spool' ? -0.32 : 0.07, 1.59, true]
      : scenes[name]
    assert.ok(shot, 'Unknown benchmark ' + name)
    await page.evaluate((args) => view(...args), shot)
    for (const level of levels) {
      const data = await page.evaluate(
        async ({ level, steps, hunter }) => {
          g.quality(level)
          const switchTime = performance.now()
          while (
            g.compact !== g.wantsCompact ||
            [...g.plates.values()].some((p) => p.compact !== g.wantsCompact)
          ) {
            if (performance.now() - switchTime > 14000) throw Error('Detail change did not complete')
            await new Promise(requestAnimationFrame)
          }
          const yaw = g.camera.rotation.y
          const x0 = g.camera.position.x
          let model, stance
          if (hunter) {
            const { Creature, idle } = await import('/src/engine/creature.ts')
            model = new Creature(hunter, decor.find((d) => d.plate === g.active).mobile)
            await model.ready
            model.attach(g.scene)
            stance = { ...idle, speed: 4.2, alert: 1 }
          }
          const t = []
          let prev = 0
          for (let i = -20; i < steps; i++) {
            const now = await new Promise(requestAnimationFrame)
            if (i >= 0) t.push(now - prev)
            prev = now
            fx.time += 0.0167
            g.camera.rotation.y = yaw + 0.222 * Math.sin((i / steps) * Math.PI * 2)
            g.camera.position.x = x0 + 0.551 * Math.cos((i / steps) * Math.PI * 2)
            for (const item of decor) item.update(fx.time, false, level === 0)
            if (model) {
              // Approach the flashlight from six metres, with the last
              // strides very close to the camera. Use the game walk cycle.
              const progress = Math.max(i, 0) / Math.max(steps - 1, 1)
              const travel = 4.86 * progress
              const sway = 0.116 * Math.sin(10 * progress)
              model.place(x0 + sway, 0, 2.25 + travel, -sway, 0)
              stance.time = 8 + i / 60
              stance.phase = travel * (hunter === 'spool' ? 3.98 : 2.87)
              model.pose(stance)
            }
            g.render(fx)
          }
          g.camera.position.x = x0
          g.camera.rotation.y = yaw
          model?.dispose()
          t.sort((a, b) => a - b)
          const round = (x) => Math.round(x * 10) / 10
          const stat = (q) => round(t[Math.min(t.length - 1, Math.floor(t.length * q))])
          return {
            level: g.q.name,
            width: g.width,
            height: g.height,
            median: stat(0.5),
            p95: stat(0.95),
            p99: stat(0.99),
            fps: round((1000 * t.length) / t.reduce((s, n) => s + n)),
            calls: g.gl.info.render.calls,
            triangles: g.gl.info.render.triangles,
            textures: g.gl.info.memory.textures,
            passageMaps: [...g.plates.values()].filter((p) => !!p.shader.uniforms.uReach.value).length,
            connected: [...g.plates.values()].filter((p) => !!p.passage).length,
            geometries: g.gl.info.memory.geometries,
            heapMiB: Math.round((performance.memory?.usedJSHeapSize || 0) / 1048576),
          }
        },
        { level, steps, hunter },
      )
      assert.ok(data.width > 100 && data.height > 100 && data.triangles > 500 && data.fps > 0)
      if (connect && name === 'spill') {
        assert.ok(data.connected >= 2)
        if (level >= 2) assert.ok(data.passageMaps > 0)
      }
      report.measurements.push({ name, ...data })
      console.log(
        name,
        data.level,
        data.width + 'x' + data.height,
        data.fps + 'fps',
        data.p95 + 'ms p95',
        data.calls + ' calls',
        data.triangles + ' triangles',
      )
      assert.equal(errors.length, 0)
    }
  }
  fs.mkdirSync('.work/logs', { recursive: true })
  fs.writeFileSync(
    '.work/logs/' + (process.env.REPORT || 'performance') + '.json',
    JSON.stringify(report, null, 2),
  )
} finally {
  await b.close()
}
