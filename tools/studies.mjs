import { createServer } from 'vite'
import { browser, monitor } from '../tests/browser.mjs'
import { atDoor } from '../tests/at-door.mjs'
import fs from 'node:fs'
import sharp from 'sharp'
// Use the actual Native renderer. Hold the camera, animation, exposure
// and white balance while toggling one lighting feature per pair.
const scenes = {
  lobby: ['bounce', 'threshold', -0.3, 4.72, -0.616, 0.056, 1.5, false],
  hall: ['volume', 'dry-hall', 2.122, 7.63, 0.923, -0.167, 1.61],
  bath: ['glass', 'lantern-bath', -1.49, 6.89, -0.14, 0.065, 1.281],
  pipes: ['torch', 'steamworks', -0.67, 7.45, 0.152, -0.052, 1.61, true],
  relay: ['mirror', 'relay'],
  field: ['gate', 'innings', -0.29, 2.7, 0.15, -0.25],
}
const out = 'public/lighting/frames/'
fs.mkdirSync(out, { recursive: true })
const server = await createServer({
  server: { host: '127.0.0.1', port: 5183, hmr: false, watch: null },
  logLevel: 'error',
})
await server.listen()
const local = server.resolvedUrls.local[0]
const b = await browser()
try {
  const page = await b.newPage({ viewport: { width: 1920, height: 1080 } })
  const errors = monitor(page)
  let mode
  for (const [name, [part, ...args]] of Object.entries(scenes)) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(name)) continue
    const gate = part === 'gate'
    if (mode !== gate) {
      await page.goto(gate ? local : local + 'tests/lab.html?level=5')
      if (gate) {
        await page.click('#play')
        await page.waitForSelector('#hud:not([hidden])')
      } else await page.waitForFunction(() => window.labReady)
      mode = gate
    }
    if (gate) await atDoor(page, args[0], 5, 3.2)
    const pair = await page.evaluate(
      async ({ part, args, gate }) => {
        const e = gate ? game.engine : g
        const effect = gate ? game.fx : fx
        effect.film = 0
        effect.bounce = true
        effect.exposureLock = false
        effect.dt = 0.8
        const render = () => (gate ? game.draw() : e.render(effect))
        if (gate) {
          await game.crossings.view.dest.skyReady
          const door = game.current.door
          const { turn } = await import('/src/world/math.ts')
          const [dx, dz] = turn(args[1], args[2], door.a)
          Object.assign(game.player, {
            x: door.x + dx,
            z: door.z + dz,
            yaw: door.a + args[3],
            pitch: args[4],
            torch: false,
          })
          game.time = 14.5
          Object.assign(effect, {
            torch: false,
            pressure: 0,
            time: game.time,
            flicker: 1,
            film: 0,
            brightness: 0.975,
          })
          game.player.apply(e.camera, game.time, game.prefs)
        } else await window.view(...args)
        effect.dt = 0.99
        effect.time = 2.753
        for (let i = 0; i < 8; i++) render()
        effect.dt = 0
        effect.exposureLock = true
        const save = () => {
          render()
          return e.canvas.toDataURL('image/png').split(',')[1]
        }
        const on = save()
        const { volume, mirror } = e.q
        const plate = e.active
        const radius = plate.shader.uniforms.uGlass.value.z
        const pane = plate.sunPane.clone()
        if (part === 'gate') {
          e.active.exitBeam = undefined
          e.active.shader.uniforms.uExitRay.value.w = 0
        } else if (part === 'bounce') effect.bounce = false
        else if (part === 'torch') effect.torch = false
        else if (part === 'glass') {
          plate.shader.uniforms.uGlass.value.z = 0
          plate.sunPane.elements[15] = 0
        } else if (part === 'volume') e.q.volume = 0
        else if (part === 'mirror') e.q.mirror = 0
        const off = save()
        e.q.volume = volume
        e.q.mirror = mirror
        plate.shader.uniforms.uGlass.value.z = radius
        plate.sunPane.copy(pane)
        return { off, on }
      },
      { part, args, gate },
    )
    for (const side of ['off', 'on']) {
      const source = Buffer.from(pair[side], 'base64')
      const stem = out + name + '-' + side
      await sharp(source)
        .webp({ quality: 93, effort: 5 })
        .toFile(stem + '.webp')
      await sharp(source)
        .resize(960)
        .webp({ quality: 91, effort: 5 })
        .toFile(stem + '-small.webp')
      if (side === 'on')
        await sharp(source)
          .resize(224)
          .webp({ quality: 85, effort: 5 })
          .toFile(out + name + '-mini.webp')
    }
    console.log(name)
    if (errors.length) throw Error(errors.join(', '))
  }
} finally {
  await b.close()
  await server.close()
}
