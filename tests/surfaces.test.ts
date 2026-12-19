import test from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { LAYERS } from '../src/world/surfaces'

test('only the full scanned normal maps have displacement in their alpha channel', async () => {
  assert.equal(LAYERS.indexOf('tuft'), 16)
  for (const [name, k] of LAYERS.map((layer, k) => [layer, k] as const)) {
    for (const compact of [false, true]) {
      const src = 'public/materials/' + (compact ? 'compact/' : '') + name
      const dim = compact ? 256 : 512
      const diffuse = await sharp(src + '.webp').metadata()
      assert.deepEqual([diffuse.width, diffuse.height], [2 * dim, 2 * dim])
      const image = sharp(src + '-n.webp')
      const { width, height, hasAlpha } = await image.metadata()
      assert.deepEqual([width, height, hasAlpha], [dim, dim, !compact && k < 16])
      if (hasAlpha) {
        const data = await image.extractChannel(3).raw().toBuffer()
        const levels = new Set(data)
        assert.ok(Math.min(...levels) >= 95 && levels.size >= 6)
        for (const v of levels) assert.equal((v - 95) % 8, 0)
      }
    }
  }
})

test('both water volumes conserve incident energy and animate through their wrap point', async () => {
  for (const [file, n, frames] of [
    ['field', 144, 72],
    ['small', 80, 40],
  ] as const) {
    const { data, info } = await sharp('public/water/' + file + '.webp')
      .greyscale()
      .raw()
      .toBuffer({ resolveWithObject: true })
    assert.deepEqual([info.width, info.height, info.channels], [3 * n, n * frames, 1])
    const deltas: number[] = []
    for (let t = 0; t < frames; t++) {
      let integral = 0,
        change = 0,
        peak = 0,
        slope = 0
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const i = x + 3 * n * (y + n * t)
          const next = x + 3 * n * (y + n * ((t + 1) % frames))
          const energy = (data[i + 2 * n] / 84) ** 2
          integral += energy
          peak = Math.max(peak, energy)
          slope += Math.abs(data[i] - 128) + Math.abs(data[i + n] - 128)
          change += Math.abs(data[i + 2 * n] - data[next + 2 * n])
        }
      assert.ok(Math.abs(integral / (n * n) - 1) < 0.035)
      assert.ok(peak > 2.1 && slope / (n * n) > 25)
      deltas.push(change / (n * n))
    }
    assert.ok(Math.min(...deltas) > 3.8)
    assert.ok(Math.max(...deltas) / Math.min(...deltas) < 1.76)
  }
})
