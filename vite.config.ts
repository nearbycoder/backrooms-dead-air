import { defineConfig } from 'vite'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
// Re-rendering a shot or revising a caption should also invalidate
// cached posters, gallery stills and video byte ranges on static hosts.
const media = new URL('./public/media/', import.meta.url)
const cut = createHash('sha256')
for (const file of readdirSync(media, { recursive: true, encoding: 'utf8' }).sort()) {
  if (/\.(mp4|webp|vtt)$/.test(file)) cut.update(file).update(readFileSync(new URL(file, media)))
}
const mediaVersion = cut.digest('hex').slice(0, 10)
// The comparison gallery is independent from the game and its media.
const frames = new URL('./public/lighting/frames/', import.meta.url)
const gallery = createHash('sha256')
for (const file of readdirSync(frames).sort())
  if (file.endsWith('.webp')) gallery.update(file).update(readFileSync(new URL(file, frames)))
const meshVersion = createHash('sha256')
  .update(readFileSync(new URL('./public/geometry/library.json', import.meta.url)))
  .update(readFileSync(new URL('./public/geometry/compact/library.json', import.meta.url)))
  .update(readFileSync(new URL('./src/engine/store-pack.json', import.meta.url)))
  .digest('hex')
  .slice(0, 10)
const passageVersion = createHash('sha256')
  .update(readFileSync(new URL('./public/light/reach/index.json', import.meta.url)))
  .digest('hex')
  .slice(0, 10)
const lightVersion = createHash('sha256')
  .update(readFileSync(new URL('./public/light/index.json', import.meta.url)))
  .update(readFileSync(new URL('./tools/bake/compact.ts', import.meta.url)))
  .digest('hex')
  .slice(0, 10)
export default defineConfig({
  base: './',
  define: {
    'import.meta.env.MEDIA_VERSION': JSON.stringify(mediaVersion),
    'import.meta.env.STUDY_VERSION': JSON.stringify(gallery.digest('hex').slice(0, 10)),
    'import.meta.env.MESH_VERSION': JSON.stringify(meshVersion),
    'import.meta.env.LIGHT_VERSION': JSON.stringify(lightVersion),
    'import.meta.env.PASSAGE_VERSION': JSON.stringify(passageVersion),
  },
  build: {
    target: 'es2022',
    assetsInlineLimit: 1024,
    chunkSizeWarningLimit: 750,
    rolldownOptions: {
      input: { game: 'index.html', studies: 'lighting/index.html' },
      output: {
        codeSplitting: {
          groups: [{ name: 'three', test: /node_modules[\\\/]three[\\\/]build[\\\/]three\.module/ }],
        },
      },
    },
  },
  server: { host: '127.0.0.1', watch: { ignored: ['**/.work/**', '**/public/light/**'] } },
})
