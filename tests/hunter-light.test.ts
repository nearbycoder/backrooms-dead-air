import fs from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'
import { poseMeshes, poses } from '../tools/bake/hunters'
import { creatures, poseCount, planes, shadePose } from '../src/engine/hunter-light'
import { HunterRig, idle } from '../src/engine/hunter-rig'

const bytes = fs.readFileSync('src/engine/data/hunters.bin')
test('contact data was traced on the current poses of all three hunters', () => {
  const { counts, header } = poseMeshes()
  assert.equal(poses.length, poseCount)
  assert.equal(bytes.length, header.length + counts.reduce((sum, n) => sum + n, 0) * poseCount)
  assert.deepEqual(bytes.subarray(0, header.length), header, 'Run npm run bake:hunters')
})
for (const species of creatures) {
  test(species + ' keeps the same skin coordinates through a stride, a lunge and a drop', () => {
    const rig = new HunterRig(species)
    const geo = rig.bind(),
      count = geo.getAttribute('position').count
    const data = rig.skin.live!.array as Float32Array
    const rest = data.slice()
    const frames = planes(bytes, species, count)
    assert.ok(frames.some((c) => c < 74) && frames.some((c) => c > 249))
    assert.throws(() => planes(bytes, species, count + 1))
    assert.ok(geo.index!.array.every((k) => k < count))
    let motion = 0,
      contacts = 0
    for (const [n, pose] of poses.entries()) {
      rig.pose(pose)
      shadePose(frames, pose, data, 1)
      assert.equal(rig.skin.offset, count)
      for (let k = 0; k < count; k++) {
        const j = k * 21
        assert.ok(Math.abs(data[j + 9] - frames[n * count + k] / 255) < 0.00001)
        if (Math.abs(data[j + 9] - frames[k] / 255) > 0.15) contacts++
      }
    }
    for (let i = 0; i < 64; i++) {
      const p = {
        ...idle,
        time: i * 0.17,
        phase: i * 0.433 - 0.07,
        speed: i * 0.074,
        perch: (i % 9) / 8,
        alert: i * 0.011,
        attack: (i % 13) / 12,
        watch: (i % 7) / 6,
        recoil: (i % 17) / 16,
      }
      rig.pose(p)
      shadePose(frames, p, data, 1)
      assert.equal(rig.skin.offset, count)
      for (let j = 0; j < data.length; j += 21) {
        const n = Math.hypot(data[j + 3], data[j + 4], data[j + 5])
        if (!Number.isFinite(data[j] + data[j + 1] + data[j + 2]) || !(Math.abs(n - 1) < 0.00001))
          assert.fail('Bad position or normal at ' + j / 21)
        if (data[j + 6] !== rest[j + 6] || data[j + 7] !== rest[j + 7] || data[j + 8] !== -2)
          assert.fail('UV drift at ' + j / 21)
        if (Math.abs(data[j + 1] - rest[j + 1]) > 0.135) motion++
        if (!(data[j + 9] >= 0 && data[j + 9] <= 1)) assert.fail('Invalid visibility')
      }
    }
    assert.ok(motion > count * 4)
    assert.ok(contacts > count * 0.1)
    geo.dispose()
  })
}
