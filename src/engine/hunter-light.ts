import { type Pose, type Species } from './hunter-rig'
import { clamp, TAU } from '../world/math'

export const creatures: Species[] = ['attendant', 'listener', 'spool']
// One rest shape, a suspended shape, a lunge and four phases of a stride.
// The offline sampler and the player's pose controller use the same order.
export const poseCount = 7
const offset = 20 + 3 * 4
export const signature = 0x314f4144 // DAO1
export function planes(data: Uint8Array, species: Species, vertices: number) {
  if (data.byteLength < offset) throw Error('Truncated hunter lighting')
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  if (view.getUint32(0, true) !== signature) throw Error('Invalid hunter lighting')
  let at = offset
  for (let i = 0; i < creatures.length; i++) {
    const count = view.getUint32(20 + i * 4, true)
    const length = count * poseCount
    if (creatures[i] === species) {
      if (count !== vertices || at + length > data.byteLength) throw Error('Mismatched hunter lighting')
      return data.subarray(at, at + length)
    }
    at += length
  }
  throw Error('Missing hunter lighting')
}

// Interpolate the two enclosing stride samples, then blend with the
// hanging or attack poses. The unused light-map Y component follows the
// moving geometry. No change of texture or draw call is needed.
export function shadePose(values: Uint8Array, pose: Pose, data: Float32Array, strength: number) {
  const count = values.length / poseCount
  const phase = 4 * (((pose.phase / TAU) % 1) + 1)
  const i = Math.floor(phase),
    f = phase - i
  const a = (3 + (i & 3)) * count,
    b = (3 + ((i + 1) & 3)) * count
  const attack = clamp(pose.attack),
    perch = clamp(pose.perch) * (1 - attack)
  const run = clamp(pose.speed * 0.65) * (1 - attack - perch)
  const rest = Math.max(0, 1 - perch - attack - run)
  for (let k = 0; k < count; k++) {
    const stride = values[k + a] + (values[k + b] - values[k + a]) * f
    const light = values[k] * rest + values[k + count] * perch + values[k + 2 * count] * attack + stride * run
    data[k * 21 + 9] = 1 + strength * (light / 255 - 1)
  }
}
