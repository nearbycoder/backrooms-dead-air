import { test } from 'node:test'
import assert from 'node:assert/strict'
import { walk } from './endurance'
test('a 1,024-section continuous walk is traversable and bounds the live map', () => {
  const { stats } = walk(53172, 1024, 120)
  console.log(stats)
  assert.ok(stats.hoursAtWalkSpeed > 2.5)
  assert.ok(stats.designs > 525 && stats.doors >= 32)
  assert.ok(stats.peakRooms <= 40 && stats.peakSections <= 96)
})
