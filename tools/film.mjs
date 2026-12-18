import sharp from 'sharp'
const n = 512
const grain = Buffer.alloc(n * n),
  mask = Buffer.alloc(n * n * 4, 255)
let seed = 13
function rng() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
  return seed / 4294967296
}
for (let i = 0; i < grain.length; i++) {
  grain[i] = rng() * 256
  const alpha = rng() > 0.965 ? rng() * 152 : 255 - rng() * 17
  mask[i * 4 + 3] = alpha
}
for (let i = 0; i < 690; i++) {
  const x = rng() * n,
    y = rng() * n,
    d = 1 + rng() ** 3 * 8
  for (let k = 0; k < d * 2; k++) {
    const u = Math.floor(x + rng() * d),
      v = Math.floor(y + rng() * (0.5 + d * 0.21))
    mask[4 * (v * n + u) + 3] = rng() * 130
  }
}
await sharp(grain, { raw: { width: n, height: n, channels: 1 } })
  .resize(256, 256)
  .webp({ quality: 80 })
  .toFile('public/art/grain.webp')
await sharp(mask, { raw: { width: n, height: n, channels: 4 } })
  .webp({ alphaQuality: 56 })
  .toFile('public/art/print.webp')
