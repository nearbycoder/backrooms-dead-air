import { createServer } from 'vite'
import { browser, monitor } from '../../tests/browser.mjs'
import { takes } from './takes.mjs'
import { fps } from './edit.mjs'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'

const draft = !!process.env.DRAFT
const selection = process.argv.slice(2)
const server = await createServer({
  server: { port: 5183, strictPort: true, host: '127.0.0.1', hmr: false, watch: null },
})
await server.listen()
const dir = 'public/media/recordings'
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 720, height: 540 } })
  const errors = monitor(p)
  await p.goto('http://127.0.0.1:5183/tests/lab.html?level=3')
  await p.waitForFunction(() => window.labReady)
  await p.evaluate(async () => {
    const { edit, fps } = await import('/tools/cinema/edit.mjs')
    const { init, setup, shoot } = await import('/tools/cinema/camera.mjs')
    const canvas = document.createElement('canvas')
    canvas.width = 720
    canvas.height = 540
    const c = canvas.getContext('2d', { alpha: false })
    const { Creature } = await import('/src/engine/creature.ts')
    let offset, number, master, actor, actorPos
    await init()
    window.stageTape = async ([name, n, camera, frames, start]) => {
      const [id, from, to, walk] = camera
      edit.push({ name, id, from, to, walk, frames, start })
      if (actor) {
        actor.dispose()
        actor = undefined
      }
      await setup(name)
      actorPos =
        name === 'tape-hotel-1'
          ? [4.262, 0, 0.651, 0.063]
          : name === 'reel-night-1'
            ? [0.58, 0, -9.927, 3.21]
            : undefined
      if (actorPos) {
        const plate = window.g.active
        actor = new Creature('attendant', window.decor.find((d) => d.plate === plate).mobile)
        await actor.ready
        actor.attach(window.g.scene)
      }
      offset = start
      number = (n % 8) + 1
      master = n >= 8
    }
    window.frameTape = (i) => {
      const f = offset + i
      if (actor) {
        actor.place(...actorPos, 0)
        actor.pose({
          time: f / fps,
          phase: 0,
          speed: 0,
          perch: 0,
          alert: 0.282,
          attack: 0,
          recoil: 0,
          watch: master ? 0 : 0.92,
        })
      }
      shoot(i)
      c.save()
      c.fillStyle = '#090c09'
      c.fillRect(0, 0, 720, 540)
      const y = i < 4 ? Math.round(Math.sin(i * 11.62) * 2) : 0
      c.filter = master ? 'saturate(62%) contrast(114%) sepia(7%)' : 'saturate(77%) contrast(106%)'
      c.drawImage(window.g.gl.domElement, 0, y)
      c.filter = 'none'
      c.fillStyle = '#1314081c'
      for (let dy = 0; dy < 540; dy += 3) c.fillRect(0, dy, 720, 1)
      const pad = (v) => String(Math.floor(v)).padStart(2, '0')
      c.shadowColor = '#070707'
      c.shadowOffsetX = 2
      c.shadowOffsetY = 2
      c.shadowBlur = 3
      c.fillStyle = '#ebe8d9'
      c.font = '500 19px "IBM Plex Mono"'
      c.fillText((master ? 'MASTER ' : 'VHS-C  ') + pad(number), 37, 50)
      c.fillText('OCT. 14  1998', 36, 507)
      c.textAlign = 'right'
      c.fillText(
        '11:' + pad((number * 3 + (master ? 26 : 0)) % 60) + ':' + pad(11 + f / fps) + ' PM',
        681,
        507,
      )
      if (f < 27) c.fillText('▶ PLAY', 681, 50)
      c.restore()
      return canvas.toDataURL('image/jpeg', 0.963).split(',')[1]
    }
  })
  for (const [index, name] of Object.keys(takes).entries()) {
    if (selection.length && !selection.includes(name)) continue
    const audio = dir + '/' + name + '.mp3'
    const output = '.work/cinema/' + name
    fs.mkdirSync(output, { recursive: true })
    const duration = Number(
      execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', audio], {
        encoding: 'utf8',
      }),
    )
    const cut = Math.ceil(duration * fps * 0.51)
    for (const [side, take] of takes[name].entries()) {
      const length = side ? Math.ceil(duration * fps) - cut : cut,
        start = side ? cut : 0
      await p.evaluate((info) => window.stageTape(info), [name + '-' + side, index, take, length, start])
      const frames = draft ? [2, Math.round(length / 2), length - 2] : Array.from({ length }, (_, i) => i)
      for (const [n, i] of frames.entries()) {
        const data = await p.evaluate((i) => window.frameTape(i), i)
        const dest = draft
          ? '.work/shots/' + name + '-' + side + '-' + n
          : output + '/' + String(i + start).padStart(4, '0')
        fs.writeFileSync(dest + '.jpg', Buffer.from(data, 'base64'))
      }
    }
    if (errors.length) throw Error(errors.join('\n'))
    if (!draft)
      execFileSync(
        'ffmpeg',
        [
          '-y',
          '-v',
          'error',
          '-framerate',
          String(fps),
          '-i',
          output + '/%04d.jpg',
          '-i',
          audio,
          '-vf',
          'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
          '-c:v',
          'libx264',
          '-threads',
          '4',
          '-preset',
          'medium',
          '-crf',
          '21',
          '-maxrate',
          '1000k',
          '-bufsize',
          '1250k',
          '-colorspace',
          'bt709',
          '-c:a',
          'aac',
          '-b:a',
          '72k',
          '-movflags',
          '+faststart',
          '-shortest',
          dir + '/' + name + '.mp4',
        ],
        { stdio: 'inherit' },
      )
    console.log(name, duration, Math.round(performance.now() / 1000))
  }
} finally {
  await b.close()
  await server.close()
}
