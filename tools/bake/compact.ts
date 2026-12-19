// Keep both color layers and every directional probe on small GPUs.
// The rightmost 256 columns hold half-resolution normal response and
// visibility. Never resize bytes across unrelated lighting charts, and
// vote on each light bit before packing it back into a color channel.
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import sharp from 'sharp'

const root = 'public/light/',
  folder = root + 'compact/'
const indexFile = folder + 'index.json'
export const mobileVersion = createHash('sha256')
  .update(fs.readFileSync(new URL(import.meta.url)))
  .digest('hex')
  .slice(0, 14)
export const mobileWidth = 1280
export function compressLighting(data: Buffer, height: number) {
  const w = mobileWidth
  const out = Buffer.alloc(w * (height + 16) * 4)
  // Round toward even bins. Leave light probes unquantized, including
  // the first three rows that receive the swinging door's corrections.
  const colors = Uint8Array.from({ length: 256 }, (_, i) => (i === 255 ? 255 : (i + ((i >> 1) & 1)) & 254))
  const contacts = Uint8Array.from({ length: 256 }, (_, i) => 255 - 8 * Math.round((255 - i) / 8))
  for (let y = 0; y < height; y++) {
    const a = y * 8192,
      b = y * w * 4
    if (y < 3) data.copy(out, b, a, a + 4096)
    else
      for (let x = 0; x < 4096; x += 4) {
        out[b + x] = colors[data[a + x]]
        out[b + x + 1] = colors[data[a + x + 1]]
        out[b + x + 2] = colors[data[a + x + 2]]
        out[b + x + 3] = x < 2048 ? data[a + x + 3] : contacts[data[a + x + 3]]
      }
  }
  const half = height >> 1
  for (let y = 0; y < half; y++)
    for (let x = 0; x < 256; x++) {
      const j = 4 * (1024 + x + y * w)
      const start = (y * 4096 + 1024 + x * 2) * 4
      for (let i = 0; i < 4; i++) {
        const k = start + i
        const v = data[k] + data[k + 4] + data[k + 8192] + data[k + 8196]
        out[j + i] = 4 * Math.round(v / 16)
      }
      const k = start + 2048
      const a = data.readUInt32LE(k),
        b = data.readUInt32LE(k + 4),
        c = data.readUInt32LE(k + 8192),
        d = data.readUInt32LE(k + 8196)
      const bits = (a & b) | (c & d) | ((a | b) & (c | d))
      out.writeUInt32LE(bits >>> 0, j + 4 * half * w)
    }
  for (let row = height; row < height + 16; row++) data.copy(out, row * w * 4, row * 8192, row * 8192 + w * 4)
  return out
}

export async function packMobile(ids: string[], manifest: Record<string, { sha: string }>) {
  fs.mkdirSync(folder, { recursive: true })
  const digest: Record<string, string> = fs.existsSync(indexFile)
    ? JSON.parse(fs.readFileSync(indexFile, 'utf8'))
    : {}
  const queue = ids.filter(
    (id) => manifest[id].sha + mobileVersion !== digest[id] || !fs.existsSync(folder + id + '.webp'),
  )
  const count = queue.length
  let written = 0
  const save = () => {
    const temp = folder + 'index.partial'
    fs.writeFileSync(
      temp,
      JSON.stringify(
        Object.fromEntries(Object.entries(digest).sort(([a], [b]) => a.localeCompare(b))),
        null,
        2,
      ) + '\n',
    )
    fs.renameSync(temp, indexFile)
  }
  async function worker() {
    while (queue.length) {
      const id = queue.shift()!
      const path = root + id + '.webp'
      if (process.env.PARTIAL && (await sharp(path).metadata()).width !== 2048) continue
      const { data, info } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
      if (info.width !== 2048 || info.height < 19) throw Error('Rebuild lighting first for ' + id)
      const out = compressLighting(data, info.height - 16)
      const tmp = folder + id + '.partial'
      await sharp(out, { raw: { width: mobileWidth, height: info.height, channels: 4 } })
        .webp({ lossless: true, effort: 2, exact: true })
        .toFile(tmp)
      fs.renameSync(tmp, folder + id + '.webp')
      digest[id] = manifest[id].sha + mobileVersion
      if (++written % 64 === 0) {
        console.log(written, 'compact light maps')
        save()
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker))
  if (count) save()
  console.log('Wrote', written, 'compact light maps')
}
