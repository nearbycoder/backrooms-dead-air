export type V = [number, number, number]
export type P = [number, number]
export const X: V = [1, 0, 0],
  Y: V = [0, 1, 0],
  Z: V = [0, 0, 1]
export const TAU = Math.PI * 2
export const Q = Math.PI / 2
export function hash(...v: number[]) {
  let a = 1779033703
  for (const n of v) {
    a = Math.imul(a ^ n, 3432918353)
    a = (a << 13) | (a >>> 19)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507)
  a = Math.imul(a ^ (a >>> 13), 3266489909)
  return (a ^ (a >>> 16)) >>> 0
}
const step = 0x6d2b79f5
function sample(t: number) {
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
// Jump to a particular draw without allocating a generator and its helpers.
export function randomAt(seed: number, n: number) {
  return sample((seed + Math.imul(step, n + 1)) | 0)
}
export function random(seed: number) {
  const next = () => sample((seed = (seed + step) | 0))
  return Object.assign(next, {
    range: (lo: number, hi: number) => lo + (hi - lo) * next(),
    int: (n: number) => Math.floor(n * next()),
    pick: <T>(a: readonly T[]) => a[Math.floor(next() * a.length)],
    sign: () => (next() < 0.5 ? -1 : 1),
  })
}
export type Rng = ReturnType<typeof random>
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(x, b))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t))
export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const mul = (a: V, n: number): V => [a[0] * n, a[1] * n, a[2] * n]
export const len = (a: V) => Math.sqrt(a[0] ** 2 + a[1] ** 2 + a[2] ** 2)
export const unit = (a: V) => mul(a, 1 / (len(a) || 1))
export const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const rot = (a: V, yaw: number): V => [
  a[0] * Math.cos(yaw) + a[2] * Math.sin(yaw),
  a[1],
  -a[0] * Math.sin(yaw) + a[2] * Math.cos(yaw),
]
export const turn = (x: number, z: number, yaw: number): P => [
  x * Math.cos(yaw) + z * Math.sin(yaw),
  -x * Math.sin(yaw) + z * Math.cos(yaw),
]
export function rgb(hex: number): V {
  return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255]
}
export function linear(hex: number): V {
  return rgb(hex).map((c) => Math.pow(c, 2.2)) as V
}
export function textSeed(name: string) {
  return hash(...Array.from(name, (s) => s.charCodeAt(0)))
}
