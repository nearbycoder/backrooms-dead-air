// Opening the game should fetch only the thirty meshes behind the shop door.
// Their bytes are identical to the selected Blender variants in the library.
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { packFor, decode } from '../src/engine/models'
import { videoStore } from '../src/world/store'
const items = videoStore().models
const inventory = items.map((m) => m.kind + '.' + (m.variant % 64))
for (const compact of [true, false]) {
  const variants = new Map<string, Buffer>()
  for (const [i, m] of items.entries()) {
    if (variants.has(inventory[i])) continue
    const { file, size, index } = packFor(m.kind, m.variant % 64, compact)
    const bytes = gunzipSync(readFileSync('public/geometry/' + file))
    const {
      v,
      i: start,
      ic,
    } = decode(new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), size)[index]
    variants.set(inventory[i], bytes.subarray(v - 4, start + ic * 2))
  }
  const pack = Buffer.concat([Buffer.from('DA01'), ...variants.values()])
  const file = 'public/geometry/' + (compact ? 'compact/' : '') + 'shop.mesh.gz'
  const compressed = gzipSync(pack, { level: 9 })
  console.log(file, variants.size, compressed.length)
  writeFileSync(file, compressed)
}
writeFileSync('src/engine/store-pack.json', JSON.stringify(inventory) + '\n')
