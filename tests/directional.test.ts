import test from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { generate } from '../src/world/catalog'
import { layout } from '../src/world/room'

async function planes(id: string) {
  const { width, height, rects } = layout(generate(id))
  const { data, info } = await sharp('public/light/' + id + '.webp')
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  assert.equal(info.width, width * 4)
  assert.equal(info.height, height + 16)
  const pixel = (x: number, y: number, layer = 0) => 4 * (y * info.width + x + layer * width)
  return { data, height, rects, pixel }
}

test('transport, contact and fixture masks extend through the gutter on all sides of every chart', async () => {
  for (const id of ['threshold', 'store', 'deep-end', 'court-4']) {
    const { data, rects, pixel } = await planes(id)
    for (const { x, y, w, h } of rects) {
      for (let j = -1; j <= h; j++)
        for (let i = -1; i <= w; i++) {
          if (j >= 0 && i >= 0 && i < w && j < h) continue
          const u = x + Math.min(w - 1, Math.max(0, i)),
            v = y + Math.min(h - 1, Math.max(0, j))
          for (let k = 0; k < 4; k++) {
            const a = data.readUInt32LE(pixel(x + i, y + j, k)),
              b = data.readUInt32LE(pixel(u, v, k))
            if (a !== b) assert.fail(id + ' damaged atlas gutter ' + [x + i, y + j, k])
          }
        }
    }
  }
})

test('the yellow hall resolves near occluders, signed direct and diffuse gradients and shadowed fixtures', async () => {
  const { data, rects, pixel } = await planes('threshold')
  const minima = [255, 255, 255, 255, 255],
    maxima = [0, 0, 0, 0, 0]
  const masks = new Set<number>()
  for (const { x, y, w, h } of rects)
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const grad = pixel(i + x, j + y, 2)
        for (let k = 0; k < 5; k++) {
          const c = k === 4 ? data[pixel(i + x, j + y, 1) + 3] : data[grad + k]
          minima[k] = Math.min(minima[k], c)
          maxima[k] = Math.max(maxima[k], c)
        }
        const mask = data.readUInt32LE(pixel(i + x, j + y, 3))
        if (mask < 0x80000000) assert.fail('missing alpha sentinel')
        masks.add(mask & 0x7fffffff)
      }
  assert.ok(masks.has(0) && masks.size > 25)
  assert.ok(minima[4] >= 129 && minima[4] < 200 && maxima[4] === 255)
  for (let k = 0; k < 4; k++)
    assert.ok(minima[k] >= 52 && minima[k] < 121 && maxima[k] > 135 && maxima[k] <= 204)
})

test('all 1,536 probes retain six directions per light layer and distinguish overhead tubes from floor bounce', async () => {
  const { data, height, pixel } = await planes('threshold')
  const energy = Array(12).fill(0)
  const masks = new Set<number>()
  for (let z = 0; z < 16; z++)
    for (let y = 0; y < 6; y++)
      for (let x = 0; x < 16; x++) {
        for (let face = 0; face < 12; face++) {
          const k = pixel(x + 16 * (face * 6 + y), height + z)
          assert.equal(data[k + 3], 255)
          for (let c = 0; c < 3; c++) energy[face] += data[k + c] ** 2
        }
        const bits = data.readUInt32LE(pixel(x + 16 * (72 + y), height + z))
        assert.ok(bits >= 0x80000000)
        masks.add(bits & 0x7fffffff)
      }
  assert.ok(energy.every((v) => v > 0))
  assert.ok(energy[2] > energy[3] * 4)
  assert.ok(energy[9] > energy[8])
  assert.ok(masks.size > 10)
})
