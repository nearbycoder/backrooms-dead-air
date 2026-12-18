// The slider caps actual rendered pixels, independently of CSS size and DPR.
// Auto starts conservatively, then follows sustained frame times with hysteresis.
export const presets = [
  {
    name: 'Phone',
    pixels: 350_000,
    mirror: 0,
    sun: 512,
    torch: 256,
    probes: 0,
    bounce: 0,
    ao: 0,
    volume: 0,
    grit: 0.12,
    distance: 25,
  },
  {
    name: 'Low',
    pixels: 680_000,
    mirror: 0.28,
    sun: 768,
    torch: 384,
    probes: 32,
    bounce: 0,
    ao: 3,
    volume: 3,
    grit: 0.3,
    distance: 29,
  },
  {
    name: 'Balanced',
    pixels: 1_350_000,
    mirror: 0.42,
    sun: 1024,
    torch: 512,
    probes: 64,
    bounce: 16,
    ao: 5,
    volume: 5,
    grit: 0.55,
    distance: 33,
  },
  {
    name: 'High',
    pixels: 2_400_000,
    mirror: 0.56,
    sun: 1536,
    torch: 768,
    probes: 96,
    bounce: 32,
    ao: 8,
    volume: 8,
    grit: 0.78,
    distance: 37,
  },
  {
    name: 'Ultra',
    pixels: 4_600_000,
    mirror: 0.75,
    sun: 2048,
    torch: 1024,
    probes: 128,
    bounce: 48,
    ao: 12,
    volume: 12,
    grit: 1,
    distance: 41,
  },
  {
    name: 'Native',
    pixels: Infinity,
    mirror: 1,
    sun: 3072,
    torch: 1536,
    probes: 192,
    bounce: 64,
    ao: 16,
    volume: 16,
    grit: 1,
    distance: 46,
  },
]
export type Preset = (typeof presets)[number]
export function qualitySize(level: number, w: number, h: number, dpr: number, limit = 8192, scale = 1) {
  w = Math.max(1, w)
  h = Math.max(1, h)
  const ratio = Math.min(dpr, Math.sqrt(presets[level].pixels / (w * h)), limit / Math.max(w, h)) * scale
  return {
    width: Math.max(2, Math.floor((w * ratio) / 2) * 2),
    height: Math.max(2, Math.floor((h * ratio) / 2) * 2),
  }
}
export function initialLevel() {
  const mobile = matchMedia('(pointer:coarse)').matches
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8
  if (memory < 4 || navigator.hardwareConcurrency <= 3) return 0
  if (mobile) return memory >= 6 ? 1 : 0
  if (navigator.hardwareConcurrency >= 10 && memory >= 6) return 3
  return 2
}
export class Adaptive {
  private samples: number[] = []
  private seconds = 0
  private fast = 0
  private cooldown = 1.35
  private hold = 0
  private reductions = 0
  get scale() {
    return [1, 0.77, 0.59][this.reductions]
  }
  clear() {
    this.cooldown = 1.35
    this.samples = []
    this.seconds = 0
    this.fast = this.hold = this.reductions = 0
  }
  update(dt: number, level: number) {
    if (!Number.isFinite(dt) || dt > 0.8 || dt <= 0) return level
    this.hold = Math.max(0, this.hold - dt)
    if (this.cooldown > 0) {
      this.cooldown -= dt
      return level
    }
    this.samples.push(dt)
    this.seconds += dt
    if (this.samples.length < 9 || (this.samples.length < 60 && this.seconds < 1.05)) return level
    const ms = this.samples.sort((a, b) => a - b)[Math.floor(this.samples.length * 0.64)] * 1000
    const elapsed = this.seconds
    this.samples = []
    this.seconds = 0
    // Short stalls (loading a new area, shader compilation) should not change
    // the picture. Wait a full minute before retrying a level that proved slow.
    if (ms > 29 && (level > 0 || this.reductions < 2)) {
      this.cooldown = ms > 56 ? 0.67 : 2.13
      this.fast = 0
      this.hold = 60
      if (level === 0) this.reductions++
      return Math.max(0, level - (ms > 66 ? 2 : 1))
    }
    if (ms < 17.75 && level < 4 && this.hold <= 0) this.fast += elapsed
    else this.fast = 0
    if (this.fast >= 10) {
      this.fast = 0
      this.cooldown = 4
      if (this.reductions) {
        this.reductions--
        return level
      }
      return level + 1
    }
    return level
  }
}
