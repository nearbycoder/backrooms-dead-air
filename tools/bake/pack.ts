import fs from 'node:fs'
import { packMobile } from './compact'
const manifest = JSON.parse(fs.readFileSync('public/light/index.json', 'utf8'))
const ids = process.argv.slice(2)
await packMobile(ids.length ? ids : Object.keys(manifest), manifest)
