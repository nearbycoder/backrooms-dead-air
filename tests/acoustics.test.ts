import { leaf } from '../src/world/stockroom'
import { entry } from '../src/world/outside/destinations'
import { liftDoor, serviceCar } from '../src/world/lift'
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

test('the shop hears the hall in proportion to the swing, on both sides of the jamb', () => {
  const atlas = new Atlas(57),
    world = new Physics(atlas)
  const shop = makeSection(atlas.store.room, 0, 1, 0, atlas.store.seed)
  const hall = atlas.at(0, 0)
  world.inStore = true
  world.entrance = { shop, hall }
  const p = { x: 0, z: 13.26, eye: 1.51, yaw: Math.PI / 2 }
  const hear = (n: number) => {
    Object.assign(hall.panel!, leaf(n))
    return acoustics(p, world, world.section(p.x, p.z)).spill
  }
  assert.equal(hear(0).length, 0)
  const ajar = hear(0.41)[0],
    open = hear(1.68)[0]
  assert.ok(open.mix > ajar.mix && ajar.mix > 0 && open.pan > 0.91)
  assert.equal(open.space.zone, 'yellow')
  assert.equal(hear(-1.68)[0].mix, open.mix)
  p.yaw = -p.yaw
  assert.ok(hear(1.68)[0].pan < -0.9)
  p.z = 12.0001
  const a = hear(1.68)[0]
  p.z = 11.9999
  const b = hear(1.68)[0]
  assert.ok(Math.abs(a.mix - 0.5) < 1e-8)
  assert.equal(b.mix, a.mix)
  assert.equal(b.space.zone, 'store')
  assert.ok(Math.abs(b.pan - a.pan) < 0.001)
})
test('collecting a tape silences its CRT in the ambient mix', () => {
  const atlas = new Atlas(3),
    world = new Physics(atlas)
  world.inStore = false
  const hall = atlas.at(0, 0),
    tape = hall.tapes[0]
  const at = { x: tape.x, z: tape.z + 1, eye: 1.58, yaw: 0 }
  assert.ok(acoustics(at, world, hall).source.amount > 0.1)
  assert.equal(acoustics(at, world, hall, new Set(['yellow'])).source.amount, 0)
})
test('outside ambience and an elevator can both be heard from a landing', () => {
  const atlas = new Atlas(22356),
    world = new Physics(atlas)
  world.inStore = false
  const room = atlas.at(-71, -77)
  const d = room.door!
  assert.equal(d.id, 'last-train')
  const p = { x: d.x, z: d.z - 1, eye: 1.6, yaw: 0 }
  const opening = { door: d, link: entry(d.id), dest: { room: buildDestination(d.id) } }
  const car = { door: liftDoor(room.lifts[0]), dest: { room: serviceCar() } }
  const shut = acoustics(p, world, room, undefined, opening, car, 0)
  const open = acoustics(p, world, room, undefined, opening, car, 1)
  assert.equal(shut.spill.length, 1)
  assert.equal(open.spill.length, 2)
  assert.equal(open.spill[0].space.exterior, d.id)
  assert.ok(open.spill[0].source > 0 && open.spill[1].mix > 0)
})
