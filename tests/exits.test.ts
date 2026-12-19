import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { Vector3 } from 'three'
import exits from '../src/engine/data/exits.json'
import { ExitBeam, exitLight, columns, rows, shadowField } from '../src/engine/exit-light'
import { rayBox } from '../src/game/physics'
import { Atlas } from '../src/world/atlas'
import { turn, unit, type V } from '../src/world/math'
import { weather } from '../src/world/outside/climate'
import { destinations, height, sill, width } from '../src/world/outside/destinations'
import { cols, rows as mapRows, exitVersion } from '../tools/bake/exits'
const manifest = JSON.parse(fs.readFileSync('public/light/index.json', 'utf8'))

test('the transmitted sky, diffuse light and solar visibility match the exterior bakes', () => {
  assert.deepEqual(Object.keys(exits).sort(), destinations.map((v) => v.id).sort())
  assert.equal(cols, columns)
  assert.equal(mapRows, rows)
  for (const { id } of destinations) {
    const { revision, direct, bounce, mask } = exits[id]
    assert.equal(revision, exitVersion(id, manifest[id].sha), id)
    for (const c of [...direct, ...bounce]) assert.ok(c > 0 && c < 3, id)
    let pixels = 0
    for (let i = 0; i < mask.length; i += 2) {
      assert.ok(mask[i + 1] >= 0 && mask[i + 1] <= 255)
      pixels += mask[i]
    }
    assert.equal(pixels, columns * rows)
    if (weather[id].sun[2] >= 0) assert.deepEqual(mask, [rows * columns, 0])
  }
  assert.ok(exits.farrow.bounce[0] > exits.relay.bounce[0] * 10)
})

test('rays passing through the same part of the frame land on the same shadow texel after rebasing', () => {
  const seen = new Set<number>()
  let cases = 0,
    shaded = 0
  for (let seed = 1; seed <= 100; seed++) {
    const section = new Atlas(seed).at(1, 0)
    const d = section.door
    if (!d) continue
    const { uniforms, texture } = exitLight(section, true)
    const ray = uniforms.uExitRay
    if (ray.z >= 0) {
      assert.equal(texture, undefined)
      continue
    }
    seen.add(section.turn)
    const beam = new ExitBeam(d, ray, uniforms.uExitPower, texture)
    const [sx, sz] = turn(ray.x, ray.z, d.a)
    const dir: V = [-sx, -ray.y, -sz]
    // Compare the CPU-projected shadow map against brute force tracing
    // of the world obstacles, independent of the room's local basis.
    const obstacles = section.solids.slice(0, section.room.solids.length)
    for (let j = 2; j < rows; j += 19)
      for (let i = 3; i < columns; i += 16) {
        const u = (i + 0.5) / columns,
          v = (j + 0.5) / rows
        const [tx, tz] = turn((u - 0.5) * width, sill, d.a)
        const point: V = [tx + d.x, v * height + 0.021, tz + d.z]
        let closest = 18
        for (const box of obstacles)
          if (box.top >= 0.03) closest = Math.min(closest, rayBox(box, point, dir, closest))
        const data = texture?.image.data,
          offset = (i + j * columns) * 4
        const packed = data ? ((data[offset] * 256 + data[offset + 1]) * 18) / 65535 : 18
        assert.ok(Math.abs(packed - closest) < 0.00016, JSON.stringify({ seed, i, j, packed, closest }))
        if (closest < 17) shaded++
        const origin = new Vector3(24576, 0, -18432)
        const shifted = new Vector3(...point).addScaledVector(new Vector3(...dir), 0.75).sub(origin)
        shifted.applyMatrix4(beam.at(origin).uBeamProject)
        assert.ok(shifted.distanceTo(new Vector3(u, v, 0.75)) < 1e-8)
        cases++
      }
    texture?.dispose()
  }
  assert.ok(cases > 2000 && shaded > 140)
  assert.equal(seen.size, 4)
})

test('a blocked or partially open bundle of sun rays survives packing', () => {
  const dir = unit(weather.innings.sun)
  const mask = shadowField({ x: 0, y: 0, z: 0, a: 0, id: 'innings' }, [], dir, [
    8,
    0,
    5,
    112,
    rows * columns - 13,
    255,
  ])
  assert.ok(mask)
  const bytes = mask.image.data
  assert.ok(bytes)
  assert.equal(bytes[2], 0)
  assert.equal(bytes[8 * 4 + 2], 112)
  assert.equal(bytes[13 * 4 + 2], 255)
  mask.dispose()
})
