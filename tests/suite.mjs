// One isolated dev server for the integration suite. Tests use real browser
// input and a fresh process for each case so a failed launch can't poison the
// next case. Pass names to run a subset, e.g. npm run test:browser -- doors.
import { spawn } from 'node:child_process'
import { createServer } from 'vite'
import fs from 'node:fs'

const cases = [
  'site',
  'studies',
  'smoke',
  'stockroom',
  'swing',
  'monitors',
  'deck',
  'lift',
  'mezzanine',
  'platform',
  'return',
  'first-run',
  'mobile',
  'controller',
  'graphics',
  'staging',
  'lighting',
  'radiance',
  'exposure',
  'transport',
  'passages',
  'fixture-shadows',
  ['fixture-shadows', { BYTE: '1' }],
  'panels',
  'solar',
  'secondary',
  'hidden',
  'basin',
  'sampling',
  'coverage',
  'air',
  'scattering',
  'skies',
  'volumes',
  'meadow',
  'doors',
  'origin',
  'wakes',
  'incidents',
  'sills',
  'aperture',
  'exit-light',
  'portals',
  ['portals', { FAIL: '1', LEVEL: '0' }],
  'audio',
  'payphone',
  'recordings',
  'restart',
  'recovery',
  'resume',
  'survey',
  'channel',
  ['channel', { MOBILE: '1' }],
  'encounters',
  ['encounters', { DEFEND: '1' }],
  'hunters',
  'hunt',
  'explore',
  ['explore', { BONUS: '1' }],
]
const names = process.argv.slice(2)
const list = cases
  .map((entry) => (Array.isArray(entry) ? entry : [entry, {}]))
  .filter(([name]) => !names.length || names.includes(name))
if (!list.length) throw Error('No matching browser tests')
fs.mkdirSync('.work/shots', { recursive: true })
const server = await createServer({
  server: { host: '127.0.0.1', port: 5179, hmr: false, watch: null, open: false },
  logLevel: 'error',
})
await server.listen()
const failures = []
try {
  for (const [name, options] of list) {
    const label = [name, ...Object.entries(options).map(([k, v]) => k + '=' + v)].join(' ')
    console.log('\nRunning', label)
    const start = Date.now()
    const status = await new Promise((resolve, reject) => {
      const proc = spawn(process.execPath, ['tests/' + name + '.mjs'], {
        stdio: 'inherit',
        env: { ...process.env, SITE: server.resolvedUrls.local[0], ...options },
      })
      proc.once('error', reject)
      proc.once('close', resolve)
    })
    if (status !== 0) failures.push(label)
    console.log(status === 0 ? 'Passed' : 'Failed', label, ((Date.now() - start) / 1000).toFixed(1) + 's')
  }
} finally {
  await server.close()
}
console.log('Browser tests', list.length - failures.length, 'of', list.length, 'passed')
if (failures.length) throw Error(failures.join(', '))
