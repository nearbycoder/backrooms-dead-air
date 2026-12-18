import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { framed, perchLift } from '../src/game/sight'
import { Room, aperture } from '../src/world/room'
import { profiles } from '../src/world/profiles'
import { makeSection } from '../src/world/atlas'
import { random } from '../src/world/math'

test('observation follows the real Three.js frustum in portrait, landscape and ultrawide', () => {
  const r = random(488)
  for (const aspect of [390 / 844, 4 / 3, 16 / 9, 32 / 9])
    for (const fov of [54, 69, 95]) {
      const c = new PerspectiveCamera(fov, aspect, 0.045, 100)
      for (let i = 0; i < 50; i++) {
        c.position.set(r.range(-1500, 1500), r.range(-0.5, 5.1), r.range(-1500, 1500))
        c.rotation.set(r.range(-1, 1), r.range(0, Math.PI * 2), r.range(-0.04, 0.04), 'YXZ')
        c.updateMatrixWorld()
        for (let j = 0; j < 30; j++) {
          const p = c.position.clone().add(new Vector3(r.range(-18, 18), r.range(-2, 2), r.range(-18, 18)))
          const q = p.clone().project(c)
          assert.equal(framed(c, p.x, p.y, p.z), Math.max(Math.abs(q.x), Math.abs(q.y), Math.abs(q.z)) <= 1)
        }
      }
    }
})
test('the Listener has to find a real horizontal surface, even over stairs and under a rotated opening', () => {
  const r = new Room('support', profiles.pool)
  aperture(r, 2.85, 0, 3, 2, 5.5, r.spec.top)
  r.mass(-3, 3.4, 1, 1, 0.2, 3, r.spec.top)
  const s = makeSection(r, 7, -3, 1, 12)
  const at = (x: number, z: number) => ({ x: 7 * 24 + z, y: 0, z: -3 * 24 - x })
  assert.equal(perchLift(s, at(3, 0.45)), 0)
  assert.ok(Math.abs(perchLift(s, at(-3, 1)) - 2.144) < 0.0001)
  assert.equal(perchLift(s, at(0, 3)), 5.5 - 1.156)
})
