import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
const cuts = JSON.parse(fs.readFileSync('tools/cinema/cuts.json', 'utf8'))
const lines = JSON.parse(fs.readFileSync('.work/speaker/lines.json', 'utf8'))
const stamp = (t) => '00:00:' + t.toFixed(3).padStart(6, '0')
for (const { file, text } of lines) {
  const base = 'public/media/recordings/' + file
  const duration = Number(
    execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', base + '.mp3'],
      { encoding: 'utf8' },
    ),
  )
  const times = [0.074, ...cuts[file], duration - 0.068]
  const words = text.split(/(?<=\.) /g)
  if (times.length !== words.length + 1) throw Error(file)
  const cues = words.map((line, i) => stamp(times[i]) + ' --> ' + stamp(times[i + 1]) + '\n' + line)
  fs.writeFileSync(base + '.vtt', 'WEBVTT\n\n' + cues.join('\n\n') + '\n')
}
