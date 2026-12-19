import { messages } from '../../src/game/transmissions'
import { calls, records } from '../../src/game/tapes'
import { sites } from '../../src/world/sites'
import { mkdirSync, writeFileSync } from 'node:fs'

const out = '.work/speaker'
mkdirSync(out, { recursive: true })
const recordings = [
  ...Object.entries(records).map(([id, d]) => ({ file: 'tape-' + id, text: d.fragment, label: d.title })),
  ...sites.map((d) => ({ file: 'reel-' + d.zone, text: d.recording, label: d.title })),
]
writeFileSync(out + '/lines.json', JSON.stringify(recordings, null, 2) + '\n')
const replies = Object.entries(calls).map(([id, text]) => ({ file: 'call-' + id, text }))
messages.forEach((text, i) => replies.push({ file: 'channel-' + (i + 1), text }))
writeFileSync(out + '/calls.json', JSON.stringify(replies, null, 2) + '\n')
