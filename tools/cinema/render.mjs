import { createServer } from 'vite'
import { browser, monitor } from '../../tests/browser.mjs'
import { edit } from './edit.mjs'
import fs from 'node:fs'
const draft = !!process.env.DRAFT
const sizes = draft ? { width: 864, height: 486 } : { width: 1920, height: 1080 }
const out = '.work/cinema/' + (draft ? 'draft' : 'frames')
fs.mkdirSync(out, { recursive: true })
const selection = process.argv.slice(2)
const server = await createServer({
  server: { port: 5181, strictPort: true, host: '127.0.0.1', hmr: false, watch: null },
})
await server.listen()
const b = await browser()
try {
  const p = await b.newPage({ viewport: sizes })
  const errors = monitor(p)
  await p.goto('http://127.0.0.1:5181/tests/lab.html?level=' + (draft ? 3 : 5))
  await p.waitForFunction(() => window.labReady)
  await p.evaluate(async () => {
    window.camera = await import('/tools/cinema/camera.mjs')
    await camera.init()
  })
  for (const s of edit) {
    if (selection.length && !selection.includes(s.name)) continue
    await p.evaluate((name) => window.camera.setup(name), s.name)
    const frames = draft
      ? [Math.min(6, s.frames - 1), Math.floor(s.frames * 0.55), s.frames - 5]
      : Array.from({ length: s.frames }, (_, i) => i)
    for (const [i, frame] of frames.entries()) {
      const bytes = await p.evaluate((n) => window.camera.capture(n), frame)
      const file = draft ? s.name + '-' + i : String(s.start + frame).padStart(4, '0')
      fs.writeFileSync(out + '/' + file + '.jpg', Buffer.from(bytes, 'base64'))
    }
    console.log(s.name, s.frames, s.start, Math.round(performance.now() / 1000) + 's')
    if (errors.length) throw Error(errors.join('\n'))
  }
} finally {
  await b.close()
  await server.close()
}
