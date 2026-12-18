import { test } from 'node:test'
import assert from 'node:assert/strict'
import { acoustics, locate } from '../src/game/acoustics'
import { Atlas, makeSection } from '../src/world/atlas'
import { Room } from '../src/world/room'
import { profiles } from '../src/world/profiles'
import { Physics } from '../src/game/physics'
import { buildDestination, builders } from '../src/world/outside/catalog'

test('a source changes channels with the head and loses energy behind a wall', () => {
  const p = { x: 0, z: 0, eye: 1.6, yaw: 0 },
    world = new Physics(new Atlas(81))
  const room = new Room('tests', profiles.yellow)
  world.outside = makeSection(room, 0, 0, 0, 8)
  const right = locate(p, world, 5, 1.6, 0, 11)
  const left = locate({ ...p, yaw: Math.PI }, world, 5, 1.6, 0, 11)
  assert.ok(right.pan > 0.95 && left.pan < -0.95)
  assert.equal(right.amount, left.amount)
  room.block(3, 0, 0.33, 2.31)
  world.outside = makeSection(room, 0, 0, 0, 8)
  const damped = locate(p, world, 5, 1.6, 0, 11)
  assert.ok(damped.amount < right.amount * 0.3 && damped.amount > 0)
  assert.equal(locate(p, world, 14, 1.6, 0, 11).amount, 0)
})
test('sound from the bathing hall is audible before entering from a dry section', () => {
  const world = new Physics(new Atlas(17))
  world.inStore = false
  const p = { x: 0, z: -58.81, yaw: 0, eye: 1.61 }
  const s = world.section(p.x, p.z)
  assert.notEqual(s.room.spec.zone, 'pool')
  assert.equal(world.section(0, -60.1).room.spec.zone, 'pool')
  assert.ok((acoustics(p, world, s).neighbor?.water ?? 0) > 0.15)
})
test('each destination selects its own outdoor sound environment', () => {
  for (const id of Object.keys(builders)) {
    const world = new Physics(new Atlas(71))
    world.outside = makeSection(buildDestination(id), 0, 0, 0, 9)
    const environment = acoustics({ x: 0, z: 30, eye: 1.61, yaw: 0 }, world, world.outside)
    assert.equal(environment.outside, id)
    assert.ok(Number.isFinite(environment.source.amount) && Number.isFinite(environment.source.pan))
  }
})
