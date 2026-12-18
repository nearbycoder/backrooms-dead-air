import test from 'node:test'
import assert from 'node:assert/strict'
import { PassageGuide } from '../src/game/receiver'
import { Physics } from '../src/game/physics'
import { findSignal, findDoor, findReel } from '../src/game/records'
import { Atlas, type Section } from '../src/world/atlas'
import { ARRIVAL } from '../src/world/threshold'
import { crossPlane } from '../src/world/outside/destinations'
import { hash } from '../src/world/math'

test('the optional guide reaches all 8 tapes, all 8 reels, a phone, the home signal and a portal through the actual collision world', () => {
  const times: number[] = []
  let hit = 0,
    dist = 0
  // Regression seeds include two routes through the flyover, approaching the
  // first row of parked cars from opposite ends of the parking structure.
  const seeds = process.env.ROUTES
    ? Array.from({ length: Number(process.env.ROUTES) }, (_, i) => hash(i, 7712))
    : [840176033, 4013360022, 2669537807]
  for (const seed of seeds) {
    const atlas = new Atlas(seed),
      world = new Physics(atlas)
    world.inStore = false
    const p = { ...ARRIVAL, y: 0 }
    const path = new PassageGuide(),
      tapes = new Set<string>(),
      reels = new Set<string>()
    for (let i = 0; i < 19; i++) {
      const target =
        i === 18
          ? findDoor(seed, p, new Set())
          : i >= 8 && i < 16
            ? findReel(seed, p, reels)
            : findSignal(seed, p, tapes, i === 17)
      assert.ok(target)
      if (i === 16) assert.equal(target.kind, 'phone')
      if (i === 17) assert.ok(target.kind === 'return' || target.kind === 'lift')
      let stale = 0,
        prev: Section | undefined,
        found = false
      const t = target.point
      // Follow the indicated bearing without steering correction, teleporting
      // the player, disabling wall collision or crossing an unrelated portal.
      for (let frame = 0; frame < 24000; frame++) {
        const s = world.section(p.x, p.z)
        const { x, z } = p
        const d = Math.hypot(x - t.x, z - t.z)
        if (
          target.kind !== 'portal' &&
          d < 1.744 &&
          Math.abs(p.y + 1.6 - t.y) < 1.81 &&
          world.ray([x, p.y + 1.6, z], [t.x, t.y + 0.052, t.z]) >= Math.hypot(d, p.y + 1.6 - t.y) - 0.29
        ) {
          found = true
          break
        }
        const start = performance.now()
        const steer = path.steer(seed, s, p, target)
        if (prev !== s) times.push(performance.now() - start)
        prev = s
        const { x: u, z: v } = steer ?? t
        const a = Math.atan2(u - x, v - z)
        const moved = world.move(p, Math.sin(a) * 0.114, Math.cos(a) * 0.114)
        dist += moved
        if (s.door && crossPlane(s.door, x, z, p.x, p.z, p.y)) {
          assert.equal(target.kind, 'portal')
          assert.equal(target.section, s.key)
          found = true
          break
        }
        stale = moved < 0.028 ? stale + 1 : 0
        if (stale > 8) break
        if (frame % 70 === 0) atlas.prune(s.x, s.z)
      }
      assert.ok(
        found,
        'stopped on seed ' +
          seed +
          ' by ' +
          world.section(p.x, p.z).room.id +
          ' looking for ' +
          target.kind +
          ' ' +
          target.section,
      )
      hit++
      if (target.kind === 'reel') reels.add(target.zone)
      if (target.kind === 'tape') tapes.add(target.zone)
    }
    assert.equal(tapes.size, 8)
    assert.equal(reels.size, 8)
  }
  times.sort((a, b) => a - b)
  if (process.env.ROUTES)
    console.log({
      hit,
      metres: Math.round(dist),
      sections: times.length,
      median: times[Math.floor(times.length * 0.5)],
      p95: times[Math.floor(times.length * 0.95)],
    })
})
