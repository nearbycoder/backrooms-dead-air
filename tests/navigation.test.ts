import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generate, catalog } from '../src/world/catalog'
import { Atlas, makeSection } from '../src/world/atlas'
import { Physics, RADIUS } from '../src/game/physics'
import { passages, parent } from '../src/world/gates'
import { routes } from '../tools/routes'
import { beside, findReel, findSignal, pairLift, targetAt } from '../src/game/records'
import { random, turn } from '../src/world/math'
import { Pathfinder } from '../src/game/navigation'
import { Room } from '../src/world/room'
import { profiles } from '../src/world/profiles'

function stage(r: Room, n = 0) {
  const phys = new Physics(new Atlas(87))
  phys.inStore = false
  const s = makeSection(r, 0, 0, n, 378)
  phys.atlas.sections.set('0,0', s)
  return { phys, s }
}
test('spanning tree links are bidirectional and converge for far coordinates', () => {
  const rnd = random(3171)
  for (let i = 0; i < 20000; i++) {
    const x = rnd.int(16001) - 8000,
      z = rnd.int(16001) - 8000
    const [u, v] = parent(i, x, z)
    if (!x && !z) continue
    if (x !== 0 || z !== 1) assert.equal(Math.abs(x) + Math.abs(z) - 1, Math.abs(u) + Math.abs(v))
    assert.ok(passages(i, x, z, u, v))
    for (const [a, b] of [
      [1, 0],
      [0, -1],
    ])
      assert.equal(passages(i, x, z, x + a, z + b), passages(i, x + a, z + b, x, z))
  }
})
test('matching apertures support a walking disc on both sides of rotated boundaries', () => {
  const a = new Atlas(20043),
    phys = new Physics(a)
  phys.inStore = false
  let open = 0,
    closed = 0
  for (let x = -6; x <= 6; x++)
    for (let z = -6; z <= 6; z++) {
      for (const [dx, dz] of [
        [1, 0],
        [0, 1],
      ]) {
        const mask = passages(a.seed, x, z, x + dx, z + dz)
        for (let i = 0; i < 3; i++) {
          const px = x * 24 + dx * 12 + dz * (i - 1) * 7.2,
            pz = z * 24 + dz * 12 + dx * (i - 1) * 7.2
          const pass = (mask & (1 << i)) !== 0
          assert.equal(phys.free(px, pz), pass, [x, z, dx, dz, i].join(','))
          if (pass) open++
          else closed++
        }
      }
      a.prune(x, z)
    }
  assert.ok(open > 300 && closed > 300)
})
test('all blueprints connect their ground level entrances and objectives', () => {
  assert.equal(new Set(catalog).size, catalog.length)
  for (const id of catalog.slice(1)) {
    const r = generate(id)
    const { blocked, separated, targets } = routes(r)
    assert.deepEqual([blocked, separated, targets], [0, 0, 0], id)
    const part = Number(id.slice(-1))
    const expected =
      r.landmark === undefined
        ? (id === 'threshold' ? 9 : 12) - r.context.length * 3
        : 3 * (Number(part % 3 !== 1) + Number(Math.floor(part / 3) !== 1))
    assert.equal(r.ports.length, expected, id)
  }
})
test('the interaction ray actually reaches each target on a walkable floor', () => {
  for (const id of catalog.slice(1)) {
    const r = generate(id)
    for (let n = 0; n < 4; n++) {
      const { phys, s } = stage(r, n)
      for (const target of [...s.tapes, ...s.lifts, ...s.phones, ...s.reels]) {
        const p = beside(target, 1.15)
        const y = phys.floor(p.x, p.z, p.y)
        const label = id + ' ' + n + ' ' + JSON.stringify(target)
        assert.ok(phys.free(p.x, p.z, y), label + ' blocked')
        assert.ok(Math.abs(y - p.y) < 0.269, label + ' floor')
        const hit = phys.ray([p.x, y + 1.6, p.z], [target.x, target.y + 0.052, target.z])
        assert.ok(hit > Math.hypot(1.15, target.y - y - 1.6) - 0.29, label + ' wall')
      }
      for (const lift of s.lifts) {
        const p = beside(lift)
        assert.ok(phys.free(p.x, p.z, p.y), id + ' unsafe lift arrival')
      }
    }
  }
})
test('all marked staircases can be climbed, reversed and descended', () => {
  let count = 0
  for (const id of catalog.slice(1)) {
    const r = generate(id)
    for (const run of r.stairs) {
      count++
      const { phys } = stage(r)
      const { x, z, y, rise, a, length } = run
      const [dx, dz] = turn(0, -1, a)
      const p = { x: x - 0.365 * dx, y, z: z - 0.365 * dz }
      const moves = Math.ceil((length + 0.313) / 0.046)
      for (let i = 0; i < moves; i++) phys.move(p, dx * 0.046, dz * 0.046)
      assert.ok(
        Math.abs(p.y - y - rise) < 0.08,
        id + ' ascent ' + JSON.stringify(p) + ' expected ' + (y + rise),
      )
      for (let i = 0; i < moves; i++) phys.move(p, -dx * 0.046, -dz * 0.046)
      assert.ok(Math.abs(p.y - y) < 0.09, id + ' descent ' + JSON.stringify(p) + ' expected ' + y)
    }
  }
  assert.ok(count >= 10)
})
test('wall collision prevents tunneling and a hunter can route around a blind corner', () => {
  const r = new Room('test', profiles.yellow)
  r.wall(0, 0, 4, 0.19)
  const { phys } = stage(r)
  const from = { x: 0.3, z: 1.4, y: 0 },
    to = { x: 0, z: -1.4, y: 0 }
  const p = { ...from }
  phys.move(p, 0, -7)
  assert.ok(p.z > RADIUS)
  assert.equal(phys.clear(from, to), false)
  const route = new Pathfinder().route(phys, from, to)
  assert.ok(route.length >= 9)
  for (const q of route) {
    phys.move(from, q.x - from.x, q.z - from.z)
    assert.ok(Math.hypot(from.x - q.x, from.z - q.z) < 0.15, 'unsafe waypoint')
  }
  assert.ok(Math.hypot(from.x - to.x, from.z - to.z) < 0.5)
})
test('each run can locate all eight recordings and a phone, even far beyond the first district', () => {
  const rng = random(999)
  for (let i = 0; i < 36; i++) {
    const seed = rng.int(2 ** 32),
      have = new Set<string>()
    const p = { x: rng.range(-18000, 18000), y: 0, z: rng.range(-18000, 18000) }
    for (let j = 0; j < 9; j++) {
      const found = findSignal(seed, p, have)
      assert.ok(found)
      assert.equal(found.kind, j === 8 ? 'phone' : 'tape')
      if (j < 8) assert.ok(!have.has(found.zone))
      have.add(found.zone)
      Object.assign(p, beside(found.point))
    }
  }
})
test('elevators pair deterministically, including reverse travel', () => {
  const seed = 329,
    pairs = new Map<string, string>()
  let found = 0
  for (let x = -35; x < 35; x++)
    for (let z = 0; z < 6; z++) {
      const lift = targetAt(seed, x, z, 'lift')
      if (!lift) continue
      const dst = pairLift(seed, lift.section, pairs)
      assert.ok(dst)
      assert.deepEqual(pairLift(seed, dst.section, pairs), lift)
      assert.deepEqual(pairLift(seed, lift.section, pairs), dst)
      found++
    }
  assert.ok(found >= 10)
})

test('the second signal visits distinct master reels, then switches off', () => {
  for (let i = 0; i < 72; i++) {
    const have = new Set<string>(),
      pos = { x: i * 41, y: 0, z: 1374.6 }
    for (let j = 0; j < 8; j++) {
      const t = findReel(i, pos, have)
      assert.ok(t)
      assert.equal(t.kind, 'reel')
      assert.equal(have.has(t.zone), false)
      have.add(t.zone)
      Object.assign(pos, t.point)
    }
    assert.equal(findReel(i, pos, have), undefined)
  }
})
