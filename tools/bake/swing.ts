import { createHash } from 'node:crypto'
import sharp from 'sharp'
import fs from 'node:fs'
import { layout } from '../../src/world/room'
import { generate } from '../../src/world/catalog'
import { stock, swingMap } from '../../src/world/stockroom'
import { exportScene } from './scene'

const { step, block, columns, header } = swingMap,
  pitch = block + 2
const phases = Array.from({ length: step * 2 + 1 }, (_, j) => j - step)

export function swingInputs(id: string) {
  const scenes = phases.map((n) => exportScene(id, (n / step) * stock.swing))
  const sha = createHash('sha256')
    .update(JSON.stringify(swingMap))
    .update(fs.readFileSync(new URL(import.meta.url)))
  for (const scene of scenes) sha.update(scene.sha)
  return { scenes, hash: sha.digest('hex').slice(0, 12) }
}

// The indirect difference is small compared with the two solves. Filter the
// signed change in linear light inside each chart. Keep direct shadows intact
// and reject neighboring samples across an abrupt change in illumination.
function filterIndirect(id: string, frames: Buffer[]) {
  const { rects, width, height } = layout(generate(id)),
    base = frames[step]
  for (const frame of frames) {
    if (frame === base) continue
    const src = Buffer.from(frame)
    for (const rect of rects) {
      const { x, y, w, h } = rect
      const at = (i: number, j: number) => 4 * ((height + y + j) * width + x + i)
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const offset = at(i, j)
          let weight = 0,
            r = 0,
            g = 0,
            b = 0
          const delta = (c: number) => src[c] ** 2 - base[c] ** 2
          for (let v = Math.max(j - 2, 0); v <= Math.min(h - 1, j + 2); v++) {
            for (let u = Math.max(i - 2, 0); u <= Math.min(w - 1, i + 2); u++) {
              const p = at(u, v)
              const edge = (base[p + 1] - base[offset + 1]) ** 2 + (src[p + 1] - src[offset + 1]) ** 2
              const q = 1 / (1 + ((u - i) ** 2 + (v - j) ** 2) * 0.69 + edge * 0.034)
              r += q * delta(p)
              g += q * delta(p + 1)
              b += q * delta(p + 2)
              weight += q
            }
          }
          for (let k = 0; k < 3; k++) {
            const c = offset + k
            const d = [r, g, b][k] / weight
            frame[c] = Math.min(255, Math.round(Math.sqrt(Math.max(0, base[c] ** 2 + d))))
          }
        }
      for (let j = -1; j <= h; j++)
        for (let i = -1; i <= w; i++) {
          if (i >= 0 && i < w && j >= 0 && j < h) continue
          const dest = at(i, j),
            near = at(Math.max(0, Math.min(w - 1, i)), Math.max(0, Math.min(h - 1, j)))
          frame.writeUInt32LE(frame.readUInt32LE(near), dest)
        }
    }
  }
}

// Differences live in the same square-root encoding as the base lightmaps.
// Blocks are shared by all angles, including both directions of the hinge.
export function encodeSwing(w: number, h: number, images: Buffer[]) {
  const base = images[step],
    stride = pitch * phases.length,
    width = stride * columns
  if (w % block || h % block || h > header * block || width < w / block)
    throw Error('Invalid swing atlas dimensions')
  const energy = new Uint8Array(w * h)
  for (const frame of images) {
    if (frame.length !== base.length || frame.length !== energy.length * 4)
      throw Error('Mismatched lighting charts')
    for (let j = 0; j < energy.length; j++) {
      const o = j * 4
      for (let c = o; c <= o + 2; c++) {
        const d = Math.abs(frame[c] - base[c])
        if (d > 127) throw Error('Door light is outside the signed encoding')
        if (d > energy[j]) energy[j] = d
      }
    }
  }
  const blocks: number[] = []
  for (let y = 0; y < h; y += block)
    for (let x = 0; x < w; x += block) {
      let delta = 0
      for (let j = Math.max(y - 1, 0); j < Math.min(h, y + block + 1); j++) {
        for (let i = Math.max(0, x - 1); i < Math.min(w, x + block + 1); i++)
          delta = Math.max(delta, energy[j * w + i])
      }
      // Changes below three encoded levels are primarily sampling noise.
      if (delta > 2) blocks.push(y * w + x)
    }
  const height = header + Math.ceil(blocks.length / columns) * pitch
  if (height > 2048 || !blocks.length) throw Error('Unexpected door patch count ' + blocks.length)
  const data = Buffer.alloc(width * height * 3, 128)
  data.fill(0, 0, header * width * 3)
  for (const [n, start] of blocks.entries()) {
    const x = start % w,
      y = Math.floor(start / w)
    data.writeUInt16LE(n + 1, 3 * ((y / block) * width + x / block))
    const u = (n % columns) * stride,
      v = header + Math.floor(n / columns) * pitch
    for (const [index, frame] of images.entries()) {
      for (let j = 0; j < pitch; j++) {
        const sy = Math.max(0, Math.min(h - 1, y + j - 1))
        for (let i = 0; i < pitch; i++) {
          const sx = Math.max(0, Math.min(w - 1, x + i - 1))
          const o = 4 * (sy * w + sx),
            target = 3 * ((v + j) * width + u + index * pitch + i)
          for (let k = 0; k < 3; k++) data[target + k] = 128 + frame[o + k] - base[o + k]
        }
      }
    }
  }
  return { data, width, height, count: blocks.length }
}
export async function writeSwing(id: string, buffers: Buffer[], w: number, h: number) {
  filterIndirect(id, buffers)
  const { data, width, height, count } = encodeSwing(w, h * 2, buffers)
  fs.mkdirSync('public/light/hinge', { recursive: true })
  const tmp = '.work/bake/hinge-' + id + '.webp'
  const info = await sharp(data, { raw: { width, height, channels: 3 } })
    .webp({ lossless: true, effort: 5 })
    .toFile(tmp)
  fs.renameSync(tmp, 'public/light/hinge/' + id + '.webp')
  console.log(id, 'door', count, 'patches,', width + 'x' + height, info.size, 'bytes')
  return count
}
