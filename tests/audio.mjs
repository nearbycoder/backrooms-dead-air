// Capture the production Web Audio graph with Chromium’s offline renderer.
// This checks actual L/R signal, including the compressor and convolution.
import assert from 'node:assert/strict'
import { browser, local, monitor } from './browser.mjs'
const b = await browser()
try {
  const p = await b.newPage()
  const errors = monitor(p)
  await p.goto(local)
  const report = await p.evaluate(async () => {
    const { Sound } = await import('/src/game/audio.ts')
    const { destinations } = await import('/src/world/outside/destinations.ts')
    const { outdoorEvent } = await import('/src/game/outdoor-sound.ts')
    const result = []
    const native = window.AudioContext
    const sr = 32000
    for (const place of [
      'yellow',
      'door-left',
      'door-shut',
      'door-right',
      'pool',
      'pipes',
      'hunt',
      ...destinations.map((d) => d.id),
      'left',
      'right',
      'mute',
    ]) {
      const context = new OfflineAudioContext(2, sr * 5, sr)
      window.AudioContext = function () {
        return context
      }
      const s = new Sound({ audio: place !== 'mute', volume: 0.68 })
      s.setMode('play')
      if (place.startsWith('door-')) {
        const spill =
          place === 'door-shut'
            ? []
            : [
                {
                  space: { zone: 'yellow', reverb: 0.24 },
                  mix: 0.39,
                  pan: place === 'door-left' ? -0.97 : 0.97,
                  source: 0,
                },
              ]
        s.ambient('store', 0.071, 2, 0, 0, 0, { spill })
      } else if (place === 'right' || place === 'left') {
        s.one('triangle', 877, 523, 0.12, 2.2, place === 'right' ? 0.9 : -0.9)
      } else if (destinations.some((d) => d.id === place)) {
        s.ambient('store', 0.081, 2, 0.2, 0, 0, { outside: place, source: { amount: 0.93, pan: 0.62 } })
        outdoorEvent(s, place, 0.93, 0.62)
        s.foot('store', 1, 0.4, false, place)
      } else if (place === 'hunt') {
        s.ambient('night', 0.29, 5, 0.89, 0.83, -0.51)
        s.alarm(true, -0.4)
      } else {
        s.ambient(place === 'mute' ? 'yellow' : place, 0.5, 5, 0.05)
        s.foot('yellow', 1.51, 0.41, place === 'pool')
      }
      const buf = await context.startRendering()
      let max = 0
      const channels = [0, 1].map((i) => {
        const ch = buf.getChannelData(i)
        let sum = 0
        for (const v of ch) {
          max = Math.max(max, Math.abs(v))
          sum += v * v
        }
        return Math.sqrt(sum / ch.length)
      })
      // Correlate with the fluorescent fundamental after the gain settles.
      const buzz = [0, 1].map((i) => {
        const channel = buf.getChannelData(i)
        let real = 0,
          imag = 0
        for (let n = sr; n < channel.length; n++) {
          const phase = (2 * Math.PI * 119.8 * n) / sr
          real += channel[n] * Math.cos(phase)
          imag += channel[n] * Math.sin(phase)
        }
        return Math.hypot(real, imag) / (channel.length - sr)
      })
      result.push({ place, left: channels[0], right: channels[1], peak: max, buzz })
    }
    window.AudioContext = native
    return result
  })
  for (const row of report) {
    const { place, left, right, peak } = row
    console.log(place, 'rms', left.toFixed(5), right.toFixed(5), 'peak', peak.toFixed(4))
    if (place === 'mute') {
      assert.equal(peak, 0)
      continue
    }
    assert.ok(peak > 0.001 && peak < 1, place + ' peak ' + peak)
    assert.ok(left + right > 0.001, place + ' quiet')
    if (place === 'left') assert.ok(left > right * 2)
    if (place === 'right') assert.ok(right > left * 2)
  }
  const buzz = report.filter((r) => r.place.startsWith('door-')).map((r) => r.buzz)
  console.log('Fluorescent hum through the door', buzz)
  for (const channel of [0, 1]) {
    const source = buzz[channel * 2]
    assert.ok(source[channel] > source[1 - channel] * 1.6)
    assert.ok(source[channel] > buzz[1][channel] * 1.45)
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
