import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { poseMeshes } from './hunters'
import { poseCount } from '../../src/engine/hunter-light'

const { header, meshes, counts } = poseMeshes()
const path = '.work/bake/hunters'
fs.mkdirSync('.work/bake', { recursive: true })
fs.writeFileSync(path + '.mesh', meshes)
execFileSync(
  process.env.BLENDER || 'blender',
  [
    '-b',
    '--factory-startup',
    '-t',
    '4',
    '--python-exit-code',
    '1',
    '--python',
    'tools/bake/contact.py',
    '--',
    path + '.mesh',
    path + '.bin',
  ],
  { stdio: 'inherit' },
)
const coefficients = fs.readFileSync(path + '.bin')
if (coefficients.byteLength !== counts.reduce((a, b) => a + b, 0) * poseCount)
  throw Error('Missing lighting samples')
fs.writeFileSync('src/engine/data/hunters.bin', Buffer.concat([header, coefficients]))
console.log('Baked contact for', counts, coefficients.length, 'samples')
