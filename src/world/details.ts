import { Room, place, normal } from './room'
import { Q, rot, add, mul, len } from './math'
import { paint, steel, light, steelPipe, brass, black, dark, wood, recolor } from './surfaces'

export function droppedPanel(r: Room, x: number, z: number, h = r.h) {
  const a = r.r.range(-0.2, 0.2)
  r.box(x, h - 0.014, z, 1.19, 0.037, 0.593, black)
  r.box(x, h - 0.034, z + 0.295, 1.26, 0.045, 0.035, steelPipe)
  for (let i = 0; i < 3; i++)
    r.wire(
      [x + r.r.range(-0.44, 0.5), h - 0.043, z - 0.209],
      [x + r.r.range(-0.53, 0.52), h - r.r.range(0.1, 0.71), z + 0.13],
      r.r.range(0.2, 0.85),
      0.0085,
    )
  r.box(x + 0.23, 0.019, z - 0.21, 1.16, 0.036, 0.57, recolor(r.spec.top, 0xb6ae90), a)
  r.scatter(x, z, 1.96, 220)
}
export function sockets(r: Room) {
  const ivory = paint(0xc2bca3)
  for (const f of r.rects.slice()) {
    if (
      !f.map ||
      f.m !== r.spec.wall ||
      f.p[1] - len(f.v) / 2 > 0.02 ||
      Math.abs(f.v[1]) < 2.2 ||
      len(f.u) < 1.5 ||
      r.r() < 0.56
    )
      continue
    const n = normal(f)
    const a = Math.atan2(n[0], n[2]),
      p = add(f.p, mul(f.u, r.r.range(-0.37, 0.37)))
    if (Math.abs(p[0]) > 11.87 || Math.abs(p[2]) > 11.87) continue
    p[1] = 0.334
    r.box(...add(p, mul(n, 0.009)), 0.081, 0.129, 0.017, ivory, a)
    for (const dy of [-0.029, 0.029]) {
      for (const dx of [-0.009, 0.009]) {
        const k = add(add(p, mul(n, 0.019)), rot([dx, dy, 0.001], a))
        r.box(...k, 0.004, 0.017, 0.003, dark, a)
      }
      r.box(...add(add(p, mul(n, 0.019)), [0, dy - 0.018, 0]), 0.008, 0.006, 0.003, dark, a)
    }
    if (r.r() < 0.15)
      r.wire(
        add(p, mul(n, 0.023)),
        add([p[0], 0.04, p[2]], rot([r.r.range(-0.33, 0.35), 0, 0.28], a)),
        0.096,
        0.007,
      )
  }
}
export function vent(r: Room, x: number, z: number, h = r.h) {
  r.box(x, h - 0.024, z, 0.605, 0.045, 0.609, steel(0x928e7b))
  for (let j = 0; j < 5; j++) {
    const s = 0.54 - j * 0.086
    r.box(x, h - 0.049 - j * 0.009, z, s, 0.013, s, j % 2 ? steel(0x968e7c) : dark)
  }
}
export function fluorescents(
  r: Room,
  spacing = 4.8,
  color = 0xffefc0,
  power = 19,
  variance = 0.23,
  off = 0.16,
  exclude?: (x: number, z: number) => boolean,
) {
  for (let x = -9.6; x < 11; x += spacing) {
    for (let z = -9.3; z < 11; z += spacing) {
      if (exclude?.(x, z)) continue
      if (
        r.solids.some(
          (s) =>
            Math.abs(x - s.x) < s.sx + 0.57 && Math.abs(z - s.z) < s.sz + 0.26 && s.top >= r.h - 0.1 && !s.a,
        )
      )
        continue
      if (r.r() < off) {
        if (r.r() < 0.24) vent(r, x, z)
        else if (r.r() < 0.38) r.lamp(x, z, 0.039, 0xbab9ad)
        continue
      }
      r.lamp(x, z, power * r.r.range(1 - variance, 1 + variance), r.r() < 0.12 ? 0xe8f2e6 : color)
    }
  }
}
export function chairStack(r: Room, x: number, z: number, amount = 14, high = r.h) {
  const n = Math.max(1, amount - 1)
  for (let i = 0; i < amount; i++) {
    const f = i / n,
      y = high * f * 0.95
    const angle = i * 2.38
    const pitch = i === 0 ? 0 : r.r.pick([0, Math.PI, Q, -Q]) + r.r.range(-0.43, 0.43)
    const reach = i === 0 ? 0 : 0.14 + r.r() * 0.276
    const roll = i === 0 ? 0 : r.r.range(-0.81, 0.81)
    r.model(
      'chair',
      x + Math.cos(angle) * reach,
      Math.max(i === 0 ? 0 : 0.14, y - 0.08) + 0.43 * (1 - Math.cos(pitch)),
      z + Math.sin(angle) * reach,
      angle,
      i % 8,
      [1, 1, 1],
      pitch,
      roll,
    )
    if (i % 3 === 0) r.box(x, y + 0.43, z, 0.39, 0.077, 0.4, wood, angle, false, true)
  }
  r.shade(x, z, 1.43, 1.15, 0.88)
  r.shade(x, z, 0.63, 0.6, 0.73, 0.012)
  r.block(x, z, 1.03, 1.04, 0, high)
  r.scatter(x, z, 1.83, 183, 1)
  r.perches.push(place(x + 0.72, z, high * 0.66))
}
export const dims: Record<string, [number, number, number]> = {
  tractor: [1.793, 1.681, 3.343],
  case: [0.62, 0.476, 0.236],
  cycle: [1.693, 1.06, 0.39],
  skiff: [1.723, 0.715, 3.816],
  chair: [0.48, 0.89, 0.49],
  officechair: [0.61, 1.04, 0.61],
  carton: [0.54, 0.39, 0.45],
  file: [0.53, 1.43, 0.62],
  locker: [0.56, 1.94, 0.54],
  sofa: [1.88, 0.91, 0.84],
  desk: [1.49, 0.77, 0.76],
  table: [1.22, 0.74, 0.84],
  bed: [1.84, 1.16, 2.12],
  shelf: [1.71, 1.96, 0.67],
  bookcase: [1.2, 1.88, 0.44],
  lamp: [0.46, 1.69, 0.46],
  plant: [0.47, 1.25, 0.47],
  bench: [1.91, 0.84, 0.55],
  vendor: [0.94, 1.93, 0.89],
  rack: [0.71, 1.41, 0.71],
  bin: [0.4, 0.63, 0.4],
  cart: [1.04, 1.12, 0.61],
  fan: [0.49, 1.54, 0.49],
  barrel: [0.64, 0.94, 0.64],
  boiler: [1.02, 2.11, 1.02],
  pallet: [1.3, 0.16, 1.07],
  dolly: [0.66, 1.21, 0.59],
  washer: [0.75, 1.02, 0.77],
  tvstand: [1.2, 0.56, 0.57],
  stool: [0.37, 0.67, 0.37],
  cone: [0.45, 0.73, 0.45],
  pram: [1.07, 1.07, 0.65],
  piano: [1.57, 1.39, 0.69],
  gurney: [1.89, 0.97, 0.73],
  cabinet: [1.41, 0.96, 0.54],
  arcade: [0.82, 1.81, 0.86],
  hydrant: [0.45, 0.91, 0.45],
  car: [1.83, 1.54, 4.48],
}
export function prop(
  r: Room,
  kind: string,
  x: number,
  z: number,
  a = 0,
  y = 0,
  variant = r.r.int(64),
  s = 1,
  collide = true,
) {
  const [w, h, d] = dims[kind] ?? [0.48, 0.6, 0.41]
  r.model(kind, x, y, z, a, variant, [s, s, s])
  if (collide) r.block(x, z, w * s * 0.96, d * s * 0.96, y, y + h * s, a, h * s < 0.19)
  r.shade(x, z, w * s * 0.83, d * s * 0.86, 0.63, y + 0.006, a)
  if (w > 0.67 && h > 0.47) {
    const fy = kind === 'table' || kind === 'desk' ? 0.066 : h * 0.7
    r.box(
      x,
      y + (h - fy * 0.5) * s * 0.92,
      z,
      w * s * 0.92,
      fy * s,
      d * s * 0.92,
      recolor(r.spec.wall, 0x75614a),
      a,
      false,
      true,
    )
    r.rects.slice(-6).forEach((f) => (f.back = true))
  }
  return y + h * s
}
export function tapeTable(r: Room, x: number, z: number, a = 0) {
  prop(r, 'tvstand', x, z, a)
  const t = (dx: number, dy: number, dz: number) => add([x, 0.56, z], rot([dx, dy, dz], a))
  r.model('crt', ...t(-0.214, 0, -0.027), a, 1, [0.86, 0.86, 0.86]).station = 'tape'
  r.model('vcr', ...t(0.311, 0, 0), a, 3, [0.83, 0.83, 0.83])
  r.wire(t(-0.11, 0.06, -0.19), t(0.34, -0.46, -0.4), 0.12, 0.012)
  const [tx, ty, tz] = t(0.3, 0.115, 0.054)
  r.tapes.push(place(tx, tz, ty, a))
  r.area(t(0.02, 0.38, 0.23), rot([0.62, 0, 0], a), [0, 0.37, 0], 0x92e7fd, 3.4, false)
  r.tapeLight = r.lamps[r.lamps.length - 1]
  // Reserve one of the baked visibility bits for the interactive tube.
  if (r.lamps.length > 31) r.lamps.unshift(r.lamps.pop()!)
}
export function landing(r: Room, x: number, z: number, a = 0, floor = 0) {
  const t = (dx: number, y: number, dz: number) => add([x, floor, z], rot([dx, y, dz], a))
  const casing = steel(0x736d60, 0.55)
  r.mass(x, floor + 1.32, z, 2.46, 2.64, 0.44, casing, a)
  for (const s of [-1, 1]) {
    r.box(...t(s * 1.065, 1.18, 0.305), 0.314, 2.36, 0.17, casing, a)
    r.box(...t(s * 0.924, 1.174, 0.363), 0.054, 2.348, 0.108, dark, a)
    r.box(...t(s * 1.001, 1.174, 0.392), 0.024, 2.348, 0.017, brass, a)
  }
  r.box(...t(0, 2.33, 0.32), 1.87, 0.068, 0.184, dark, a)
  r.box(...t(0, 0.011, 0.391), 1.88, 0.022, 0.321, steelPipe, a)
  for (const offset of [0.462, 0.515]) r.box(...t(0, 0.025, offset), 1.86, 0.011, 0.023, dark, a)
  r.sign('lift', ...t(0, 2.495, 0.248), 0.54, 0.171, a, 1.01)
  r.box(...t(1.111, 1.39, 0.389), 0.139, 0.32, 0.043, dark, a)
  r.box(...t(1.111, 1.39, 0.416), 0.064, 0.034, 0.015, light(0xff6533, 2.3), a)
  const [dx, , dz] = t(0, 0, 0.42)
  r.lifts.push(place(dx, dz, floor + 1.35, a))
}
export function payphone(r: Room, x: number, z: number, a = 0) {
  const t = (dx: number, y: number, dz: number) => add([x, 0, z], rot([dx, y, dz], a))
  r.mass(x, 1.05, z, 0.71, 2.1, 0.32, paint(0x16495c), a)
  r.box(...t(0, 1.31, 0.23), 0.45, 0.72, 0.16, steel(0x878580), a)
  r.sign('phone', ...t(0, 1.9, 0.176), 0.605, 0.175, a, 0.69)
  r.box(...t(-0.129, 1.4, 0.335), 0.067, 0.25, 0.065, dark, a)
  for (const s of [-1, 1]) r.box(...t(-0.129, 1.4 + s * 0.14, 0.358), 0.102, 0.083, 0.106, dark, a)
  for (let i = 0; i < 12; i++)
    r.box(
      ...t(0.023 + (i % 3) * 0.048, 1.39 - Math.floor(i / 3) * 0.044, 0.316),
      0.032,
      0.029,
      0.025,
      steelPipe,
      a,
    )
  r.wire(t(-0.13, 1.21, 0.36), t(0.17, 1.03, 0.239), 0.57, 0.012, steelPipe)
  const [dx, , dz] = t(0, 0, 0.461)
  r.phones.push(place(dx, dz, 1.4, a))
}
export function stairs(
  r: Room,
  x: number,
  z: number,
  w: number,
  n: number,
  d: number,
  dy: number,
  a = 0,
  m = r.spec.floor,
  y = 0,
) {
  for (let i = 0; i < n; i++) {
    const [px, , pz] = add([x, 0, z], rot([0, 0, -(i + 0.5) * d], a))
    r.mass(px, y + ((i + 1) * dy) / 2, pz, w, (i + 1) * dy, d, m, a, 17, true)
    r.box(px, y + (i + 1) * dy + 0.001, pz, w, 0.009, d * 0.08, steelPipe, a)
  }
}
export function drain(r: Room, x: number, z: number, scale = 1, y = 0.004) {
  r.box(x, y, z, 0.36 * scale, 0.01, 0.36 * scale, dark)
  for (let j = -4; j <= 4; j++)
    r.box(x + 0.04 * j * scale, y + 0.006, z, 0.017 * scale, 0.01, 0.35 * scale, steelPipe)
}
