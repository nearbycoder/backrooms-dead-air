import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Atlas, makeSection } from '../src/world/atlas'
import { buildDestination, builders } from '../src/world/outside/catalog'
import { crossPlane, doorAt, entry, relative, width } from '../src/world/outside/destinations'
import { Physics, intersects, RADIUS, STEP, type Body } from '../src/game/physics'
import { beside } from '../src/game/records'
import { turn } from '../src/world/math'
import { layout } from '../src/world/room'
import library from '../public/geometry/library.json'
import words from '../src/world/signage.json'
function stage(id: string) {
  const r = buildDestination(id)
  const p = new Physics(new Atlas(7117))
  p.inStore = false
  p.outside = makeSection(r, 0, 0, 0, 719)
  return { r, p }
}
function walk(p: Physics, b: Body, x: number, z: number) {
  const steps = Math.ceil(Math.hypot(b.x - x, b.z - z) / 0.084)
  const dx = (x - b.x) / steps,
    dz = (z - b.z) / steps
  for (let i = 0; i < steps; i++) p.move(b, dx, dz)
  assert.ok(
    Math.hypot(x - b.x, z - b.z) < 0.06,
    'blocked going to ' + x + ',' + z + ' at ' + JSON.stringify(b),
  )
}
test('climb four flights, reach the keeper’s desk, descend and pass underneath', () => {
  const { r, p } = stage('hollow-point')
  const b = { x: -3.64, z: 1, y: 0 }
  const points = [
    [-3.64, -8.41],
    [-11.64, -8.41],
    [-11.64, -16.41],
    [-3.64, -16.41],
    [-3.64, -9.81],
  ]
  for (const [i, [x, z]] of points.entries()) {
    walk(p, b, x, z)
    assert.ok(Math.abs(b.y - 2.632 * Math.min(i + 1, 4)) < 0.015, 'foot height ' + b.y)
  }
  assert.ok(Math.abs(b.y + 1.09 - r.postcard!.y) < 0.01)
  for (const [x, z] of points.reverse()) walk(p, b, x, z)
  walk(p, b, -3.64, 1)
  assert.equal(b.y, 0)
  const under = { x: -16, z: -8.41, y: 0 }
  walk(p, under, -8.67, -8.41)
  assert.equal(under.y, 0)
})
test('walk from the barn doors to the back of the hayloft and descend', () => {
  const { r, p } = stage('farrow')
  const b = { x: -7.291, z: -7.185, y: 0 }
  const path = [
    [-7.291, -9.367],
    [-13.215, -9.367],
    [-13.215, -20.174],
    [-5.161, -20.174],
    [-5.161, -20.837],
  ]
  for (const [x, z] of path) walk(p, b, x, z)
  assert.ok(Math.abs(b.y + 1.09 - r.postcard!.y) < 0.008)
  for (const [x, z] of path.reverse()) walk(p, b, x, z)
  assert.equal(b.y, 0)
})
test('climb both sections of the stands via their aisles', () => {
  const { p } = stage('innings')
  for (const sign of [-1, 1]) {
    const b = { x: sign * 7.413, z: 24.788, y: 0 }
    walk(p, b, b.x, 30.153)
    assert.ok(Math.abs(b.y - 2.274) < 0.018)
    walk(p, b, b.x, 24.788)
    assert.equal(b.y, 0)
  }
})
test('doors admit a fast stride from the front, reject side glances, elevated and reverse crossings', () => {
  const doors = [entry('last-fill')]
  for (let z = -15; z < 15; z++)
    for (let x = -15; x < 15; x++) {
      const door = doorAt(305, x, z)
      if (door) doors.push(door)
    }
  assert.equal(new Set(doors.map((d) => d.a)).size, 4)
  for (const d of doors) {
    const front = beside(d, 1.66),
      back = beside(d, -0.61)
    assert.ok(crossPlane(d, front.x, front.z, back.x, back.z, 0))
    assert.ok(!crossPlane(d, back.x, back.z, front.x, front.z, 0))
    assert.ok(!crossPlane(d, front.x, front.z, back.x, back.z, 0.77))
    const [dx, dz] = turn(0.5 * width + 0.07, 0, d.a)
    assert.ok(!crossPlane(d, front.x + dx, front.z + dz, back.x + dx, back.z + dz, 0))
    assert.ok(Math.abs(relative(d, front.x, front.z)[1] - 1.66) < 1e-7)
  }
})
// Survey at 30 cm spacing, with the exact capsule radius and rotated obstacles.
// Deliberately allow only ground-level routes, so the elevated desk is checked
// by a separate walking test for the entire stair assembly.
for (const id of Object.keys(builders))
  test(id + ' has a walkable route from the threshold, legal placements, and a packed light atlas', () => {
    const { r, p } = stage(id)
    const spot = r.postcard!
    assert.ok(spot)
    const labels = new Set(words)
    for (const f of r.rects)
      if (f.sign) assert.ok(labels.has(f.sign) || f.sign.startsWith('box:'), id + ': ' + f.sign)
    for (const m of r.models) {
      assert.ok(Object.hasOwn(library, m.kind), m.kind)
      assert.ok(Number.isInteger(m.variant) && m.variant >= 0 && m.variant < 64, m.kind + ' ' + m.variant)
      assert.ok(m.p.every(Number.isFinite) && m.scale.every((n) => Number.isFinite(n) && n > 0))
    }
    assert.ok(layout(r).height <= 2048)
    const target =
      id === 'hollow-point'
        ? { x: -3.64, z: 0.5 }
        : id === 'farrow'
          ? { x: -7.291, z: -7.185 }
          : beside(spot, 1.36)
    const start = beside(entry(id), 1.331)
    assert.ok(p.free(target.x, target.z), id + ' photo')
    assert.ok(p.free(start.x, start.z), id + ' arrival')
    const step = 0.3,
      n = 233,
      k = (n - 1) / 2
    const blocked = new Uint8Array(n * n)
    for (const b of p.outside!.solids) {
      if (b.bottom > 1.74 || b.top < 0.012 || (b.step && b.top <= STEP)) continue
      const w = Math.abs(b.c * b.sx) + Math.abs(b.s * b.sz) + RADIUS
      const d = Math.abs(b.s * b.sx) + Math.abs(b.c * b.sz) + RADIUS
      for (let a = Math.max(-k, Math.ceil((b.x - w) / step)); a <= Math.min(k, (b.x + w) / step); a++)
        for (let j = Math.max(-k, Math.ceil((b.z - d) / step)); j <= Math.min(k, (b.z + d) / step); j++)
          if (intersects(b, a * step, j * step, RADIUS)) blocked[a + k + (j + k) * n] = 1
    }
    const cell = (b: { x: number; z: number }) =>
      Math.round(b.x / step) + k + (Math.round(b.z / step) + k) * n
    const queue = [cell(start)]
    blocked[queue[0]] = 2
    for (let i = 0; i < queue.length; i++) {
      const u = queue[i]
      for (const dir of [-1, 1, -n, n]) {
        if ((dir === -1 && u % n === 0) || (dir === 1 && u % n === n - 1)) continue
        const v = u + dir
        if (blocked[v] === 0) {
          blocked[v] = 2
          queue.push(v)
        }
      }
    }
    assert.equal(blocked[cell(target)], 2, id + ' inaccessible goal')
    assert.ok(queue.length * step * step > 720, 'insufficient reachable area at ' + id)
  })
