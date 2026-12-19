// A separate transfer set keeps small devices from downloading and decoding
// full-size maps first. Derive these from the checked-in neutral materials.
import sharp from 'sharp'
import { mkdir, readdir } from 'node:fs/promises'
const base = 'public/materials/'
await mkdir(base + 'compact', { recursive: true })
for (const file of await readdir(base)) {
  if (!file.endsWith('.webp')) continue
  const normal = file.endsWith('-n.webp')
  await sharp(base + file)
    .resize(normal ? 256 : 512)
    .removeAlpha()
    .webp({ quality: normal ? 88 : 82, smartSubsample: normal })
    .toFile(base + 'compact/' + file)
}
