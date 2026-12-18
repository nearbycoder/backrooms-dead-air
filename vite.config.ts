import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const lightVersion = createHash('sha256')
  .update(readFileSync(new URL('./public/light/index.json', import.meta.url)))
  .digest('hex')
  .slice(0, 10)
export default defineConfig({
  base: './',
  define: { 'import.meta.env.LIGHT_VERSION': JSON.stringify(lightVersion) },
  build: {
    target: 'es2022',
    assetsInlineLimit: 1024,
    chunkSizeWarningLimit: 750,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: 'three', test: /node_modules[\\\/]three[\\\/]build[\\\/]three\.module/ }],
        },
      },
    },
  },
  server: { host: '127.0.0.1', watch: { ignored: ['**/.work/**'] } },
})
