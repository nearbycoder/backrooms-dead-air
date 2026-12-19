import test from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { condensate, irradiance } from '../tools/bake/clouds'
import { weather } from '../src/world/outside/climate'

test('cloud density wraps in both ground directions and tapers to clear air above and below', () => {
  let nonzero = 0
  for (let i = 0; i < 1100; i++) {
    const point = (i * 0.618033) % 1,
      z = (i * 0.45432) % 1,
      y = ((i * 79) % 173) / 173
    const sample = (a: number, b: number, t = y) => condensate(a, t, b, 1 + (i % 8), 0.237)
    const v = sample(point, z)
    assert.ok(v >= 0 && v <= 1)
    if (v) nonzero++
    assert.equal(sample(point, z, 0), 0)
    assert.equal(sample(point, z, 1), 0)
    assert.ok(Math.abs(v - sample(point - 1, z)) < 1e-10)
    assert.ok(Math.abs(v - sample(point, z + 1)) < 1e-10)
  }
  assert.ok(nonzero > 50 && nonzero < 750, nonzero + ' occupied')
})

test('a uniform bank obeys exponential extinction along the sun ray and to the zenith', () => {
  const n = 8,
    height = 12,
    density = 0.43
  const rho = new Float32Array(n * n * height).fill(density)
  const [, direct, indirect] = irradiance(rho, [3, 4, 0], n, height)
  for (let i = 0; i < rho.length; i++) {
    const distance = (height - 0.5 - Math.floor(i / (n * n))) / height
    const vertical = distance * 8.3 * density
    assert.ok(Math.abs(direct[i] - Math.exp(-vertical * 1.25)) < 1e-6)
    assert.ok(Math.abs(indirect[i] - Math.exp(-vertical * 0.66)) < 1e-6)
  }
})

test('the sun sees the opposite edge through the periodic boundary', () => {
  const n = 8,
    h = 4
  const rho = new Float32Array(n * n * h)
  rho[n * n] = 1
  const [, east, sky] = irradiance(rho, [1, (0.133 * n) / h, 0], n, h)
  assert.ok(east[n - 1] < 0.001)
  assert.equal(east[0], 1)
  assert.equal(sky[n - 1], 1)
  assert.ok(sky[0] < 0.35)
})

test('each destination ships two nonempty volumes with consistent cloud cover', async () => {
  for (const id of Object.keys(weather)) {
    const means = []
    for (const small of [false, true]) {
      const file = 'public/sky/' + id + (small ? '-small' : '') + '.webp'
      const size = small ? 128 : 256,
        slices = small ? 12 : 24
      const { data, info } = await sharp(file).greyscale().raw().toBuffer({ resolveWithObject: true })
      assert.equal(info.width, 3 * size)
      assert.equal(info.height, size * slices)
      assert.equal(data.length, 3 * size * size * slices)
      const sum = [0, 0, 0]
      for (let i = 0; i < data.length; i++) sum[Math.floor(i / size) % 3] += data[i]
      const avg = sum.map((x) => x / (255 * size * size * slices))
      for (const v of avg) assert.ok(v > 0.01 && v < 0.98, id + ' ' + v)
      means.push(avg)
    }
    for (let i = 0; i < 3; i++) assert.ok(Math.abs(means[0][i] - means[1][i]) < 0.008)
  }
})
