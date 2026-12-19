import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import sharp from 'sharp'
import { compressLighting, mobileVersion, mobileWidth } from '../tools/bake/compact'
const base = 'public/light/',
  folder = base + 'compact/'
const full: Record<string, { sha: string }> = JSON.parse(fs.readFileSync(base + 'index.json', 'utf8'))
const index: Record<string, string> = JSON.parse(fs.readFileSync(folder + 'index.json', 'utf8'))

test('all light maps have a current compact variant and fit the texture budget', async () => {
  const ids = Object.keys(full).sort()
  assert.deepEqual(Object.keys(index).sort(), ids)
  assert.deepEqual(
    fs
      .readdirSync(folder)
      .filter((name) => name.endsWith('.webp'))
      .map((s) => s.slice(0, -5))
      .sort(),
    ids,
  )
  let desktop = 0,
    mobile = 0
  for (const id of ids) {
    assert.equal(index[id], full[id].sha + mobileVersion, 'Run npm run bake:compact -- ' + id)
    const file = id + '.webp'
    const big = sharp(base + file),
      little = sharp(folder + file)
    const hero = await big.metadata(),
      alt = await little.metadata()
    assert.equal(alt.width, mobileWidth, id)
    assert.equal(alt.height, hero.height, id)
    mobile += fs.statSync(folder + file).size
    desktop += fs.statSync(base + file).size
    if (process.env.FULL_DECODE) await compare(id)
  }
  assert.ok(mobile < desktop * 0.73)
  console.log('Lighting transfers in bytes', { desktop, mobile })
})

async function compare(id: string) {
  const { data, info } = await sharp(base + id + '.webp')
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const pixels = await sharp(folder + id + '.webp')
    .ensureAlpha()
    .raw()
    .toBuffer()
  const h = info.height - 16
  assert.ok(compressLighting(data, h).equals(pixels), id + ' compact WebP does not match the source')
  return { data, pixels, h }
}

test('compact maps keep every probe and direct sunlight decision, and preserve color within one code value', async () => {
  for (const id of ['store', 'threshold', 'deep-end', 'court-4', 'wing-0116']) {
    const { data, pixels, h } = await compare(id)
    for (let y = 0; y < 16; y++) {
      const a = (y + h) * 2048 * 4,
        b = (y + h) * mobileWidth * 4
      assert.ok(data.subarray(a, a + 1248 * 4).equals(pixels.subarray(b, b + 1248 * 4)))
    }
    for (let y = 0; y < h; y++)
      for (let x = 0; x < 1024; x++) {
        const a = (y * 2048 + x) * 4,
          b = (y * mobileWidth + x) * 4
        for (let i = 0; i < 4; i++) {
          const error = Math.abs(data[a + i] - pixels[b + i])
          if (error > (i !== 3 ? 1 : x < 512 ? 0 : 4)) assert.fail(id + ' bad color at ' + [x, y, i])
        }
      }
  }
})
