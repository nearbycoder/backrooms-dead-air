import fs from 'node:fs'
import { browser, local, monitor } from './browser.mjs'
const b = await browser()
try {
  const p = await b.newPage({
    viewport: { width: +(process.env.W || 1366), height: +(process.env.H || 768) },
  })
  const errors = monitor(p)
  fs.mkdirSync('.work/shots', { recursive: true })
  await p.goto(
    local + 'tests/lab.html?level=' + (process.env.LEVEL || 3) + (process.env.SOLO ? '&solo' : ''),
    { waitUntil: 'load' },
  )
  await p.waitForFunction(() => window.labReady, null, { timeout: 22000 })
  for (const [i, str] of process.argv.slice(2).entries()) {
    const [id, ...params] = str.split(',')
    const data = await p.evaluate(
      async ([id, args]) =>
        window.view(
          id,
          ...args.map((v) =>
            v === 'true' ? true : v === 'false' ? false : v === '' ? undefined : Number(v),
          ),
        ),
      [id, params],
    )
    console.log(id, data)
    await p.screenshot({
      path: '.work/shots/' + (process.env.PREFIX || '') + id + (params.length ? '-' + i : '') + '.jpg',
      quality: 95,
    })
    if (process.env.BENCH)
      console.log(await p.evaluate((n) => window.benchmark(n), Number(process.env.BENCH)))
    if (errors.length) throw Error('Page errors')
  }
} finally {
  await b.close()
}
