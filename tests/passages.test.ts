import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import sharp from 'sharp'
import { catalog, generate } from '../src/world/catalog'
import { apertureCount, apertureSlot } from '../src/world/apertures'
import { thresholdWalls } from '../src/world/gates'
import { swings } from '../src/world/stockroom'
import { turn, Q } from '../src/world/math'
import { outgoing, passageHash } from '../tools/bake/passages'

const root = 'public/light/',
  field = root + 'reach/'
const read = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'))
const index = read(field + 'index.json'),
  maps = read(root + 'index.json')
test('opening fields, chart addresses and directional energy agree with the base atlases', async () => {
  const table = fs.readFileSync('src/engine/data/reach.bin')
  assert.equal(table.length, 3 * catalog.length * apertureCount)
  const expected = []
  let totalSize = 0
  for (const [i, id] of catalog.entries()) {
    const r = generate(id)
    const start = 3 * i * apertureCount
    const rgb = table.subarray(start, start + 3 * apertureCount)
    if (swings(id))
      assert.ok(
        !r.models.some((m) => ['firline', 'pine', 'spruce'].includes(m.kind)),
        id + ' uses the foliage sampler',
      )
    if (!r.ports.length) {
      assert.ok(
        rgb.every((x) => !x),
        id,
      )
      continue
    }
    expected.push(id)
    assert.equal(index[id], passageHash(maps[id]), 'Run npm run bake:passages -- ' + id)
    const slots = new Set(r.ports.map((t) => apertureSlot(t.x, t.z)))
    assert.equal(slots.size, r.ports.length, id)
    for (let slot = 0; slot < apertureCount; slot++) {
      if (!slots.has(slot)) assert.equal(rgb.readUIntBE(3 * slot, 3), 0, id)
    }
    const name = field + id + '.webp'
    totalSize += fs.statSync(name).size
    const meta = await sharp(name).metadata()
    const base = sharp(root + id + '.webp')
    const h = (await base.metadata()).height! - 16
    assert.equal(meta.width, 512, id)
    assert.equal(meta.height, h, id)
    if (process.env.FULL_DECODE || i % 89 === 0 || id === 'wing-0678') {
      const data = await sharp(name).removeAlpha().raw().toBuffer()
      assert.equal(data.length, 512 * h * 3, id)
      let visible = 0
      for (let j = 0; j < data.length; j += 3) {
        if (data[j] < data[j + 1] || data[j] > 252 || data[j + 2] !== 0)
          assert.fail(id + ' incorrect transfer at ' + j)
        if (data[j]) visible++
      }
      assert.ok(visible > 40, id)
      const cube = await base.ensureAlpha().raw().toBuffer()
      assert.deepEqual(outgoing(r, cube, h), rgb, id)
    }
  }
  console.log(expected.length, 'doorway transfer fields', totalSize, 'bytes')
  assert.deepEqual(Object.keys(index), expected)
  assert.deepEqual(fs.readdirSync(field).sort(), [...expected.map((id) => id + '.webp'), 'index.json'].sort())
})

test('each open lane has a matching jamb after either room rotates', () => {
  const room = generate('wing-0678')
  // Compare ordinary rim-to-rim passages, away from unique multi-room halls.
  const lanes = (x: number, z: number, n: number, otherX: number, otherZ: number, seed: number) => {
    const doorways = thresholdWalls(seed, x, z, n, room)
    const slots = new Map<number, number>()
    for (const port of doorways.ports) {
      const [a, b] = turn(port.x, port.z, n * Q)
      if ((otherX - x) * a + (otherZ - z) * b < 11) continue
      slots.set(Math.round((otherX === x ? a : b) / 7.2), port.w)
    }
    return slots
  }
  let closed = 0,
    partial = 0,
    full = 0
  for (const [x, z, dx, dz] of [
    [8, 12, 0, 1],
    [7, 3, 1, 0],
    [-11, -15, -1, 0],
    [-45, 6, 0, -1],
  ]) {
    for (let seed = 2; seed < 42; seed++) {
      for (let n = 0; n < 4; n++) {
        const a = lanes(x, z, n, x + dx, z + dz, seed)
        const b = lanes(x + dx, z + dz, (n + seed) % 4, x, z, seed)
        assert.deepEqual(a, b)
        closed += 3 - a.size
        for (const width of a.values())
          if (width < 3) partial++
          else full++
      }
    }
  }
  assert.ok(closed > 0 && partial > 0 && full > 0)
})
