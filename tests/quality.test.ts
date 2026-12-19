import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  stageSurfaces,
  Adaptive,
  coverageSamples,
  presets,
  qualitySize,
  startingTier,
} from '../src/engine/quality'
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
test('startup timing can lower Auto but never promote over an existing device cap', () => {
  assert.deepEqual(startingTier(3, 0.6), { level: 3, reductions: 0 })
  assert.deepEqual(startingTier(1, 0), { level: 1, reductions: 0 })
  assert.deepEqual(startingTier(0, 2.6), { level: 0, reductions: 0 })
  assert.deepEqual(startingTier(3, 4), { level: 0, reductions: 1 })
  const early = startingTier(2, 8)
  const a = new Adaptive()
  a.clear(early.reductions)
  assert.equal(early.level, 0)
  assert.equal(a.scale, 0.59)
  a.clear()
  assert.equal(a.scale, 1)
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
test('Auto can escape a sustained slideshow before the initial sample window closes', () => {
  const a = new Adaptive()
  let q = 3
  for (const dt of [0.32, 0.223, 0.46, 1 / 60, 0.53, 0.206, 0.327]) q = a.update(dt, q)
  assert.equal(q, 3)
  q = a.update(0.258, q)
  assert.equal(q, 0)
  assert.equal(a.scale, 0.77)
  for (let n = 0; n < 4; n++) q = a.update(0.182, q)
  assert.equal(a.scale, 0.59)
  a.clear()
  for (const dt of [0.32, 0.22, 0.6]) assert.equal(a.update(dt, 2), 2)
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

test('four coverage samples fit the dedicated desktop budget and remain opt-in', () => {
  for (let level = 0; level < 5; level++) assert.equal(coverageSamples(level, 1920, 1080, true, false), 0)
  assert.equal(coverageSamples(5, 2560, 1440, true, false), 4)
  assert.equal(coverageSamples(5, 3840, 2160, true, false), 0)
  assert.equal(coverageSamples(5, 1920, 1080, true, true), 0)
  assert.equal(coverageSamples(5, 1920, 1080, false, false), 0)
})

test('slow cold transfers can stage detail without mistaking latency or cache hits for throughput', () => {
  const timing = { encodedBodySize: 300000, transferSize: 300300, responseStart: 180, responseEnd: 431 }
  assert.equal(stageSurfaces([timing]), true)
  assert.equal(stageSurfaces([{ ...timing, responseEnd: 241 }]), false)
  assert.equal(stageSurfaces([{ ...timing, transferSize: 0 }]), false)
  assert.equal(stageSurfaces([{ ...timing, encodedBodySize: 12000 }]), false)
  assert.equal(stageSurfaces([]), false)
})
