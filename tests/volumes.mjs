// Decode the same water and sky volumes in a worker and with workers
// blocked. Check all the voxels and measure the fallback's largest canvas.
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { browser, local, monitor } from './browser.mjs'

const files = ['water', 'sky'].flatMap((folder) =>
  readdirSync('public/' + folder)
    .filter((f) => f.endsWith('.webp'))
    .map((f) => folder + '/' + f),
)
const b = await browser()
try {
  const p = await b.newPage()
  const errors = monitor(p)
  await p.goto(local)
  const rows = await p.evaluate(async (paths) => {
    const { loadField } = await import('/src/engine/textures.ts')
    const draw = CanvasRenderingContext2D.prototype.getImageData
    const supported = window.Worker
    const result = []
    let peak = 0
    CanvasRenderingContext2D.prototype.getImageData = function (...args) {
      peak = Math.max(peak, this.canvas.width * this.canvas.height * 4)
      return draw.call(this, ...args)
    }
    try {
      for (const path of paths) {
        peak = 0
        window.Worker = supported
        const a = await loadField(path)
        const offscreen = peak === 0
        peak = 0
        window.Worker = class {
          constructor() {
            throw Error('Workers unavailable')
          }
        }
        const b = await loadField(path)
        const { data, width, height, depth } = a.image
        let different = 0
        for (let i = 0; i < data.length; i++) if (data[i] !== b.image.data[i]) different++
        result.push({ path, offscreen, peak, different, width, height, depth, bytes: data.length })
        a.dispose()
        b.dispose()
      }
    } finally {
      window.Worker = supported
      CanvasRenderingContext2D.prototype.getImageData = draw
    }
    return result
  }, files)
  console.table(rows)
  assert.deepEqual(errors, [])
  assert.equal(rows.length, 18)
  for (const row of rows) {
    assert.equal(row.different, 0, row.path)
    assert.ok(row.peak > 0 && row.peak <= 1024 * 1024)
    assert.ok(row.width === row.height && row.width >= 80 && row.depth >= 12)
    assert.equal(row.width * row.height * row.depth * 4, row.bytes)
    if (!process.env.ENGINE || process.env.ENGINE === 'chromium') assert.ok(row.offscreen, row.path)
  }
} finally {
  await b.close()
}
