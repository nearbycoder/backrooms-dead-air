import { outdoorBed, outdoorEvent, outdoorDetails } from './outdoor-sound'
import type { EnvironmentSound } from './acoustics'
import type { Zone } from '../world/room'
import { clamp, random } from '../world/math'
import type { Preferences } from '../ui/config'
type Voice = {
  volume: GainNode
  filter: BiquadFilterNode
  pan: StereoPannerNode
  source: OscillatorNode | AudioBufferSourceNode
}
type Mix = (name: string, gain: number, pan?: number) => void
function indoorBed(
  v: Mix,
  zone: Zone,
  time: number,
  pressure: number,
  source?: { amount: number; pan: number },
  neighbor?: EnvironmentSound['neighbor'],
) {
  const wet = zone === 'pool',
    service = zone === 'pipes' || zone === 'garage',
    room = zone === 'yellow',
    quiet = zone === 'night' || zone === 'hotel'
  v('base', room ? 0.047 : 0.024)
  v(
    'hum',
    (room ? 0.019 : quiet ? 0.002 : 0.006) * (1 + 0.19 * Math.cos(0.51 * time)) +
      0.014 * (neighbor?.hum ?? 0),
    neighbor?.hum ? neighbor.pan : 0,
  )
  v('whine', room ? 0.007 : 0.002, 0.17)
  v('ground', (service ? 0.056 : 0.023) + pressure * 0.041)
  v('air', quiet ? 0.011 : 0.022, Math.sin(time * 0.19) * 0.25)
  v(
    'water',
    (wet ? 0.078 : service ? 0.007 : 0) + 0.061 * (neighbor?.water ?? 0),
    neighbor?.water ? neighbor.pan : 0.24,
  )
  v(
    'pumps',
    (service ? 0.074 : 0.015) + 0.059 * (neighbor?.machines ?? 0),
    neighbor?.machines ? neighbor.pan : -0.2,
  )
  v('tubes', room ? 0.014 : 0.005, -0.12)
  v('electric', (source?.amount ?? 0) * 0.057, source?.pan ?? 0)
}
// All ambience and foley are synthesized locally. Continuous voices stay alive
// across doors so reverb tails and machinery don't cut out at a room seam.
export class Sound {
  ctx?: AudioContext
  output!: GainNode
  dry!: GainNode
  send!: GainNode
  wet!: GainNode
  noise!: AudioBuffer
  voices: Record<string, Voice> = {}
  mode: 'menu' | 'play' | 'silence' = 'silence'
  outside?: string
  nextDetail = 0
  nextPulse = 0
  nextCreak = 14
  mains = 1
  onCaption?: (text: string) => void
  private pending?: AbortController
  recording?: AudioBufferSourceNode
  constructor(public prefs: Preferences) {}
  start() {
    if (!this.ctx) {
      const a = (this.ctx = new AudioContext())
      const limiter = a.createDynamicsCompressor()
      limiter.threshold.value = -15
      limiter.knee.value = 12
      limiter.ratio.value = 6
      limiter.attack.value = 0.004
      limiter.release.value = 0.23
      this.output = a.createGain()
      this.dry = a.createGain()
      this.output.gain.value = 0
      this.dry.connect(this.output)
      this.output.connect(limiter)
      limiter.connect(a.destination)
      this.send = a.createGain()
      this.wet = a.createGain()
      this.wet.gain.value = 0.26
      const reverb = a.createConvolver(),
        sampleRate = a.sampleRate
      const impulse = a.createBuffer(2, Math.floor(sampleRate * 2.46), sampleRate)
      const rng = random(143)
      for (let i = 0; i < 2; i++) {
        const c = impulse.getChannelData(i)
        for (let j = 0; j < c.length; j++) {
          const t = j / sampleRate
          c[j] = t > 0.018 ? (rng() - 0.5) * Math.exp(-t * 3.35) * (0.16 + 0.64 * Math.min(1, t * 20)) : 0
        }
      }
      reverb.buffer = impulse
      this.send.connect(reverb)
      reverb.connect(this.wet)
      this.wet.connect(this.output)
      this.dry.connect(this.send)
      this.noise = a.createBuffer(1, sampleRate * 4, sampleRate)
      const n = this.noise.getChannelData(0)
      for (let j = 0; j < n.length; j++) n[j] = rng() * 2 - 1
      for (const [key, type, hz, q] of [
        ['base', 'sine', 59.87, 1],
        ['hum', 'triangle', 119.8, 1],
        ['whine', 'sine', 241.2, 1],
        ['ground', 'sine', 41, 1],
        ['air', 'noise', 451, 0.61],
        ['tubes', 'noise', 2873, 4],
        ['water', 'noise', 953, 0.43],
        ['pumps', 'noise', 89, 6],
        ['electric', 'noise', 1343, 13],
        ['danger', 'sawtooth', 32, 1],
        ['pulse', 'sine', 61.18, 1],
        ['breath', 'noise', 631, 1.3],
      ] as const) {
        const v = this.voice(type, hz, q)
        this.voices[key] = v
        if (type === 'noise') (v.source as AudioBufferSourceNode).loop = true
        v.source.start()
      }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {})
    this.sync()
  }
  voice(type: OscillatorType | 'noise', hz: number, q = 1) {
    const a = this.ctx!,
      volume = a.createGain(),
      pan = a.createStereoPanner(),
      filter = a.createBiquadFilter()
    let source: OscillatorNode | AudioBufferSourceNode
    if (type === 'noise') {
      const n = a.createBufferSource()
      n.buffer = this.noise
      source = n
      filter.type = 'bandpass'
      filter.frequency.value = hz
    } else {
      const oscillator = a.createOscillator()
      oscillator.type = type
      oscillator.frequency.value = hz
      source = oscillator
      filter.type = 'lowpass'
      filter.frequency.value = Math.min(hz * 4.6, 11400)
    }
    filter.Q.value = q
    volume.gain.value = 0
    source.connect(filter)
    filter.connect(volume)
    volume.connect(pan)
    pan.connect(this.dry)
    return { source, filter, volume, pan }
  }
  sync() {
    const a = this.ctx
    if (!a) return
    const enabled = this.prefs.audio && this.mode !== 'silence'
    if (!enabled || this.mode !== 'play' || !this.prefs.narration) this.stopRecording()
    this.output.gain.setTargetAtTime(
      enabled ? this.prefs.volume * (this.mode === 'play' ? 0.98 : 0.67) : 0,
      a.currentTime,
      0.046,
    )
  }
  setMode(mode: Sound['mode']) {
    this.mode = mode
    if (mode !== 'silence') this.start()
    this.sync()
    if (mode === 'menu') this.ambient('yellow', 0.2, 0, 0)
  }
  one(
    type: OscillatorType | 'noise',
    hz: number,
    end: number,
    volume: number,
    duration: number,
    pan = 0,
    delay = 0,
    q = 1,
    attack = 0.009,
    endPan = pan,
  ) {
    if (!this.ctx || !this.prefs.audio || this.mode === 'silence') return
    const a = this.ctx,
      t = a.currentTime + delay
    const voice = this.voice(type, hz, q)
    const pitch = type === 'noise' ? voice.filter.frequency : (voice.source as OscillatorNode).frequency
    pitch.setValueAtTime(hz, t)
    pitch.exponentialRampToValueAtTime(Math.max(10, end), t + duration)
    voice.pan.pan.value = clamp(pan, -1, 1)
    if (endPan !== pan) {
      voice.pan.pan.setValueAtTime(clamp(pan, -1, 1), t)
      voice.pan.pan.linearRampToValueAtTime(clamp(endPan, -1, 1), t + duration)
    }
    voice.volume.gain.setValueAtTime(0, t)
    voice.volume.gain.linearRampToValueAtTime(volume, t + attack)
    voice.volume.gain.exponentialRampToValueAtTime(0.00001, t + duration)
    if (type === 'noise') voice.source.start(t, Math.random() * 0.9)
    else voice.source.start(t)
    voice.source.stop(t + duration + 0.03)
    voice.source.onended = () => {
      voice.pan.disconnect()
      voice.volume.disconnect()
      voice.source.disconnect()
      voice.filter.disconnect()
    }
  }
  click() {
    this.one('noise', 2330, 856, 0.068, 0.092)
    this.one('sine', 479, 289, 0.017, 0.098)
  }
  foot(zone: Zone, hard: number, side: number, wet = false, outside?: string) {
    const p = Math.random() * 0.21 + 0.89,
      n = clamp(0.53 + hard * 0.26, 0.53, 1.7)
    const natural = outside === 'farrow' || outside === 'camp' || outside === 'innings'
    const soft = outside
      ? natural || outside === 'last-train'
      : ['yellow', 'office', 'store', 'hotel'].includes(zone)
    if (outside === 'last-train' || natural) {
      this.one(
        'noise',
        p * (outside === 'last-train' ? 1846 : 3467),
        934,
        0.114 * n,
        0.311,
        side * 0.16,
        0.031,
        1.18,
        0.042,
      )
      this.one('noise', 563, 216, 0.14 * n, 0.226, side * 0.16, 0.074, 0.697)
    } else if (outside === 'relay' || outside === 'hollow-point') {
      this.one('triangle', p * 261, 89, 0.023 * n, 0.167, side * 0.153, 0.038)
    }
    this.one('sine', p * (soft ? 116 : 149), 42, 0.127 * n, 0.219, side * 0.07)
    this.one('noise', p * (soft ? 298 : 454), 133, 0.163 * n, 0.188, side * 0.1)
    this.one(
      'noise',
      p * (wet ? 2260 : soft ? 1149 : 1872),
      wet ? 722 : 447,
      (soft ? 0.047 : 0.088) * n,
      wet ? 0.521 : 0.217,
      side * 0.13,
      0.046,
      0.8,
      0.028,
    )
    if (wet)
      for (let i = 0; i < 6; i++) {
        const f = 339 + Math.random() * 1112
        this.one(
          'sine',
          f,
          f * 1.83,
          0.019,
          0.073,
          Math.random() * 0.44 - 0.22,
          0.052 + Math.random() * 0.206,
        )
      }
  }
  door(part: 'open' | 'close' | 'latch') {
    if (part === 'open') {
      this.one('noise', 3109, 581, 0.17, 0.064, -0.18)
      this.one('sine', 754, 532, 0.056, 0.086, -0.17, 0.012)
      this.one('noise', 1173, 246, 0.132, 0.17, -0.16, 0.081)
      this.one('sine', 227, 106, 0.095, 0.18, -0.11, 0.074)
      this.onCaption?.('The latch clicks. Fluorescent lights hum beyond the door.')
    }
    if (part === 'latch') {
      this.one('noise', 499, 61, 0.228, 0.266, 0)
      this.one('sine', 112, 41, 0.27, 0.392, 0)
      this.one('noise', 4751, 1532, 0.16, 0.082, -0.056, 0.07)
      this.one('triangle', 560, 393, 0.069, 0.123, -0.065, 0.062)
      this.onCaption?.('The lock snaps shut.')
      return
    }
    const open = part === 'open'
    this.one('noise', open ? 664 : 148, open ? 159 : 769, 0.04, 0.69, 0.27, 0.065, 0.56, 0.176)
    this.one('sine', open ? 577 : 746, open ? 811 : 485, 0.024, 0.52, 0.29, 0.12, 1, 0.161)
    this.one('triangle', open ? 278 : 349, open ? 357 : 215, 0.023, 0.57, 0.31, 0.18, 1, 0.165)
    if (!open) this.onCaption?.('The door swings shut.')
  }
  stopRecording() {
    this.pending?.abort()
    this.pending = undefined
    if (this.recording) {
      this.recording.stop()
      this.recording.disconnect()
      this.recording = undefined
      this.dry.gain.setTargetAtTime(1, this.ctx!.currentTime, 0.18)
    }
  }
  // Fetch on demand. A failed or slow voice line must never block play.
  async readRecording(id: string, onStart: (seconds: number, playhead: () => number | undefined) => void) {
    this.stopRecording()
    const a = this.ctx
    if (!a || !this.prefs.audio || !this.prefs.narration || this.mode !== 'play') return
    const ctl = (this.pending = new AbortController())
    const timeout = setTimeout(() => ctl.abort(), 5000)
    try {
      const response = await fetch('./media/recordings/' + id + '.mp3', { signal: ctl.signal })
      if (!response.ok) return
      const buffer = await a.decodeAudioData(await response.arrayBuffer())
      if (ctl.signal.aborted || this.pending !== ctl) return
      const src = (this.recording = a.createBufferSource())
      src.buffer = buffer
      src.connect(this.output)
      this.dry.gain.setTargetAtTime(0.63, a.currentTime, 0.21)
      src.onended = () => {
        src.disconnect()
        if (this.recording === src) {
          this.recording = undefined
          this.dry.gain.setTargetAtTime(1, a.currentTime, 0.34)
        }
      }
      const start = a.currentTime + 0.223
      src.start(start)
      onStart(buffer.duration + 0.58, () => (this.recording === src ? a.currentTime - start : undefined))
    } catch {
      // The on-screen transcript is independent of the download.
    } finally {
      clearTimeout(timeout)
      if (this.pending === ctl) this.pending = undefined
    }
  }
  pickup() {
    for (let j = 0; j < 3; j++) this.one('noise', 3061 - j * 812, 379, 0.18 - j * 0.038, 0.214, 0, j * 0.147)
    this.one('triangle', 89, 462, 0.041, 0.661, 0, 0.28)
  }
  ring(pan = 0) {
    for (let j = 0; j < 2; j++) {
      this.one('sine', 781, 776, 0.037, 0.525, pan, j * 0.291, 1, 0.039)
      this.one('sine', 911, 904, 0.031, 0.525, pan, j * 0.291, 1, 0.039)
    }
  }
  ticking(n: number, pan: number) {
    for (let j = 0; j < 3; j++) {
      const t = j * 0.139 + (j === 2 ? 0.087 : 0)
      this.one('noise', 3217, 1170, 0.19 * n, 0.123, pan, t, 3.7)
      this.one('sine', 1913 - j * 54, 132, 0.057 * n, 0.079, pan, t)
    }
  }
  scrabble(n: number, pan: number) {
    for (let j = 0; j < 8; j++) {
      const t = j * 0.058 + Math.random() * 0.022
      this.one('noise', 871 + j * 177, 326, 0.166 * n, 0.109, pan, t)
      this.one('sine', 173 + j * 37, 127, 0.039 * n, 0.069, pan, t)
    }
  }
  alarm(hit = false, pan = 0) {
    this.one('noise', hit ? 2200 : 849, 128, hit ? 0.42 : 0.196, hit ? 1.4 : 0.8, pan, 0, 1.4, 0.055)
    this.one('sawtooth', 117, hit ? 39 : 61, hit ? 0.114 : 0.047, hit ? 1.62 : 0.473, pan)
    this.one('sine', 121, 32, 0.26, 1.12, pan)
    for (let i = 0; i < 3; i++)
      this.one('triangle', 592 + i * 24, 89 + i * 63, hit ? 0.064 : 0.023, 0.71, pan, 0.04 * i, 1.2, 0.051)
  }
  ambient(
    zone: Zone,
    reverb: number,
    time: number,
    fatigue: number,
    pressure = 0,
    pan = 0,
    context?: EnvironmentSound,
  ) {
    const a = this.ctx
    if (!a) return
    const t = a.currentTime,
      wet = zone === 'pool'
    // Reuse the phase of the running oscillators when blending room tones.
    // A second opening adds gain and direction, never another audio graph.
    const fields = context?.spill?.map(({ space, mix, source, pan }) => {
      const gains: Record<string, number> = {}
      const sample: Mix = (name, level) => {
        gains[name] = level
      }
      if (space.exterior) outdoorBed(sample, space.exterior, source, pan, time)
      else indoorBed(sample, space.zone, time, 0)
      reverb += mix * ((space.reverb ?? 0.2) - reverb)
      return { mix, pan, gains }
    })
    const v = (name: string, level: number, pos = 0) => {
      if (fields?.length && name !== 'danger' && name !== 'pulse' && name !== 'breath') {
        for (const { mix, pan, gains } of fields) {
          const near = level * (1 - mix),
            far = (gains[name] ?? 0) * mix
          level = near + far
          pos = (near * pos + far * pan) / Math.max(0.00001, level)
        }
      }
      const voice = this.voices[name]
      if (
        name === 'base' ||
        name === 'tubes' ||
        name === 'hum' ||
        name === 'whine' ||
        name === 'pumps' ||
        name === 'electric'
      )
        level *= this.mains
      voice.volume.gain.setTargetAtTime(Math.max(0, level), t, 0.132)
      voice.pan.pan.setTargetAtTime(clamp(pos, -1, 1), t, 0.081)
    }
    const { outside, source, neighbor } = context ?? {}
    if (this.outside !== outside) {
      this.outside = outside
      this.nextCreak = time + (outside ? 6.113 : 17.511)
      this.nextDetail = time
    }
    v('breath', Math.max(0, (fatigue - 0.23) * 0.087) * (0.46 + 0.43 * Math.sin(time * (2.71 + fatigue))), 0)
    this.wet.gain.setTargetAtTime(0.04 + reverb * 0.74, t, 0.41)
    if (outside && source) {
      const { pan: pos, amount } = source
      outdoorBed(v, outside, amount, pos, time)
      if (this.mode === 'play') {
        if (time > this.nextDetail) this.nextDetail = outdoorDetails(this, outside, amount, pos, time)
        if (time > this.nextCreak) {
          outdoorEvent(this, outside, amount, pos)
          this.nextCreak = time + 14 + 22 * Math.random()
        }
      }
      return
    }
    indoorBed(v, zone, time, pressure, source, neighbor)
    v('danger', pressure * 0.037, pan)
    v('pulse', pressure * 0.057, -0.24)
    if (this.mode !== 'play') return
    if (pressure > 0.12 && t > this.nextPulse) {
      this.one('sine', 117, 52, pressure * 0.142, 0.22)
      this.one('sine', 96, 46, pressure * 0.108, 0.208, 0, 0.151)
      this.nextPulse = t + 1.2 - 0.79 * pressure
    }
    if (time > this.nextCreak) {
      const s = Math.random() < 0.5 ? -0.82 : 0.82
      if (wet) {
        this.one('noise', 2103, 392, 0.091, 0.68, s, 0, 1, 0.033)
        this.onCaption?.('A splash in the distance.')
      } else {
        this.one('noise', 437, 139, 0.13, 0.78, s, 0, 3)
        this.one('triangle', 268, 101, 0.036, 1.29, s, 0.07, 1, 0.109)
        this.onCaption?.(s > 0 ? 'A scrape to the right.' : 'A scrape to the left.')
      }
      this.nextCreak = time + 14 + Math.random() * 33
    }
  }
}
