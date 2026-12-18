export const defaults = {
  quality: -1,
  audio: true,
  narration: true,
  volume: 0.68,
  sensitivity: 1,
  fov: 69,
  bob: 0.73,
  film: 0.67,
  brightness: 1,
  bounce: true,
  subtitle: true,
  flashes: true,
  showStats: false,
  hdr: false,
  touch: false,
  invert: false,
  guide: false,
}
export type Preferences = typeof defaults
const bounds: Partial<Record<keyof Preferences, [number, number]>> = {
  volume: [0, 1],
  sensitivity: [0.25, 2.6],
  fov: [54, 95],
  bob: [0, 1],
  film: [0, 1],
  brightness: [0.51, 1.8],
  quality: [-1, 5],
}
export function readSettings(): Preferences {
  const prefs = { ...defaults }
  try {
    const raw = JSON.parse(localStorage.getItem('deadair.settings') || '{}')
    for (const [k, v] of Object.entries(defaults)) {
      const value = raw[k],
        range = bounds[k as keyof Preferences]
      if (
        typeof value !== typeof v ||
        (range && (!Number.isFinite(value) || value < range[0] || value > range[1]))
      )
        continue
      if (k === 'quality' && !Number.isInteger(value)) continue
      Object.assign(prefs, { [k]: value })
    }
  } catch {
    /* private browsing */
  }
  return prefs
}
export function saveSettings(p: Preferences) {
  try {
    localStorage.setItem('deadair.settings', JSON.stringify(p))
  } catch {
    /* session only */
  }
}
export const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E
export function stamp(seconds: number, frames = false) {
  const n = (x: number) => String(Math.floor(x)).padStart(2, '0')
  return (
    n(seconds / 3600) +
    ':' +
    n((seconds / 60) % 60) +
    ':' +
    n(seconds % 60) +
    (frames ? ':' + n((seconds * 24) % 24) : '')
  )
}
export const touchDevice = () => matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 1
