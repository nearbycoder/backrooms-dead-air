import { test } from 'node:test'
import assert from 'node:assert/strict'
import { identify, zoneAt } from '../src/world/atlas'
import { annexIndex, districtOf, wings } from '../src/world/annex/library'
import { catalog, generate } from '../src/world/catalog'
import { randomAt, random, turn, Q } from '../src/world/math'
import { Physics } from '../src/game/physics'
import { Atlas, makeSection } from '../src/world/atlas'
import { crossPlane, doorAt, portalSides } from '../src/world/outside/destinations'
import { findDoor } from '../src/game/records'
import { passages } from '../src/world/gates'
import { siteIndex, bathIDs } from '../src/world/sites'

test('the atlas selects every single floor plan and keeps all opening rooms distinct', () => {
  for (const seed of [74, 8133, 52211]) {
    const found = new Set<string>(),
      near = new Set<string>()
    for (let x = -256; x < 256; x++)
      for (let z = -256; z < 256; z++) {
        const { name } = identify(seed, x, z)
        found.add(name)
        if (Math.abs(x) <= 1 && Math.abs(z) <= 1) near.add(name)
        if (x % 17 === 0 && z % 23 === 0 && annexIndex(name) !== -1)
          assert.equal(zoneAt(seed, x, z), districtOf(annexIndex(name)))
      }
    assert.equal(near.size, 9)
    assert.equal(found.size, catalog.length - 1)
    for (const id of catalog.slice(1)) assert.ok(found.has(id), id)
    assert.ok(wings.length >= 2000)
  }
})
test('fast district lookup agrees with the sequential generator', () => {
  for (const seed of [0, 685, 0x6d2b79f5, 2 ** 32 - 1]) {
    const rng = random(seed)
    for (let j = 0; j < 1000; j++) assert.equal(randomAt(seed, j), rng())
  }
})
test('photo signals always lead to a real door and leave the maze connected', () => {
  for (const seed of [10, 81, 6543, 50231]) {
    const seen = new Set<string>()
    const p = { x: 20132, z: -71063, y: 0 }
    for (let i = 0; i < 8; i++) {
      const d = findDoor(seed, p, seen)
      assert.ok(d)
      const [u, v] = d.section.split(',').map(Number)
      const gate = doorAt(seed, u, v)!
      assert.deepEqual(gate, d.point)
      assert.ok(!seen.has(gate.id))
      seen.add(gate.id)
      const [dx, dz] = turn(0, -1, gate.a)
      assert.equal(passages(seed, u, v, u + Math.round(dx), v + Math.round(dz)) & 2, 0)
      Object.assign(p, gate)
    }
    assert.equal(seen.size, 8)
  }
})
test('both edges of every return door have a clear landing and a sprint can re-enter', () => {
  const phys = new Physics(new Atlas(52))
  phys.inStore = false
  for (const id of catalog.slice(1)) {
    if (siteIndex.has(id) || bathIDs.includes(id)) continue
    const room = generate(id)
    phys.atlas.sections.set('0,0', makeSection(room, 0, 0, 0, 42))
    assert.ok(portalSides(id) > 0, id)
    for (let n = 0; n < 4; n++) {
      if (!(portalSides(id) & (1 << n))) continue
      const a = n * Q,
        [x, z] = turn(0, -11.396, a),
        d = { x, z, a, y: 0 }
      for (const u of [-0.614, 0, 0.614]) {
        const [dx, dz] = turn(u, 0.904, a),
          p = { x: x + dx, z: z + dz, y: 0 }
        const from = { ...p }
        assert.ok(phys.free(p.x, p.z, 0), id + ' landing ' + n + ' ' + u)
        const [vx, vz] = turn(0, -0.746, a)
        phys.move(p, vx, vz)
        assert.ok(crossPlane(d, from.x, from.z, p.x, p.z, p.y), id + ' crossing ' + n + ' ' + u)
      }
    }
  }
})

test('sliding neighborhoods avoid nearby duplicates, including across region corners', () => {
  for (const seed of [1, 50, 713, 991, 840065]) {
    const recent = new Map<string, [number, number][]>()
    for (let x = -112; x <= 113; x++)
      for (let z = -112; z <= 113; z++) {
        const { name } = identify(seed, x, z)
        if (annexIndex(name) < 0) continue
        const places = recent.get(name) ?? []
        for (const [u, v] of places)
          if (Math.abs(u - x) < 16 && Math.abs(v - z) < 16) {
            assert.fail([seed, name, x, z, u, v].join(' '))
          }
        places.push([x, z])
        recent.set(name, places)
      }
  }
})
test('straight routes keep discovering new designs in either direction', () => {
  for (const seed of [53172, 418, 271, 9931, 500, 10, 88, 37, 113, 9150, 20354, 1994, 77539]) {
    for (const horizontal of [true, false]) {
      const names = new Set<string>()
      for (let i = 1; i <= 1024; i++) names.add(identify(seed, horizontal ? i : 0, horizontal ? 0 : i).name)
      assert.ok(names.size >= 640, seed + ' only ' + names.size + ' unique rooms')
    }
  }
})
