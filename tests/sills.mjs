// Compare the last view through a portal with the first view on the other
// side. The camera, velocity and held flashlight cross the same plane.
import { browser, monitor, local } from './browser.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const b = await browser()
fs.mkdirSync('.work/shots', { recursive: true })
try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } })
  const errors = monitor(p)
  await p.goto(local)
  await p.click('#play')
  await p.waitForSelector('#hud:not([hidden])')
  const sites = process.argv.slice(2)
  if (!sites.length)
    sites.push(
      ...(await p.evaluate(async () =>
        Object.keys((await import('/src/world/outside/catalog.ts')).builders),
      )),
    )
  const limits = []
  for (const name of sites) {
    await p.evaluate(
      async ({ name, level }) => {
        const g = game
        const { snapshot } = await import('/src/game/save.ts')
        const { doorAt } = await import('/src/world/outside/destinations.ts')
        const { beside } = await import('/src/game/records.ts')
        const s = snapshot(g)
        let d
        for (let seed = 1; seed < 10000; seed++) {
          d = doorAt(seed, 1, 0)
          if (d?.id === name) {
            s.seed = seed
            break
          }
        }
        if (d?.id !== name) throw Error('Missing doorway')
        Object.assign(s, { time: 12, elapsed: 3, outside: undefined, tracking: false, enemy: undefined })
        Object.assign(s.player, beside(d, 1.7), { yaw: d.a, pitch: -0.042, torch: false })
        Object.assign(g.prefs, { quality: level, film: 0, bob: 0 })
        await g.begin(() => {}, s)
      },
      { name, level: Number(process.env.LEVEL ?? 3) },
    )
    await p.waitForFunction(() => game.crossings.view?.frames > 1)
    await p.evaluate(() => cancelAnimationFrame(game.frameId))
    const result = await p.evaluate(async () => {
      const g = game,
        e = g.engine,
        p = g.player
      const { sill, relative } = await import('/src/world/outside/destinations.ts')
      const { turn } = await import('/src/world/math.ts')
      const data = []
      const ctx = e.gl.getContext()
      const frame = () => {
        p.apply(e.camera, g.time, g.prefs)
        g.draw()
        const pixels = new Uint8Array(e.width * e.height * 4)
        ctx.readPixels(0, 0, e.width, e.height, ctx.RGBA, ctx.UNSIGNED_BYTE, pixels)
        return pixels
      }
      const photo = () => e.canvas.toDataURL('image/jpeg', 0.92).split(',')[1]
      const source = g.engine.active
      Object.assign(g.fx, { time: g.time, dt: 0, film: 0, exposureLock: true, pressure: 0 })
      for (const torch of [false, true])
        for (const inward of [false, true]) {
          const door = g.current.door,
            to = g.crossings.view.link
          const [x, z] = turn(0.249, sill + 0.00008, door.a)
          const [vx, vz] = turn(0.13, -4.27, door.a)
          Object.assign(p, {
            x: door.x + x,
            z: door.z + z,
            yaw: door.a + (inward ? -0.16 : 0.21),
            pitch: -0.11,
            torch,
            vx,
            vz,
          })
          g.fx.torch = torch
          for (let n = 0; n < 3; n++) frame()
          const a = frame(),
            before = photo()
          const [px, pz] = turn(0, -0.00016, door.a)
          const { x: ox, z: oz } = p
          p.x += px
          p.z += pz
          g.crossings.check(ox, oz)
          if (g.fx.fade || g.fx.glitch || !!g.world.outside === inward || p.torch !== torch)
            throw Error('Crossing interrupted')
          const [dx, dz] = relative(to, p.x, p.z)
          const [sx, sz] = turn(p.vx, p.vz, -to.a)
          const error = Math.max(
            Math.abs(dx + 0.249),
            Math.abs(dz - sill - 0.00008),
            Math.abs(sx + 0.13),
            Math.abs(sz - 4.27),
          )
          const b = frame(),
            after = photo()
          let sum = 0,
            big = 0
          for (let i = 0; i < a.length; i += 4) {
            const value =
              Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])
            sum += value
            if (value > 96) big++
          }
          data.push({
            torch,
            inward,
            before,
            after,
            error,
            mean: (sum * 4) / (3 * a.length),
            fraction: (big * 4) / a.length,
          })
        }
      if (e.active !== source) throw Error('Lost original active room')
      return data
    })
    for (const [i, v] of result.entries()) {
      const file = '.work/shots/sill-' + name + '-' + i
      for (const k of ['before', 'after'])
        fs.writeFileSync(file + '-' + k + '.jpg', Buffer.from(v[k], 'base64'))
      console.log(name, i, 'mean', v.mean.toFixed(3), 'outliers %', (100 * v.fraction).toFixed(2))
      assert.ok(v.error < 1e-8)
      if (v.mean > 14 || v.fraction > 0.168) limits.push([name, i, v.mean, v.fraction])
    }
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(limits, [])
} finally {
  await b.close()
}
