// Photograph both approaches to every accepted floor plan. Read back the actual
// framebuffer so a broken WebP, an empty draw or a bad shader fails this audit.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { browser, monitor } from './browser.mjs'

const first = Number(process.env.FIRST ?? 0)
const end = Number(process.env.END ?? 2048)
const level = Number(process.env.LEVEL ?? 3)
const stride = Math.max(1, Number(process.env.STRIDE ?? 1))
const fixed = !!process.env.DOORWAYS
const port = fixed ? 5185 : 5184
const dir = (fixed ? '.work/atlas-' : '.work/lookouts-') + level
fs.mkdirSync(dir, { recursive: true })
const server = await createServer({
  server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null },
})
await server.listen()
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 480, height: 270 } })
  const errors = monitor(p)
  await p.goto('http://127.0.0.1:' + port + '/tests/lab.html?solo&level=' + level)
  await p.waitForFunction(() => window.labReady)
  await p.evaluate(async (fixed) => {
    window.cameras = fixed
      ? () => [1, -1].map((sign) => [0.48 * sign, 10.99 * sign, (sign < 0 ? Math.PI : 0) + 0.038, -0.014])
      : (await import('/tests/lookouts.ts')).lookouts
  }, fixed)
  const launch = Date.now()
  const report = []
  for (let n = first; n < end; n += stride) {
    const id = 'wing-' + String(n).padStart(4, '0')
    const data = await p.evaluate(async (id) => {
      const { g, fx, view } = window
      fx.film = 0.23
      const looks = []
      async function capture(camera, torch) {
        const metrics = await view(id, ...camera, 1.595, torch)
        const gl = g.gl.getContext()
        const result = new Uint8Array(g.width * g.height * 4)
        gl.readPixels(0, 0, g.width, g.height, gl.RGBA, gl.UNSIGNED_BYTE, result)
        let avg = 0,
          second = 0,
          black = 0,
          white = 0
        for (let i = 0; i < result.length; i += 4) {
          const y = 0.2126 * result[i] + 0.7152 * result[i + 1] + 0.0722 * result[i + 2]
          avg += y
          second += y * y
          if (y < 4) black++
          if (y > 250) white++
        }
        const pixels = result.length / 4
        avg /= pixels
        const sigma = Math.sqrt(Math.max(0, second / pixels - avg * avg))
        const jpeg = g.gl.domElement.toDataURL('image/jpeg', 0.89).split(',')[1]
        return { camera, avg, sigma, black: black / pixels, white: white / pixels, ...metrics, jpeg }
      }
      for (const camera of window.cameras(id)) {
        const unlit = await capture(camera, false)
        // A doorway into a service tunnel can face an unlit partition. The
        // player's flashlight must reveal its texture from the same position.
        if (unlit.avg < 10) unlit.lit = await capture(camera, true)
        looks.push(unlit)
      }
      return looks
    }, id)
    for (const [side, { jpeg, lit, ...metrics }] of data.entries()) {
      fs.writeFileSync(dir + '/' + id + '-' + side + '.jpg', Buffer.from(jpeg, 'base64'))
      if (lit) {
        const { jpeg, ...check } = lit
        fs.writeFileSync(dir + '/' + id + '-' + side + '-lit.jpg', Buffer.from(jpeg, 'base64'))
        metrics.lit = check
        assert.ok(lit.avg > metrics.avg + 2 && lit.avg < 254 && lit.sigma > 3, id + ' torch')
      }
      report.push({ id, side, ...metrics })
      if (metrics.avg < 10 || metrics.avg > 224 || metrics.sigma < 10)
        console.warn('Review', id, side, metrics)
      assert.ok(
        metrics.tri > 100 && metrics.avg > 1 && metrics.avg < 254 && (metrics.sigma > 1 || lit?.sigma > 3),
        id,
      )
    }
    if (errors.length) throw new Error(id + ' ' + errors.join('\n'))
    if ((n + 1) % 64 === 0 || n + stride >= end) {
      console.log('through', id, Math.round((Date.now() - launch) / 1000) + 's', data[0].memory)
      fs.writeFileSync(dir + '/report-' + first + '.json', JSON.stringify(report))
    }
  }
} finally {
  await b.close()
  await server.close()
}
