import { Room, aperture } from './room'
import { rot, add, mul, unit, sub, cross, Q, type V } from './math'
import { steel, steelPipe, stone, STYLE, dark, light, type Finish } from './surfaces'
export function local(x: number, z: number, angle: number) {
  return (u: number, y: number, v: number) => add([x, 0, z], rot([u, y, v], angle))
}
// Extrude an elliptical opening. Each soffit is a true sloping surface with its
// own light chart. The front and back spandrels share an interpolated lower edge.
export function arch(
  r: Room,
  x: number,
  z: number,
  radius: number,
  jamb: number,
  rise: number,
  depth: number,
  a = 0,
  m = r.spec.wall,
  top = r.h,
  pieces = 18,
) {
  const t = local(x, z, a),
    k = rot([0, 0, depth], a)
  for (let i = 0; i < pieces; i++) {
    const b0 = (i * Math.PI) / pieces - Q,
      b1 = ((i + 1) * Math.PI) / pieces - Q
    const x0 = radius * Math.sin(b0),
      x1 = radius * Math.sin(b1),
      y0 = jamb + rise * Math.cos(b0),
      y1 = jamb + rise * Math.cos(b1)
    const y = (y0 + y1) * 0.5,
      u = (x0 + x1) * 0.5,
      h = top - y
    if (h <= 0.001) continue
    for (const s of [-1, 1]) {
      const q = r.rect(t(u, (y + top) * 0.5, depth * 0.5 * s), rot([(x1 - x0) * s, 0, 0], a), [0, h, 0], m)
      q.slope = (y1 - y0) * s
    }
    r.rect(t(u, y, 0), rot([x1 - x0, y1 - y0, 0], a), k, m)
  }
}
export function colonnade(
  r: Room,
  x: number,
  z: number,
  span: number,
  number: number,
  w: number,
  d: number,
  jamb: number,
  rise: number,
  a = 0,
  m = r.spec.wall,
  top = r.h,
) {
  const t = local(x, z, a)
  for (let i = 0; i <= number; i++) {
    const [px, , pz] = t((i - number / 2) * span, 0, 0)
    r.wall(px, pz, w, d, m, a, top, 0, null)
    if (i < number) {
      const [cx, , cz] = t((i + 0.5 - number / 2) * span, 0, 0)
      arch(r, cx, cz, (span - w) * 0.5, jamb, rise, d, a, m, top, 14)
    }
  }
}
export function rail(r: Room, from: V, to: V, h = 0.978, n = 5, finish = steelPipe) {
  const diff = sub(to, from)
  for (let j = 0; j <= n; j++) {
    const p = add(from, mul(diff, j / n))
    r.tube(p, add(p, [0, h, 0]), 0.024, finish)
    r.tube(p, add(p, [0, 0.065, 0]), 0.053, finish)
  }
  for (const t of [0.51, 1])
    r.tube(add(from, [0, h * t, 0]), add(to, [0, h * t, 0]), 0.024 + (t === 1 ? 0.01 : 0), finish)
  const dx = to[0] - from[0],
    dz = to[2] - from[2]
  r.block(
    (from[0] + to[0]) * 0.5,
    (from[2] + to[2]) * 0.5,
    Math.hypot(dx, dz),
    0.065,
    Math.min(from[1], to[1]),
    Math.max(from[1], to[1]) + h,
    Math.atan2(-dz, dx),
  )
}
export function skylight(
  r: Room,
  x: number,
  z: number,
  w: number,
  d: number,
  m = r.spec.top,
  frame = steelPipe,
  spacing = 1.63,
  mosaic = false,
) {
  aperture(r, x, z, w, d, r.h, m)
  const h = r.h + 0.25
  for (const s of [-1, 1]) {
    r.box(x, h, z + s * (d * 0.5 + 0.125), w + 0.3, 0.53, 0.245, m, 0, true, true)
    r.box(x + s * (w * 0.5 + 0.125), h, z, 0.245, 0.53, d, m, 0, true, true)
  }
  if (!mosaic) {
    const nw = Math.max(1, Math.floor(w / spacing)),
      nd = Math.max(1, Math.floor(d / spacing))
    for (let i = 0; i <= nw; i++)
      r.box(x - w / 2 + (i * w) / nw, r.h + 0.014, z, 0.076, 0.132, d + 0.22, frame, 0, false, true)
    for (let i = 0; i <= nd; i++)
      r.box(x, r.h + 0.026, z - d / 2 + (i * d) / nd, w + 0.17, 0.086, 0.076, frame, 0, false, true)
  } else {
    r.spec.glass = [x, z, Math.min(w, d) * 0.5, r.h + 0.1]
  }
  const q = r.ground(
    x,
    z,
    w,
    d,
    light(0xe0f3ff, 4.8, mosaic ? STYLE.glass : STYLE.sky),
    r.h + 0.1,
    true,
    false,
    false,
  )
  q.sky = true
}
export function windowBank(
  r: Room,
  x: number,
  z: number,
  w: number,
  h: number,
  y: number,
  a = 0,
  n = 4,
  broken = false,
) {
  const t = local(x, z, a)
  const metal = steel(0x544f42, 0.52)
  r.area(t(0, y, 0.045), rot([w, 0, 0], a), [0, h, 0], 0xffe8bb, 3.8, false)
  r.plane(...t(0, y, 0), w, h, light(0xe1ecfe, 4.7, STYLE.sky), a, false, false).sky = true
  for (const s of [-1, 1])
    r.box(...t(0, y + (s * h) / 2, 0.081), w + 0.16, 0.119, 0.253, stone, a, false, true)
  for (let j = 0; j <= n; j++)
    r.box(
      ...t(-w * 0.5 + (w * j) / n, y, 0.082),
      j === 0 || j === n ? 0.124 : 0.059,
      h,
      0.12,
      metal,
      a,
      false,
      true,
    )
  for (let i = -1; i <= 1; i++)
    r.box(...t(0, y + i * h * 0.29, 0.091), w, 0.053, 0.063, metal, a, false, true)
  if (broken)
    for (let i = 0; i < n; i++) {
      if (r.r() > 0.5) continue
      const px = ((i + 0.5 - n / 2) * w) / n
      r.wire(t(px - 0.34, y + h * 0.48, 0.15), t(px + 0.39, y - 0.31, 0.26), 0.27, 0.009)
      r.scatter(t(px, 0.01, 0.75)[0], t(px, 0.01, 0.75)[2], 1.04, 92)
    }
}
export function fixture(r: Room, x: number, z: number, y: number, color: number, power: number, a = 0) {
  const t = local(x, z, a)
  for (const s of [-1, 1]) r.tube(t(0.491 * s, y, 0), t(0.491 * s, r.h, 0), 0.009, dark, 6)
  r.box(...t(0, y + 0.045, 0), 1.36, 0.092, 0.228, steel(0x544f41), a, false, true)
  for (const s of [-1, 1])
    r.tube(
      t(-0.624, y - 0.025, 0.047 * s),
      t(0.624, y - 0.025, 0.047 * s),
      0.025,
      light(color, power * 0.51, 0),
      8,
    )
  r.area(t(0, y - 0.06, 0), rot([1.26, 0, 0], a), rot([0, 0, 0.195], a), color, power, false)
}
export function stepsWithRails(
  r: Room,
  x: number,
  z: number,
  w: number,
  n: number,
  rise: number,
  run: number,
  m: Finish,
  a = 0,
  y = 0,
  rails = true,
) {
  const t = local(x, z, a)
  r.stairs.push({ x, z, y, a, rise, length: run })
  const dy = rise / n,
    d = run / n
  for (let i = 0; i < n; i++) {
    const [px, , pz] = t(0, 0, -d * (i + 0.5))
    r.mass(px, y + ((i + 1) * dy) / 2, pz, w, (i + 1) * dy, d, m, a, 29, true)
    r.box(...t(0, y + (i + 1) * dy + 0.004, -d * i - 0.027), w, 0.014, 0.048, steelPipe, a)
  }
  if (rails)
    for (const s of [-1, 1])
      rail(
        r,
        t(s * (w * 0.5 - 0.04), y + 0.093, 0),
        t(s * (w * 0.5 - 0.04), y + rise, -run),
        0.82,
        Math.ceil(n / 4),
      )
}
export function beam(r: Room, a: V, b: V, h: number, w: number, m: Finish) {
  const delta = sub(b, a)
  const axis = unit(delta)
  const v = mul(unit(cross(axis, [0, 1, 0])), w)
  const n = mul(unit(cross(v, axis)), h)
  const mid = mul(add(a, b), 0.5)
  for (const s of [-1, 1]) {
    r.rect(add(mid, mul(n, s * 0.5)), mul(v, s), delta, m)
    r.rect(add(mid, mul(v, s * 0.5)), mul(delta, s), n, m)
  }
}
