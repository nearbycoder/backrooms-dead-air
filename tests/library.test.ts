import { packFor } from '../src/engine/models'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import fs from 'node:fs'
import { catalog, generate } from '../src/world/catalog'
import { builders, buildDestination } from '../src/world/outside/catalog'
import { decode, finishes } from '../src/engine/models'
import { populate } from '../src/engine/props'
import { Floorplans, floorprint } from '../tools/floorprints'
import { wings, planAt, districts, perDistrict } from '../src/world/annex/library'
import { structure } from '../src/world/annex/plans'
import salts from '../src/world/annex/variants.json'
import signs from '../src/world/signage.json'
import points from '../src/world/points.json'
import library from '../public/geometry/library.json'
import { bathsAt, landmarkAt } from '../src/world/sites'
import { passages } from '../src/world/gates'

test('every mesh decodes, has a distinct shape and uses valid indices and materials', () => {
  const shapes = new Set<string>()
  let total = 0
  for (const [kind, info] of Object.entries(library)) {
    const variants = []
    let size = 0
    while (variants.length < info.count) {
      const page = packFor(kind, variants.length)
      const data = fs.readFileSync('public/geometry/' + page.file)
      size += data.byteLength
      const chunk = gunzipSync(data)
      const pack = decode(new DataView(chunk.buffer, chunk.byteOffset, chunk.byteLength), page.size)
      for (const [i, m] of pack.entries()) {
        assert.equal(packFor(kind, variants.length).index, i)
        variants.push(m)
      }
    }
    assert.equal(size, info.bytes)
    assert.equal(variants.length, info.count, kind)
    let faces = 0
    for (const { data, n, v, i, ic } of variants) {
      assert.ok(ic > 0 && ic % 3 === 0 && n > 2, kind)
      const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength)
      const coords = Buffer.alloc(n * 6)
      for (let j = 0; j < n; j++) {
        const off = v + j * 9
        assert.ok(data.getUint8(off + 8) < finishes.length, kind)
        bytes.copy(coords, j * 6, off, off + 6)
      }
      for (let j = 0; j < ic; j++)
        if (data.getUint16(i + j * 2, true) >= n) throw Error(kind + ' has an invalid triangle')
      const sha = createHash('sha256')
        .update(coords)
        .update(bytes.subarray(i, i + ic * 2))
        .digest('hex')
      assert.ok(!shapes.has(sha), 'duplicate geometry in ' + kind)
      shapes.add(sha)
      total++
      faces += ic / 3
    }
    assert.equal(faces, info.triangles, kind)
  }
  assert.equal(shapes.size, total)
  assert.equal(total, 4096)
  assert.equal(Object.keys(library).length, 64)
})

test('room props, signs and interaction coordinates all ship in the catalog', () => {
  const labels = new Set(signs),
    numbers = signs.filter((s) => /^\d+$/.test(s))
  const used = new Set<string>()
  assert.ok(numbers.length <= 144 && labels.size - numbers.length <= 135)
  for (const id of catalog) {
    const r = generate(id)
    for (const f of r.rects)
      if (f.sign && !f.sign.startsWith('box:')) assert.ok(labels.has(f.sign), id + ' missing ' + f.sign)
    if (r.tapes.length) {
      const lamp = r.tapeLight
      assert.equal(r.tapes.length, 1, id)
      assert.ok(lamp, id)
      assert.ok(r.lamps.indexOf(lamp) >= 0 && r.lamps.indexOf(lamp) < 31, id + ' missing tape light mask')
      assert.equal(r.models.filter((m) => m.station === 'tape').length, 1, id)
      assert.ok(!r.rects.some((f) => f.m.style === 17), id + ' shares a sampler with the theater projector')
    }
    const indexed = (points as Record<string, number[][]>)[id]
    const actual = [r.tapes, r.phones, r.lifts, r.reels].map((items) => {
      const p = items[0]
      return p ? [p.x, p.z, p.y, p.a].map((n) => Number(n.toFixed(5))) : []
    })
    assert.deepEqual(indexed, actual, id)
    const allModels = [...r.models, ...(r.installation?.moving.flatMap((m) => m.body.models) ?? [])]
    for (const m of populate(allModels, 116)) {
      assert.ok(Object.hasOwn(library, m.kind), id + ' missing ' + m.kind)
      assert.ok(
        Number.isInteger(m.variant) && m.variant >= 0 && m.variant < 64,
        id + ' invalid mesh ' + m.kind,
      )
      used.add(m.kind)
    }
  }
  for (const id of Object.keys(builders)) {
    for (const m of buildDestination(id).models) used.add(m.kind)
  }
  assert.deepEqual([...used].sort(), Object.keys(library).sort())
})

test('2,048 plans pass clearance masks and coarse structural comparisons across all eight symmetries', () => {
  assert.equal(salts.length, wings.length)
  const seen = new Floorplans()
  for (const [index, salt] of salts.entries()) {
    const b = structure(index, salt)
    const f = floorprint(b.r)
    assert.equal(f.id, wings[index])
    assert.equal(seen.compare(f), undefined, f.id)
    seen.accept(f)
  }
  assert.equal(seen.coarse.size, 2048)
})
test('every 16 by 16 region and each 256-section line cycles through all designs of its district', () => {
  for (const zone of districts)
    for (const seed of [2, 75, 67891, 4123187723]) {
      const set = new Set()
      for (let i = -16; i < 0; i++) for (let j = 16; j < 32; j++) set.add(planAt(seed, i, j, zone))
      assert.equal(set.size, perDistrict, zone)
      for (const vertical of [true, false]) {
        set.clear()
        for (let n = -179; n < 77; n++) set.add(planAt(seed, vertical ? 3 : n, vertical ? n : -145, zone))
        assert.equal(set.size, perDistrict, zone)
      }
    }
})

test('the old baths have a continuous passage into the new baths and a joined yard', () => {
  for (let seed = 0; seed < 500; seed++) {
    for (let j = 1; j <= 8; j++) {
      const room = bathsAt(0, -j)
      if (j > 1) {
        assert.ok(room)
        assert.ok(!landmarkAt(seed, 0, -j))
      }
      assert.ok(passages(seed, 0, 1 - j, 0, -j) & 2)
    }
    assert.equal(passages(seed, 0, -3, -1, -3), 7)
  }
})

test('compact meshes refer to the same object variants and cut the transfer size by at least 45%', () => {
  const low = JSON.parse(fs.readFileSync('public/geometry/compact/library.json', 'utf8'))
  const full = library as Record<string, { count: number; bytes: number; triangles: number }>
  let total = 0,
    original = 0,
    faces = 0,
    originalFaces = 0
  for (const name of Object.keys(full)) {
    const coarse = low[name]
    if (!coarse) {
      assert.deepEqual(packFor(name, 33, true), packFor(name, 33))
      continue
    }
    const n = full[name].count
    assert.equal(coarse.count, n)
    let count = 0,
      size = 0
    for (let i = 0; i < n;) {
      const page = packFor(name, i, true)
      assert.ok(page.file.startsWith('compact/'))
      const packet = fs.readFileSync('public/geometry/' + page.file)
      size += packet.length
      const buf = gunzipSync(packet)
      const list = decode(new DataView(buf.buffer, buf.byteOffset, buf.byteLength), page.size)
      for (const m of list) {
        assert.ok(m.ic > 0 && m.ic % 3 === 0 && m.n > 2)
        for (let j = 0; j < m.n; j++) assert.ok(m.data.getUint8(m.v + j * 9 + 8) < finishes.length)
        for (let j = 0; j < m.ic; j++) assert.ok(m.data.getUint16(m.i + j * 2, true) < m.n)
        count += m.ic / 3
      }
      i += list.length
    }
    assert.equal(coarse.triangles, count, name)
    assert.equal(coarse.bytes, size, name)
    assert.ok(coarse.triangles < full[name].triangles, name)
    faces += count
    originalFaces += full[name].triangles
    total += size
    original += full[name].bytes
  }
  assert.ok(total < original * 0.55 && faces < originalFaces * 0.56)
})

test('both opening packs contain only the exact Blender meshes placed in the store', () => {
  const models = generate('store').models
  const list = models.map((m) => m.kind + '.' + (m.variant % 64))
  const inventory = JSON.parse(fs.readFileSync('src/engine/store-pack.json', 'utf8'))
  assert.deepEqual(list, inventory)
  const unique = [...new Set(list)]
  const pages = new Map<string, ReturnType<typeof decode>>()
  function read(file: string, count: number) {
    const bytes = gunzipSync(fs.readFileSync('public/geometry/' + file))
    const data = decode(new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), count)
    pages.set(file, data)
    return data
  }
  function raw(m: ReturnType<typeof decode>[number]) {
    return new Uint8Array(m.data.buffer, m.data.byteOffset + m.v - 4, m.i + m.ic * 2 - m.v + 4)
  }
  for (const small of [false, true]) {
    const set = read((small ? 'compact/' : '') + 'shop.mesh.gz', unique.length)
    for (const [i, m] of models.entries()) {
      const { file, size, index } = packFor(m.kind, m.variant % 64, small)
      const src = pages.get(file) ?? read(file, size)
      assert.deepEqual(raw(set[unique.indexOf(list[i])]), raw(src[index]))
    }
  }
})
