import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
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
