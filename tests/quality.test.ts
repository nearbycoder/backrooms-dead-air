import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Adaptive, presets, qualitySize } from '../src/engine/quality'
import { defaults, readSettings } from '../src/ui/config'

test('the entire quality slider respects DPR, the texture limit and each pixel budget', () => {
  for (const [w, h, dpr] of [
    [390, 844, 3],
    [1920, 1080, 1],
    [3840, 2160, 1],
    [4096, 2160, 2],
    [17891, 1234, 2],
  ]) {
    let last = 0
    for (let n = 0; n < presets.length; n++) {
      const { width, height } = qualitySize(n, w, h, dpr, 8192)
      const pixels = width * height
      assert.ok(pixels <= presets[n].pixels && pixels >= last)
      assert.ok(width <= 8192 && height <= 8192 && width <= w * dpr && height <= h * dpr)
      assert.ok(Math.abs(width * h - height * w) < 2 * Math.max(w, h))
      last = pixels
    }
  }
  assert.deepEqual(qualitySize(5, 3840, 2160, 1), { width: 3840, height: 2160 })
  assert.deepEqual(qualitySize(2, 0, 0, 1), { width: 2, height: 2 })
})
test('Auto ignores isolated loading stalls, downshifts on sustained load and waits to promote', () => {
  const a = new Adaptive()
  let q = 3
  for (let i = 0; i < 435; i++) q = a.update(i % 32 === 0 ? 0.22 : 1 / 60, q)
  assert.equal(q, 3)
  for (let i = 0; i < 38; i++) q = a.update(1 / 24, q)
  assert.equal(q, 2)
  for (let i = 0; i < 60 * 35; i++) q = a.update(1 / 60, q)
  assert.equal(q, 2)
  for (let i = 0; i < 60 * 64; i++) q = a.update(1 / 60, q)
  assert.equal(q, 4)
})
test('Auto can reduce pixels below Phone and recovers without manually selecting Native', () => {
  const a = new Adaptive()
  let q = 3
  for (let i = 0; i < 140; i++) q = a.update(0.106, q)
  assert.equal(q, 0)
  assert.equal(a.scale, 0.59)
  for (let i = 0; i < 14000; i++) q = a.update(1 / 60, q)
  assert.equal(a.scale, 1)
  assert.equal(q, 4)
  a.clear()
  assert.equal(a.scale, 1)
})
test('invalid settings left over from another build cannot break the quality slider', () => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  try {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: { getItem: () => JSON.stringify({ quality: 4.5, brightness: 1000, audio: false, volume: -1 }) },
    })
    assert.deepEqual(readSettings(), { ...defaults, audio: false })
  } finally {
    if (old) Object.defineProperty(globalThis, 'localStorage', old)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  }
})
