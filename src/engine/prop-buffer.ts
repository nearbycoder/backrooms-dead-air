import { DataUtils } from 'three'
import { Batch } from './geometry'
import { loadModels } from './models'
import type { Model } from '../world/room'
export type PropBuffer = Awaited<ReturnType<typeof assemble>>
// Preserve positions at full precision. Other attributes are quantized before
// crossing the worker boundary, cutting upload bandwidth and resident memory.
export async function assemble(items: Model[], base?: string, compact = false) {
  const list = await loadModels(items, base, compact)
  const n = list.reduce((n, mesh) => n + mesh.n, 0)
  const batch = new Batch(Math.max(1, n))
  // Keep an interior in a single call. In the larger landscapes cluster the
  // same shared vertex and index buffers by position, so a camera at a doorway
  // doesn't have to submit a whole field or forest to the GPU.
  const exterior = items.some((m) => Math.abs(m.p[0]) > 19 || Math.abs(m.p[2]) > 19)
  const groups = new Map<number, number[]>()
  const ranges: number[] = [],
    slots: number[] = []
  if (exterior && n >= 25000) {
    items.forEach(({ p: [x, , z] }, i) => {
      const k =
        Math.max(Math.abs(x), Math.abs(z)) > 47
          ? 1000 + Math.floor((Math.atan2(z, x) * 8) / Math.PI)
          : Math.floor(x / 14) * 16 + Math.floor(z / 14)
      let ids = groups.get(k)
      if (!ids) groups.set(k, (ids = []))
      ids.push(i)
    })
    for (const ids of groups.values()) {
      const first = batch.at,
        start = batch.count
      for (const i of ids) batch.model(items[i], list[i])
      let x0 = Infinity,
        y0 = Infinity,
        z0 = Infinity,
        x1 = -Infinity,
        y1 = -Infinity,
        z1 = -Infinity
      for (let i = start; i < batch.count; i++) {
        const j = i * 21,
          x = batch.data[j],
          y = batch.data[j + 1],
          z = batch.data[j + 2]
        x0 = Math.min(x0, x)
        x1 = Math.max(x1, x)
        y0 = Math.min(y0, y)
        y1 = Math.max(y1, y)
        z0 = Math.min(z0, z)
        z1 = Math.max(z1, z)
      }
      const radius = 0.32 + 0.5 * Math.hypot(x1 - x0, y1 - y0, z1 - z0)
      ranges.push(first, batch.at - first, (x1 + x0) / 2, (y1 + y0) / 2, (z1 + z0) / 2, radius)
    }
  } else
    items.forEach((m, i) => {
      const start = batch.count
      batch.model(m, list[i])
      // Retain an address into the shared buffer, never a second copy of an
      // entire chair. Leave stacked, suspended and tilted furniture alone.
      if ((m.kind === 'chair' || m.kind === 'officechair') && !m.pitch && !m.roll && Math.abs(m.p[1]) < 0.01)
        slots.push(i, start, batch.count - start)
    })
  const seats = new Uint32Array(slots)
  const clusters = new Float32Array(ranges)
  const position = new Float32Array(n * 3),
    normal = new Int8Array(n * 3),
    uv = new Uint16Array(n * 2),
    lux = new Int8Array(n * 2)
  const tint = new Uint16Array(n * 3),
    surface = new Uint16Array(n * 4),
    response = new Uint16Array(n * 4)
  const half = DataUtils.toHalfFloat
  const src = batch.data
  for (let i = 0; i < n; i++) {
    const j = i * 21
    for (let k = 0; k < 3; k++) {
      position[3 * i + k] = src[j + k]
      normal[3 * i + k] = Math.round(src[j + 3 + k] * 127)
      tint[3 * i + k] = Math.round(src[j + 10 + k] * 65535)
    }
    uv[2 * i] = half(src[j + 6])
    uv[2 * i + 1] = half(src[j + 7])
    lux[2 * i] = -1
    lux[2 * i + 1] = src[j + 9]
    for (let k = 0; k < 4; k++) {
      surface[4 * i + k] = half(src[j + 13 + k])
      response[4 * i + k] = half(src[j + 17 + k])
    }
  }
  const index = n > 65535 ? batch.ids.slice(0, batch.at) : new Uint16Array(batch.ids.subarray(0, batch.at))
  return { index, position, normal, uv, lux, tint, surface, response, clusters, seats }
}
