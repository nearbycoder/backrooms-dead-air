import test from 'node:test'
import assert from 'node:assert/strict'
import { makeSection, Atlas } from '../src/world/atlas'
import { channels } from '../src/world/channel/library'
import { designs } from '../src/world/channel'
import { districts, familyCount } from '../src/world/annex/library'
import { generate } from '../src/world/catalog'
import { Q, hash } from '../src/world/math'
import { Exposure, focusPoint, frameScene } from '../src/game/framing'
import { findBroadcast } from '../src/game/channel-guide'
import { beside, targetAt } from '../src/game/records'
import { captions, messages } from '../src/game/transmissions'
import { routes } from '../tools/routes'
import { Physics, intersects } from '../src/game/physics'
import { PassageGuide } from '../src/game/receiver'
import { cell } from '../src/world/grid'
import { crossPlane } from '../src/world/outside/destinations'
import { ARRIVAL } from '../src/world/threshold'
import { existsSync } from 'node:fs'

test('each of 64 distinct mechanisms has an unobstructed approach on every quarter turn', () => {
  assert.equal(channels.length, 64)
  assert.equal(new Set(channels.map((c) => c.id)).size, 64)
  assert.equal(new Set(designs).size, 64)
  assert.equal(new Set(captions.map((c) => c[0])).size, 64)
  assert.equal(messages.length, 8)
  for (let n = 0; n < 8; n++) {
    assert.ok(existsSync('public/media/recordings/channel-' + (n + 1) + '.mp3'))
    assert.equal(
      new Set(channels.filter((c) => c.zone === districts[n]).map((c) => c.index % familyCount)).size,
      8,
    )
  }
  for (const c of channels) {
    const room = generate(c.id),
      scene = room.installation!
    const nav = routes(room)
    assert.equal(nav.targets + nav.separated + nav.blocked, 0, c.id)
    assert.equal(scene.slot, c.slot)
    assert.ok(scene.moving.length > 0)
    assert.equal(room.solids.length, scene.firstSolid + 1)
    let changed = false
    for (const m of scene.moving) {
      assert.ok(m.body.rects.length + m.body.tubes.length + m.body.models.length)
      const poses = new Set<string>()
      for (let j = 0; j < 32; j++) {
        const pose = m.drive(0.191 * j, 0.664 * j)
        assert.ok(pose.every(Number.isFinite))
        poses.add(JSON.stringify(pose))
      }
      if (poses.size > 1) changed = true
    }
    assert.ok(changed, c.id)
    for (let turn = 0; turn < 4; turn++) {
      const s = makeSection(room, 12, -18, turn, 428)
      const point = focusPoint(s)
      const p = {
        ...beside(point, c.distance),
        eye: 1.6,
        yaw: point.a,
        pitch: Math.atan2(point.y - 1.6, c.distance),
        speed: 0,
      }
      assert.equal(p.yaw, c.a + Q * turn)
      assert.ok(
        !s.solids.some((b) => b.top > 0.177 && b.bottom < 1.74 && intersects(b, p.x, p.z, 0.25)),
        c.id,
      )
      assert.equal(frameScene(s, p, 0.244, 0.506)?.instruction, 'Hold steady', c.id)
      assert.equal(frameScene(s, { ...p, yaw: p.yaw + Math.PI }, 1, 0.7), undefined, c.id)
      const wall = {
        ...s.solids[scene.firstSolid],
        sx: 0.17,
        sz: 0.17,
        x: (p.x + point.x) * 0.5,
        z: (p.z + point.z) * 0.5,
        top: 5,
      }
      assert.equal(
        frameScene({ ...s, solids: [...s.solids, wall] }, p, 1, 0.7),
        undefined,
        'see through wall in ' + c.id,
      )
    }
  }
})
test('framing drains when moving, turning, looking away or changing rooms', () => {
  const x = new Exposure()
  const p = { x: 0, z: 0, eye: 1.6, yaw: 0, pitch: 0, speed: 0 }
  const run = (n: number, valid = true) => {
    for (let i = 0; i < n; i++) x.update('A', p, valid, 1 / 60)
  }
  run(65)
  assert.ok(x.progress > 0.5 && x.progress < 0.6)
  p.speed = 2
  run(35)
  assert.equal(x.progress, 0)
  p.speed = 0
  run(60)
  run(30, false)
  assert.equal(x.progress, 0)
  for (let i = 0; i < 60; i++) {
    p.yaw += 0.11
    run(1)
  }
  assert.equal(x.progress, 0)
  run(128)
  assert.equal(x.progress, 1)
  assert.ok(x.update('B', p, true, 0.02) < 0.02)
})

test('the receiver locates and reaches all 64 actual scenes, including the very last missing frame', () => {
  let total = 0,
    jumps = 0
  for (let i = 0; i < Number(process.env.CHANNEL_RUNS || 1); i++) {
    const seed = hash(44, i + 8),
      atlas = new Atlas(seed),
      world = new Physics(atlas)
    world.inStore = false
    const guide = new PassageGuide(),
      seen = new Set<number>()
    const p = { ...ARRIVAL, y: 0 }
    for (let j = 0; j < 64; j++) {
      const t = findBroadcast(seed, p, seen)!
      assert.ok(t && t.kind === 'broadcast' && !seen.has(t.slot!), String(seed))
      let distance = Math.hypot(p.x - t.point.x, p.z - t.point.z)
      // Compare the accelerated index against an exhaustive ring search.
      if (i === 0) {
        const r = Math.ceil(distance / 24)
        for (let x = cell(p.x) - r; x <= cell(p.x) + r; x++)
          for (let z = cell(p.z) - r; z <= cell(p.z) + r; z++) {
            const other = targetAt(seed, x, z, 'broadcast')
            if (other && !seen.has(other.slot!))
              assert.ok(Math.hypot(p.x - other.point.x, p.z - other.point.z) >= distance - 1e-6)
          }
      }
      let complete = false,
        stale = 0,
        area = ''
      for (let step = 0; step < 58000; step++) {
        const s = world.section(p.x, p.z)
        if (s.key !== area) {
          area = s.key
          jumps++
          atlas.prune(s.x, s.z)
        }
        const aim = guide.steer(seed, s, p, t)
        if (!aim && t.section === area) {
          const target = focusPoint(s)
          assert.deepEqual(target, t.point)
          const d = Math.hypot(target.x - p.x, target.z - p.z)
          assert.ok(
            Math.abs(d - channels[t.slot!].distance) < 0.917,
            `${seed} stopped short in ${area} ${s.room.id} d=${d}`,
          )
          const eye = {
            ...p,
            eye: p.y + 1.6,
            yaw: Math.atan2(p.x - target.x, p.z - target.z),
            pitch: Math.atan2(target.y - p.y - 1.6, d),
            speed: 0,
          }
          assert.equal(frameScene(s, eye, 0.406, 0.67)?.instruction, 'Hold steady')
          complete = true
          break
        }
        const { x, z } = p
        const dest = aim ?? t.point
        const a = Math.atan2(dest.x - x, dest.z - z)
        const moved = world.move(p, Math.sin(a) * 0.114, Math.cos(a) * 0.114)
        total += moved
        stale = moved < 0.028 ? stale + 1 : 0
        if (stale > 8 || (s.door && crossPlane(s.door, x, z, p.x, p.z, p.y))) break
      }
      assert.ok(
        complete,
        `Seed ${seed} stopped at ${area} in ${world.section(p.x, p.z).room.id} (${p.x}, ${p.z}) looking for ${t.section} #${t.slot}`,
      )
      seen.add(t.slot!)
    }
    assert.equal(findBroadcast(seed, p, seen), undefined)
  }
  console.log('Channel 09', jumps, 'rooms and', Math.round(total), 'metres')
})
