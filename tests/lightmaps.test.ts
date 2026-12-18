import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import sharp from 'sharp'
import { catalog } from '../src/world/catalog'
import { builders } from '../src/world/outside/catalog'
import { exportScene } from '../tools/bake/scene'

const folder = 'public/light/'
const ids = [...catalog,'service-car', ...Object.keys(builders)].sort()
const manifest: Record<string, { samples: number; bounces: number; sha: string }> = JSON.parse(
  fs.readFileSync(folder + 'index.json', 'utf8'),
)

test('every indoor and outdoor space has a lighting bake and no orphaned images ship', () => {
  assert.deepEqual(Object.keys(manifest).sort(), ids)
  assert.deepEqual(
    fs
      .readdirSync(folder)
      .filter((f) => f.endsWith('.webp'))
      .map((f) => f.slice(0, -5))
      .sort(),
    ids,
  )
})

test('lighting matches the current geometry, tracer and both halves of the shader atlas', async () => {
  const mismatched: string[] = []
  for (const [id, entry] of Object.entries(manifest)) {
    const scene = exportScene(id)
    if (entry.sha !== scene.sha || entry.samples < 768 || entry.bounces < 5) mismatched.push(id)
    const image = sharp(folder + id + '.webp')
    const info = await image.metadata()
    assert.equal(info.format, 'webp', id)
    assert.equal(info.width, scene.width, id)
    assert.equal(info.height, scene.height * 2, id)
    if (process.env.FULL_DECODE) {
      const pixels = await image.ensureAlpha().raw().toBuffer()
      assert.equal(pixels.byteLength, scene.width * scene.height * 8, id)
    }
  }
  assert.deepEqual(mismatched, [], 'Rebake with npm run bake -- ' + mismatched.join(' '))
})
