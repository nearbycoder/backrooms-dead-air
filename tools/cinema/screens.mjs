// A television in the world needs no separate decoder or audio track.
// Retain 12 frames per second on a single sheet. Store the mean linear
// color of each frame alongside it for light falling on nearby surfaces.
import { execFileSync } from 'node:child_process'
import { readdir, mkdir, writeFile, readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import sharp from 'sharp'
const width = 128,
  height = 96,
  columns = 12,
  rate = 12
const root = 'public/media/recordings/',
  dest = 'public/media/sets/'
await mkdir(dest, { recursive: true })
const linear = Array.from({ length: 256 }, (_, i) =>
  i <= 10 ? i / 3294.6 : ((i / 255 + 0.055) / 1.055) ** 2.4,
)
const entries = {}
for (const file of (await readdir(root)).filter((f) => /^tape-\w+\.mp4$/.test(f)).sort()) {
  const id = file.slice(5, -4)
  const raw = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-threads',
      '2',
      '-i',
      root + file,
      '-vf',
      'fps=' + rate + ',scale=' + width + ':' + height + ':flags=lanczos',
      '-pix_fmt',
      'rgb24',
      '-f',
      'rawvideo',
      '-',
    ],
    { maxBuffer: 12 * 1024 * 1024 },
  )
  const size = width * height * 3,
    count = raw.length / size,
    rows = Math.ceil(count / columns)
  if (rows * height > 2048 || !Number.isInteger(count) || count === 0) throw Error('Bad frame count ' + file)
  const img = Buffer.alloc(size * rows * columns)
  const colors = Buffer.alloc(count * 3)
  for (let i = 0; i < count; i++) {
    const x = i % columns,
      y = Math.floor(i / columns)
    const sum = [0, 0, 0]
    for (let j = 0; j < height; j++) {
      const offset = i * size + j * width * 3
      raw.copy(img, ((y * height + j) * columns + x) * width * 3, offset, offset + width * 3)
      for (let k = 0; k < width * 3; k++) sum[k % 3] += linear[raw[offset + k]]
    }
    for (let c = 0; c < 3; c++) colors[i * 3 + c] = Math.round(Math.sqrt(sum[c] / (width * height)) * 255)
  }
  const output = dest + id + '.webp'
  const info = await sharp(img, { raw: { width: columns * width, height: rows * height, channels: 3 } })
    .webp({ quality: 81, effort: 5 })
    .toFile(output)
  const bytes = await readFile(output)
  const sha = createHash('sha256').update(bytes).digest('hex').slice(0, 10)
  entries[id] = { rows, sha, light: colors.toString('base64') }
  console.log(id, count, info.size)
}
await writeFile(
  'src/engine/data/screens.json',
  JSON.stringify({ columns, rate, width, height, entries }, null, 2) + '\n',
)
