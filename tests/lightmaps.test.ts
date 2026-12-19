import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import sharp from 'sharp'
import { catalog } from '../src/world/catalog'
import { builders } from '../src/world/outside/catalog'
import { swingMap, swings } from '../src/world/stockroom'
import { encodeSwing, swingInputs } from '../tools/bake/swing'
import { exportScene } from '../tools/bake/scene'

const folder = 'public/light/'
const ids = [...catalog, 'service-car', ...Object.keys(builders)].sort()
const manifest: Record<string, { samples: number; bounces: number; sha: string; swing?: string }> =
  JSON.parse(fs.readFileSync(folder + 'index.json', 'utf8'))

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

test('lighting matches the current geometry, tracer and all four planes of the shader atlas', async () => {
  const mismatched: string[] = []
  for (const [id, entry] of Object.entries(manifest)) {
    const scene = exportScene(id)
    if (entry.sha !== scene.sha || entry.samples < 768 || entry.bounces < 5) mismatched.push(id)
    const image = sharp(folder + id + '.webp')
    const info = await image.metadata()
    assert.equal(info.format, 'webp', id)
    assert.equal(info.width, scene.width * 4, id)
    assert.equal(info.height, scene.height + 16, id)
    if (process.env.FULL_DECODE) {
      const pixels = await image.ensureAlpha().raw().toBuffer()
      assert.equal(pixels.byteLength, scene.width * (scene.height + 16) * 16, id)
    }
  }
  assert.deepEqual(mismatched, [], 'Rebake with npm run bake -- ' + mismatched.join(' '))
})

const { step, header, block, columns } = swingMap
const pitch = block + 2
const frames = step * 2 + 1

test('the two sides of the staff door have current lighting at all 13 hinge positions', async () => {
  const idsWithDoors = ids.filter(swings)
  assert.deepEqual(idsWithDoors, ['store', 'threshold'])
  assert.deepEqual(
    fs.readdirSync(folder + 'hinge').sort(),
    idsWithDoors.map((id) => id + '.webp'),
  )
  assert.deepEqual(
    ids.filter((id) => !!manifest[id].swing),
    idsWithDoors,
  )
  for (const id of idsWithDoors) {
    const { hash, scenes } = swingInputs(id)
    assert.equal(manifest[id].swing, hash, 'Rebake door lighting for ' + id)
    const { width: w, height: h } = scenes[step]
    const {
      data,
      info: { width, height, channels },
    } = await sharp(folder + 'hinge/' + id + '.webp')
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    assert.equal(channels, 3)
    assert.equal(width, columns * pitch * frames)
    assert.ok(height <= 2048)
    let count = 0
    const changes = [new Set<number>(), new Set<number>()]
    for (let y = 0; y < (h * 2) / block; y++)
      for (let x = 0; x < w / block; x++) {
        const index = data.readUInt16LE((y * width + x) * 3)
        if (!index) continue
        assert.equal(index, ++count)
        const u = ((index - 1) % columns) * pitch * frames
        const v = header + Math.floor((index - 1) / columns) * pitch
        for (let n = 0; n < frames; n++) {
          for (let row = 0; row < pitch; row++) {
            const start = ((v + row) * width + u + n * pitch) * 3
            const pixels = data.subarray(start, start + pitch * 3)
            if (n === step)
              assert.ok(
                pixels.every((c) => c === 128),
                'the closed door should preserve the base bake',
              )
            else if (pixels.some((c) => Math.abs(c - 128) > 2)) changes[Number(y * block >= h)].add(n)
          }
        }
      }
    assert.ok(count > 0)
    assert.equal(height, header + Math.ceil(count / columns) * pitch)
    for (const affected of changes) {
      assert.equal(
        affected.size,
        frames - 1,
        'both direct and indirect light should change as the door swings',
      )
    }
  }
})

test('bilinear filtering reaches across lighting tiles and clamps at the atlas edge', () => {
  const w = block * 2,
    h = block
  const images = Array.from({ length: frames }, () => Buffer.alloc(w * h * 4, 94))
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) images[0][4 * (y * w + x)] += x + y + 3
  const { data, count, width } = encodeSwing(w, h, images)
  assert.equal(count, 2)
  for (let i = 0; i < count; i++)
    for (let y = 0; y < pitch; y++)
      for (let x = 0; x < pitch; x++) {
        const expectedX = Math.min(w - 1, Math.max(0, i * block + x - 1))
        const expectedY = Math.min(h - 1, Math.max(0, y - 1))
        const offset = 3 * ((header + y) * width + i * pitch * frames + x)
        assert.equal(data[offset], 128 + expectedX + expectedY + 3)
      }
})
