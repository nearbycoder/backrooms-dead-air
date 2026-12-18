import { type Build, type Run } from './fabric'
import { place } from '../room'
import { local, skylight, fixture, windowBank } from '../architecture'
import { Q, TAU, rot } from '../math'
import {
  tapeTable,
  payphone,
  landing,
  prop,
  dims,
  chairStack,
  sockets,
  vent,
  droppedPanel,
  drain,
} from '../details'
import { luminousWindow, hotelDoor, sconce, workstation, chandelier } from '../workplaces'
import { shops, streetlamp } from '../retail'
import { pipe, valve } from '../industrial'
import {
  type Finish,
  light,
  paint,
  timber,
  steel,
  stone,
  steelPipe,
  brass,
  plaster,
  cloth,
  dark,
  concrete,
  tarnish,
  material,
  STYLE,
} from '../surfaces'
import type { District } from './library'
const cream = paint(0xd8d5bb)
const mahogany = timber(0x5c3222)
const chrome = steel(0x746f6a, 0.324)
const ruby = paint(0x952e26)
const gold = paint(0xe1a24e)
const chalk = paint(0xd5d4c7)
const ink = paint(0x23434f)

export function available(b: Build, x: number, z: number, radius: number, min = 0, max = 1.91) {
  if (Math.abs(x) + radius > 11.15 || Math.abs(z) + radius > 11.15) return false
  for (const s of b.r.solids) {
    if (s.top < min + 0.075 || s.bottom >= max) continue
    const u = x - s.x,
      v = z - s.z
    const du = Math.max(0, Math.abs(u * s.c - v * s.s) - s.sx),
      dv = Math.max(0, Math.abs(u * s.s + v * s.c) - s.sz)
    if (du * du + dv * dv < radius * radius) return false
  }
  if (min < 0.5) {
    for (const p of b.r.pits)
      if (Math.abs(x - p.x) < p.w / 2 + radius && Math.abs(z - p.z) < p.d / 2 + radius) return false
    for (const p of b.protected) if ((x - p.x) ** 2 + (z - p.z) ** 2 < (p.r + radius) ** 2) return false
  }
  return true
}

// A predetermined share of plans gets a tape, a lift or a public phone.
// Keep the rubber feet, the open side of the table and the interaction point
// in the same unobstructed area. Navigation checks run after the furnishing pass.
function objective(b: Build) {
  const { r, style: s, index } = b
  const roll = (index * 73 + (index >>> 3) * 3) % 19
  if (roll > 12) return
  const what = roll < 7 ? tapeTable : roll < 11 ? payphone : landing
  const pad = what === tapeTable ? 0.802 : what === payphone ? 0.59 : 1.341
  for (let i = 0; i < 105; i++) {
    const x = s.range(-9.2, 9.2),
      z = s.range(-9.2, 9.2),
      a = s.int(4) * Q
    const t = local(x, z, a),
      [u, , v] = t(what === tapeTable ? 0.3 : 0, 0, 1.645)
    if (!available(b, x, z, pad) || !available(b, u, v, 0.873)) continue
    if (what === landing && r.h < 2.65) continue
    what(r, x, z, a)
    b.protected.push({ x: u, z: v, r: 0.759 })
    return
  }
}

function pattern(b: Build, run: Run, side: number) {
  const { r, style: s, district } = b,
    { x, z, a: ang, d, w, h } = run
  const yaw = ang + (side < 0 ? Math.PI : 0)
  const [px, , pz] = local(x, z, yaw)(0, 0, d * 0.5 + 0.009)
  const t = local(px, pz, yaw)
  if (w < 1.3 || h < 2.13) return
  if (district === 'yellow') {
    if (s() < 0.191 && w > 2.513) {
      const wood = timber(0x82603d)
      const dw = Math.min(w - 0.41, 2.24)
      r.box(...t(0, 1.486, 0.015), dw, 1.074, 0.047, wood, yaw)
      r.box(...t(0, 1.486, 0.045), dw - 0.071, 0.986, 0.024, cloth(0xaa8353), yaw)
      for (let k = 0; k < 3 + s.int(4); k++) {
        const u = s.range(-0.37, 0.37) * dw,
          y = s.range(1.192, 1.731),
          v = 0.057 + 0.004 * k
        r.box(...t(u, y, v), 0.214, 0.302, 0.005, s.pick([chalk, cream, gold, plaster]), yaw)
        for (let line = 0; line < 4; line++)
          r.box(...t(u, y + 0.098 - line * 0.021, v + 0.003), s.range(0.066, 0.158), 0.004, 0.002, ink, yaw)
        r.box(...t(u, y + 0.131, v + 0.011), 0.014, 0.011, 0.012, ruby, yaw)
      }
    } else if (s() < 0.216) {
      const shift = s.range(-0.345, 0.345) * w
      r.box(...t(shift, h - 0.368, 0.021), 0.446, 0.262, 0.047, steelPipe, yaw)
      for (let j = 0; j < 9; j++)
        r.box(...t(shift, h - 0.469 + j * 0.024, 0.048), 0.398, 0.016, 0.016, dark, yaw)
    } else if (s() < 0.121 && w > 2.318)
      r.tag(
        s.pick(['ECHO', 'STILL/HERE', 'TURN BACK', 'THIS/WAY', 'eye']),
        ...t(0, s.range(0.96, 1.783), 0.014),
        Math.min(w - 0.143, 2.324),
        1.054,
        yaw,
      )
  } else if (district === 'garage') {
    r.box(...t(0, 0.727, 0.003), w, 0.332, 0.016, b.trim, yaw)
    r.box(...t(0, 0.931, 0.005), w, 0.062, 0.021, cream, yaw)
    if (w > 2.106 && s() < 0.334) {
      r.sign('P' + (1 + s.int(4)) + '  /  ' + (2 + s.int(3)), ...t(0, 1.688, 0.019), 1.177, 0.481, yaw, 0.08)
      r.box(...t(0, 0.221, 0.086), Math.min(w - 0.32, 2.482), 0.16, 0.19, dark, yaw)
    }
    if (s() < 0.23) r.rust(...t(s.range(-0.41, 0.41) * w, h * 0.655, 0.022), 0.612, h * 0.564, yaw)
  } else if (district === 'pipes') {
    const y = s.range(0.665, 1.27)
    const hue = s.pick([b.trim, chrome, tarnish, steel(0x86442e, 0.42)])
    for (let j = 0; j < 2 + s.int(2); j++) {
      const radius = j === 0 ? 0.126 : 0.076
      pipe(
        r,
        t(-w * 0.5, y + j * 0.255, 0.174),
        t(w * 0.5, y + j * 0.255, 0.174),
        radius,
        j === 0 ? hue : steelPipe,
        Math.max(1, Math.floor(w / 2.93)),
      )
    }
    for (const u of [-0.363, 0.363]) r.box(...t(w * u, y + 0.276, 0.13), 0.094, 0.937, 0.216, dark, yaw)
    if (s() < 0.287) {
      const [cx, , cz] = t(s.range(-0.23, 0.23) * w, 0, 0.38)
      valve(r, cx, y + 0.225, cz, 0.144, yaw)
      r.rust(...t(0.048, y * 0.5, 0.007), 0.741, y, yaw)
      if (s() < 0.45) r.leaks.push(place(cx, cz, y + 0.11))
    }
  } else if (district === 'office') {
    if (w > 2.71 && h > 2.93 && s() < 0.16) luminousWindow(r, px, pz, Math.min(4.97, w - 0.137), yaw)
    else if (s() < 0.3) {
      const hue = s.pick([0x91988e, 0x68828d, 0xa0917b, 0xa3afa8])
      const n = Math.ceil(w / 1.6)
      for (let i = 0; i < n; i++) {
        const u = (w * (i + 0.5)) / n - w / 2
        r.box(...t(u, 0.74, 0.021), w / n - 0.02, 1.294, 0.056, cloth(hue), yaw)
        r.box(...t(u, 1.414, 0.043), w / n, 0.054, 0.086, chrome, yaw)
        r.box(...t(u - w / (2 * n), 0.766, 0.043), 0.034, 1.33, 0.074, chrome, yaw)
      }
    } else if (s() < 0.32)
      r.sign(s.pick(['RECORDS', 'RECEPTION', 'staff', 'buzz']), ...t(0, 1.727, 0.021), 1.064, 0.223, yaw)
  } else if (district === 'hotel') {
    const n = Math.max(1, Math.floor(w / 3.81))
    for (const [y, height, finish] of [
      [0.565, 0.907, mahogany],
      [1.031, 0.083, b.trim],
      [1.106, 0.057, mahogany],
      [h - 0.152, 0.306, mahogany],
      [h - 0.329, 0.041, b.trim],
    ] as [number, number, Finish][]) {
      r.box(...t(0, y, 0.018), w, height, 0.049, finish, yaw)
    }
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) * w) / n - w * 0.5,
        [dx, , dz] = t(u, 0, 0.04)
      if (s() < 0.53) hotelDoor(r, dx, dz, yaw, 307 + s.int(38), s() < 0.106)
      else if (s() < 0.715) sconce(r, dx, dz, yaw)
      else {
        const v = s.range(0.797, 1.132)
        r.box(...t(u, 1.859, 0.071), v, 1.079, 0.08, brass, yaw)
        r.sign('poster' + (s.int(4) + 1), ...t(u, 1.86, 0.115), v - 0.086, 0.995, yaw)
      }
    }
  } else if (district === 'pool') {
    for (const y of [0.36, 2.01]) r.box(...t(0, y, 0.012), w, 0.153, 0.026, b.trim, yaw)
    if (s() < 0.167 && w > 2.461 && h > 3.73) {
      windowBank(r, px, pz, w - 0.269, 1.168, 2.863, yaw, Math.ceil(w / 1.846), r.worn)
    } else if (s() < 0.42) {
      r.tube(t(-0.479, 1.054, 0.142), t(0.479, 1.054, 0.142), 0.034, steelPipe)
      for (const sign of [-1, 1])
        r.tube(t(0.459 * sign, 1.054, 0), t(0.459 * sign, 1.054, 0.142), 0.031, steelPipe)
      if (s() < 0.241) r.sign('1.60 M', ...t(0, 1.667, 0.045), 0.819, 0.27, yaw)
    }
  } else if (district === 'arcade') {
    const tint = s.pick([0x7fe8dc, 0xffb181, 0xff939c, 0xffd396])
    const glow = light(tint, 2.83, 0)
    if (w > 2.534) {
      const width = Math.min(6.923, w - 0.19)
      r.box(...t(0, 1.201, 0.054), width, 2.398, 0.124, steel(0x4c5253, 0.465), yaw)
      for (let j = 0; j < 21; j++)
        r.box(...t(0, 0.067 + j * 0.112, 0.134), width - 0.17, 0.029, 0.044, chrome, yaw)
      for (const v of [-1, 1]) {
        r.box(...t(v * (width * 0.5 - 0.089), 1.369, 0.139), 0.193, 2.731, 0.292, b.trim, yaw)
        r.box(...t(v * (width * 0.5 - 0.089), 1.446, 0.287), 0.031, 2.114, 0.031, glow, yaw)
      }
      r.box(...t(0, 2.729, 0.193), width, 0.728, 0.388, dark, yaw)
      r.sign(s.pick(shops), ...t(0, 2.733, 0.394), width * 0.794, 0.446, yaw, 1.612, tint)
      r.box(...t(0, 2.337, 0.338), width, 0.063, 0.148, glow, yaw)
      r.area(t(0, 2.289, 0.315), rot([width, 0, 0], yaw), rot([0, 0, 0.154], yaw), tint, 5.164, false)
    } else
      for (let i = 0; i < 3; i++)
        r.box(...t(0, 1.971 + i * 0.161, 0.017), w, 0.037, 0.054, i === 1 ? glow : b.trim, yaw)
  } else {
    const n = Math.max(1, Math.floor(w / 2.92)),
      floors = Math.floor(h / 2.79)
    for (let i = 0; i < n; i++)
      for (let j = 0; j < floors; j++) {
        const u = ((i + 0.5) * w) / n - w / 2,
          f = j * 2.79
        if (j === 0 && i === 0 && s() < 0.32) {
          r.box(...t(u, 1.107, 0.029), 1.018, 2.214, 0.11, timber(0x48332b), yaw)
          r.box(...t(u, 2.024, 0.095), 0.71, 0.164, 0.016, light(0xffd794, 1.37), yaw)
          r.box(...t(u + 0.372, 0.988, 0.126), 0.084, 0.093, 0.077, brass, yaw)
          r.box(...t(u, 2.362, 0.414), 1.296, 0.152, 0.906, b.trim, yaw)
          r.area(t(u, 2.256, 0.38), rot([0.922, 0, 0], yaw), rot([0, 0, 0.471], yaw), 0xffcd68, 8.146, false)
          continue
        }
        const y = f + 1.559,
          on = s() < 0.224,
          warm = s() < 0.715,
          color = warm ? 0xffcb80 : 0xafccff
        r.box(...t(u, y, 0.024), 1.155, 1.449, 0.124, steel(0x2e2928), yaw)
        r.box(...t(u, y, 0.098), 1.031, 1.316, 0.035, on ? light(color, 1.899, 0) : paint(0x142232), yaw)
        r.box(...t(u, y, 0.139), 0.053, 1.356, 0.047, b.trim, yaw)
        r.box(...t(u, y + 0.121, 0.138), 1.052, 0.052, 0.048, b.trim, yaw)
        r.box(...t(u, y - 0.757, 0.118), 1.27, 0.125, 0.277, stone, yaw)
        if (on && j < 2) r.area(t(u, y, 0.15), rot([1, 0, 0], yaw), [0, 1.056, 0], color, 2.34, false)
      }
  }
}

const props: Record<District, string[][]> = {
  yellow: [
    ['chair', 'chair', 'chair', 'desk', 'phone'],
    ['carton', 'carton', 'carton', 'file', 'shelf'],
    ['bench', 'plant', 'plant', 'bin'],
    ['officechair', 'vendor', 'bin', 'carton'],
    ['gurney', 'fan', 'chair', 'carton'],
    ['table', 'stool', 'stool', 'plant'],
  ],
  garage: [
    ['car', 'cone', 'cone', 'car', 'bin'],
    ['pallet', 'barrel', 'cone', 'dolly'],
    ['cart', 'cone', 'cart', 'cone'],
    ['washer', 'car', 'carton', 'cone'],
    ['shelf', 'rack', 'locker', 'carton'],
    ['car', 'hydrant', 'cone', 'pallet'],
  ],
  pipes: [
    ['boiler', 'boiler', 'barrel', 'fan'],
    ['carton', 'dolly', 'shelf', 'pallet'],
    ['washer', 'washer', 'washer', 'stool'],
    ['locker', 'fan', 'barrel'],
    ['boiler', 'gurney', 'carton', 'chair'],
    ['barrel', 'barrel', 'barrel', 'pallet', 'dolly'],
  ],
  office: [
    ['desk', 'chair', 'plant', 'bin'],
    ['bookcase', 'file', 'file', 'file', 'bin'],
    ['sofa', 'table', 'lamp', 'plant'],
    ['officechair', 'officechair', 'desk', 'carton'],
    ['desk', 'desk', 'fan', 'plant'],
    ['cabinet', 'bookcase', 'file', 'carton'],
  ],
  hotel: [
    ['bed', 'lamp', 'cabinet', 'bookcase'],
    ['piano', 'stool', 'chair', 'lamp'],
    ['sofa', 'lamp', 'plant', 'plant'],
    ['gurney', 'carton', 'bed', 'pram'],
    ['chair', 'table', 'plant'],
    ['bench', 'bookcase', 'sofa', 'vendor'],
  ],
  pool: [
    ['bench', 'locker', 'locker'],
    ['chair', 'chair', 'table'],
    ['bench', 'bin', 'plant'],
    ['fan', 'washer', 'stool'],
    ['plant', 'plant', 'bench'],
    ['pram', 'chair', 'chair'],
  ],
  arcade: [
    ['arcade', 'arcade', 'arcade', 'vendor'],
    ['bench', 'vendor', 'bin', 'plant'],
    ['cart', 'cart', 'cart', 'cone'],
    ['rack', 'shelf', 'carton', 'pram'],
    ['stool', 'table', 'chair', 'bin'],
    ['sofa', 'bench', 'plant', 'arcade'],
  ],
  night: [
    ['car', 'cone', 'hydrant', 'bin'],
    ['bench', 'plant', 'bin'],
    ['pallet', 'barrel', 'carton', 'dolly'],
    ['pram', 'car', 'chair', 'hydrant'],
    ['car', 'car', 'bin', 'hydrant'],
    ['cart', 'vendor', 'bench', 'cone'],
  ],
}
function findPosition(b: Build, radius: number, tries = 22) {
  const { style: s } = b
  for (let j = 0; j < tries; j++) {
    const x = s.range(-9.3, 9.3),
      z = s.range(-9.3, 9.3)
    if (Math.max(Math.abs(x), Math.abs(z)) + radius < 10.222 && available(b, x, z, radius)) return { x, z }
  }
}
function furnished(b: Build) {
  const { r, style: s, district } = b
  const collection = s.pick(props[district])
  // Pools retain long empty sightlines. More densely used sections have
  // clusters around an aisle plus independent abandoned objects.
  const count =
    district === 'pool'
      ? s.int(4)
      : district === 'yellow'
        ? s.int(8)
        : district === 'office'
          ? 10 + s.int(11)
          : 6 + s.int(10)
  const spacing = s.range(0.092, 0.439)
  for (let i = 0; i < count; i++) {
    let kind = s.pick(collection)
    if (kind === 'phone') kind = 'desk'
    const [w, h, d] = dims[kind],
      work = kind === 'desk'
    const reach = work ? 1.617 : Math.hypot(w, d) * 0.5 + spacing
    const found = findPosition(b, reach)
    if (!found) continue
    const { x, z } = found,
      yaw = s.int(4) * Q + (s() < 0.47 ? s.range(-0.131, 0.131) : 0)
    if (work) {
      workstation(r, x, z, yaw)
      continue
    }
    prop(r, kind, x, z, yaw)
    const t = local(x, z, yaw)
    if (kind === 'table') {
      if (s() < 0.6) r.model('crt', ...t(-0.17, h, 0.018), yaw + s.range(-0.26, 0.26))
      if (s() < 0.58) r.model('phone', ...t(0.362, h, -0.074), yaw)
      r.model('mug', ...t(0.266, h, 0.212), s() * TAU)
    }
    if (kind === 'pallet')
      for (let k = 0; k < 2; k++)
        prop(r, 'carton', t(0.29 * (k ? 1 : -1), 0, 0.08)[0], t(0.29 * (k ? 1 : -1), 0, 0.08)[2], yaw, h)
    if (kind === 'carton' && s() < 0.36) prop(r, 'carton', x, z, yaw + 0.11, h)
    if (kind === 'lamp') r.area([x, 1.22, z], [0.371, 0, 0], [0, 0, 0.344], 0xffc280, 16.11, false)
    if (kind === 'arcade' || kind === 'vendor')
      r.area(t(0, 1.44, d * 0.5 + 0.09), rot([w * 0.62, 0, 0], yaw), [0, 0.386, 0], 0x6fc8dc, 3.37, false)
  }
  if (district === 'pool' && r.spec.water && r.spec.water > 0) {
    for (let j = 0; j < 1 + s.int(5); j++) {
      const p = findPosition(b, 0.926)
      if (p) {
        r.floats.push(place(p.x, p.z, r.spec.water + 0.058, s() * TAU))
        b.protected.push({ ...p, r: 0.87 })
      }
    }
  }
}

// Infrequent impossible arrangements. Keep enough space that the player can
// walk around the entire object and inspect how it was assembled.
function installation(b: Build) {
  const { style: s, r } = b
  const n = (b.index + Math.floor(b.index / 32)) % 17
  if (n > 6) return
  const p = findPosition(b, n >= 3 ? 2.633 : 1.681, 60)
  if (!p) return
  const { x, z } = p
  b.protected.push({ x, z, r: n >= 3 ? 2.47 : 1.41 })
  if (n === 0) {
    chairStack(r, x, z, Math.min(26, Math.ceil(r.h * 3.62)), r.h)
  } else if (n === 1) {
    const kind = s.pick(['television', 'telephone', 'cartons'])
    if (kind === 'cartons') {
      for (let j = 0; j < Math.floor(r.h / 0.392); j++)
        prop(r, 'carton', x + 0.183 * Math.cos(j), z + 0.183 * Math.sin(j), j * 0.391, j * 0.392)
    } else {
      const shape = kind === 'television' ? 'crt' : 'phone',
        h = shape === 'crt' ? 0.466 : 0.161
      const amount = Math.floor((r.h - 0.29) / h)
      for (let j = 0; j < amount; j++) {
        const angle = j * 1.149
        r.model(shape, x + 0.162 * Math.sin(angle), j * h, z + 0.162 * Math.cos(angle), angle)
      }
      r.block(x, z, 0.761, 0.761)
      r.shade(x, z, 0.953, 0.871, 0.78)
      r.wire([x, r.h - 0.05, z], [x - 0.783, 0.043, z + 0.38], 0.45, 0.014)
    }
  } else if (n === 2) {
    const kind = s.pick(['chair', 'pram', 'officechair', 'piano', 'bed'])
    const [, height] = dims[kind]
    const y = r.h - 0.12
    r.model(kind, x, y, z, s() * TAU, 13, [1, 1, 1], Math.PI)
    r.shade(x, z, 1.51, 1.441, 0.197)
    for (const i of [-1, 1])
      r.wire([x + i * 0.303, y - 0.08, z], [x + i * 0.392, y - height + 0.18, z - 0.238], 0.28)
    if (y - height < 1.86) r.block(x, z, 1.42, 1.261, y - height, r.h)
  } else {
    const kind = ['chair', 'officechair', 'cone', 'stool'][n - 3]
    const total = s.pick([6, 8, 9, 12]),
      dist = s.range(1.42, 2.02)
    for (let j = 0; j < total; j++) {
      const angle = ((j + 0.5) * TAU) / total
      if (!j || (j === 1 && total > 8)) continue
      prop(r, kind, x + dist * Math.sin(angle), z + dist * Math.cos(angle), angle + Math.PI)
    }
    if (s() < 0.52) {
      r.model('phone', x, 0.012, z, s() * TAU)
      r.radios.push(place(x, z, 0.092))
    } else prop(r, s.pick(['plant', 'pram', 'bin', 'lamp']), x, z)
  }
}

function services(b: Build) {
  const { district, r, style: s } = b
  if (district === 'pipes' || district === 'garage') {
    const n = district === 'pipes' ? s.pick([3, 4, 5]) : s.pick([1, 2])
    const yaw = s.pick([0, Q])
    for (let i = 0; i < n; i++) {
      const z = ((i + 0.5) * 18) / n - 9 + s.range(-0.86, 0.86)
      const t = local(0, 0, yaw),
        y = Math.max(2.387, r.h - s.range(0.4, 1.14))
      if (district === 'garage')
        r.box(...t(0, r.h - 0.27, z), 23.641, 0.532, 0.672, concrete, yaw, true, true)
      const m = s.pick([steelPipe, b.trim, tarnish])
      for (let j = 0; j < 1 + s.int(3); j++) {
        const offset = z + j * 0.341
        pipe(r, t(-11.81, y, offset), t(11.81, y, offset), j === 0 ? 0.132 : 0.079, j === 0 ? m : chrome, 6)
      }
      for (let j = -2; j <= 2; j++) {
        r.box(...t(j * 4.95, (r.h + y) * 0.5, z + 0.289), 0.061, r.h - y + 0.36, 0.046, dark, yaw)
        r.box(...t(j * 4.95, y - 0.174, z + 0.274), 0.091, 0.047, 1.098, dark, yaw)
      }
      if (s() < 0.291) {
        const [x, , zz] = t(s.range(-8.9, 8.9), 0, z)
        r.leaks.push(place(x, zz, y - 0.123))
      }
      if (district === 'garage' && !b.skipFloor) {
        for (let j = -2; j <= 2; j++)
          r.box(...t(j * 4.68, 0.003, z + 0.087), 0.103, 0.006, 4.74, s() < 0.66 ? cream : gold, yaw)
        for (const side of [-1, 1]) r.box(...t(0, 0.0031, z + side * 2.31), 23.69, 0.0061, 0.072, cream, yaw)
      }
    }
  } else if (district === 'night') {
    for (let i = 0; i < 5 + s.int(3); i++) {
      const p = findPosition(b, 0.493)
      if (!p) continue
      const { x, z } = p
      if (r.h > 6.8 && s() < 0.47 && available(b, x, z, 1.21, 1, 6.5)) {
        r.model('tree', x, 0, z, s() * TAU, s.int(64), [0.63, 0.75, 0.63])
        r.block(x, z, 0.48, 0.48)
        r.shade(x, z, 1.45, 1.481, 0.628)
        r.scatter(x, z, 1.26, 128)
      } else streetlamp(r, x, z, s.int(4) * Q, s() < 0.94)
    }
    for (let j = 0; j < 4; j++) {
      const x = s.range(-8.19, 8.19),
        z = s.range(-9.32, 9.32)
      for (let i = 0; i < 3; i++)
        r.wire([x + i * 0.216, 6.132, -11.81], [z + i * 0.216, 5.361, 11.81], 1.387, 0.013)
    }
  } else if (district === 'arcade' || district === 'hotel') {
    if (!b.skipFloor) {
      for (const s of [-1, 1]) {
        r.box(s * 10.817, 0.003, 0, 0.103, 0.006, 23.72, b.trim)
        r.box(0, 0.003, 10.817 * s, 21.63, 0.006, 0.103, b.trim)
      }
    }
  }
}

function lighting(b: Build) {
  const { r, style: s, district } = b
  const outside = district === 'night'
  const roof =
    (district === 'pool' && s() < 0.817) ||
    (district === 'arcade' && s() < 0.476) ||
    (district === 'office' && s() < 0.095) ||
    (district === 'garage' && s() < 0.114) ||
    (district === 'hotel' && s() < 0.153)
  if (roof) {
    if (!r.spec.sun) {
      r.spec.sun = [s.range(-0.712, 0.62), s.range(0.62, 0.99), s.range(-0.62, 0.554)]
      r.spec.sky = [0.645, 0.773, 0.921]
      r.spec.daylight = [4.417, 3.698, 2.683]
    }
    const mosaic = (district === 'hotel' || district === 'pool') && s() < 0.183
    const w = s.range(4.373, 11.276),
      d = mosaic ? w : s.range(5.11, 15.415)
    skylight(
      r,
      s.range(-3.183, 3.183),
      s.range(-2.57, 2.57),
      w,
      d,
      r.spec.top,
      mosaic ? brass : steelPipe,
      s.range(1.25, 2.27),
      mosaic,
    )
  } else if (outside) {
    r.ground(0, 0, 24, 24, light(0x48526e, 0.447, STYLE.sky), r.h, true, false, false)
    return
  } else {
    r.ground(0, 0, 24, 24, r.spec.top, r.h, true)
    if (district === 'pool') {
      r.spec.sky = [0.07, 0.116, 0.16]
      r.spec.sun = undefined
      r.spec.daylight = undefined
    }
  }
  const palette: Record<District, number[]> = {
    yellow: [0xfff4c7, 0xffecc0, 0xfff1c2, 0xfffce1, 0xfff9cd],
    office: [0xc7e6f6, 0xdffcf0, 0xe8f9fd, 0xeaffea],
    garage: [0xffbd7f, 0xe5fbf2, 0x91c9ff],
    hotel: [0xffc68c, 0xffb96c, 0xffdc9f],
    pool: [0xa6f9ff, 0x9cd3f8, 0xe6faf6, 0xb8f3f9],
    pipes: [0xd1eeff, 0xffb668, 0xfc8362, 0x93e4e2],
    arcade: [0xffd79a, 0xe5f9ff, 0xd3f1ec, 0xffa9af],
    night: [0xffab52],
  }
  const hue = s.pick(palette[district]),
    angle = s.int(2) * Q
  const density = district === 'yellow' || district === 'office' ? s.pick([4, 5, 6]) : s.pick([4, 4, 5])
  const cut = s.pick([0.04, 0.081, 0.12, 0.189, 0.263, 0.393])
  const spacing = 24 / density
  const y = r.h - 0.056
  const suspended = district === 'garage' || district === 'pipes' || (district === 'pool' && !roof)
  const moody = s() < 0.144
  for (let i = 0; i < density; i++)
    for (let j = 0; j < density; j++) {
      const x = (i + 0.5) * spacing - 12,
        z = (j + 0.5) * spacing - 12
      if (!available(b, x, z, 0.613, r.h - 0.21, r.h)) continue
      if (roof && Math.max(Math.abs(x), Math.abs(z)) < 8.5) continue
      if (s() < cut || (moody && i > density / 2 && s() < 0.54)) {
        if (district === 'yellow' || district === 'office') {
          if (s() < 0.31) vent(r, x, z)
          else r.lamp(x, z, 0.021, 0xbeae97)
        }
        continue
      }
      const power = s.range(0.79, 1.22) * (spacing / 4.8) ** 2 * (moody ? 0.73 : 1)
      if (district === 'hotel' && r.h > 3.641 && s() < 0.36)
        chandelier(r, x, z, r.h - s.range(0.78, 1.29), s.range(0.65, 1.36))
      else if (suspended) {
        const yy = Math.max(2.42, r.h - s.range(0.573, 1.834))
        fixture(r, x, z, yy, hue, power * (district === 'garage' ? 41 : 35.6), angle)
      } else if (district === 'hotel') {
        r.lamp(x, z, power * 26, hue, y - 0.127, angle, 0.621, 0.621)
        r.box(x, y - 0.048, z, 0.713, 0.137, 0.713, b.trim, angle)
      } else
        r.lamp(x, z, power * (district === 'yellow' ? 18.8 : 16.21), s() < 0.1 ? 0xd9eeed : hue, y, angle)
    }
  if (b.courts.length) passageLights(b, hue, roof)
}

// A nested partition can intercept a whole row of the main ceiling grid.
// Locate each aisle between the actual wall lines. Allow long shadows from
// one fixture per side and avoid putting a light in the open skylight.
function passageLights(b: Build, hue: number, roof: boolean) {
  const { r, index, district } = b
  const suspended = district === 'garage' || district === 'pipes' || r.h > 4.61
  const addLight = (x: number, z: number, a: number) => {
    if (!available(b, x, z, 0.512, 2.32, r.h)) return
    if (r.lamps.some(({ p }) => Math.hypot(p[0] - x, p[2] - z) < 1.47)) return
    if (suspended) fixture(r, x, z, Math.min(3.352, r.h - 0.267), hue, 28, a)
    else r.lamp(x, z, 19.65, hue, r.h - 0.079, a, 1.024, 0.371)
  }
  for (let side = 0; side < 4; side++) {
    const a = side * Q
    let outer = -11.747
    for (const [i, c] of b.courts.entries()) {
      const [cx, , cz] = rot([c.x, 0, c.z], -a)
      const inner = cz - (side % 2 ? c.w : c.d) * 0.5
      const offset =
        cx +
        ((index >> (5 + ((side + i) % 3))) & 1 ? 1 : -1) * (side % 2 ? 0.176 : 0.227) * (side % 2 ? c.d : c.w)
      const [x, , z] = rot([offset, 0, (outer + inner) * 0.5], a)
      const nearby = r.lamps.some(({ p }) => {
        const [u, , v] = rot(p, -a)
        return v > outer && v < inner && Math.abs(u - offset) < 4.7
      })
      if (!nearby && (!roof || i === 0)) addLight(x, z, a)
      outer = inner
    }
  }
  const c = b.courts.at(-1)!
  if (!roof && !r.lamps.some(({ p }) => Math.abs(p[0] - c.x) < c.w * 0.5 && Math.abs(p[2] - c.z) < c.d * 0.5))
    addLight(c.x, c.z, 0)
}

export function dress(b: Build) {
  const { r, district, style: s } = b
  r.rim(3, Math.min(r.h, s.pick([2.264, 2.431, 2.538, 2.659, 2.8])))
  if (!b.skipFloor) r.ground(0, 0, 24, 24)
  if (district === 'pool' && r.spec.water !== undefined) {
    const pit = r.pits[0]
    const x = pit?.x ?? 0,
      z = pit?.z ?? 0,
      w = pit?.w ?? 23.994,
      d = pit?.d ?? 23.994
    r.ground(
      x,
      z,
      w,
      d,
      material(0x699ea5, 'tile', 1, 0.079, 0.085, STYLE.water),
      r.spec.water,
      false,
      true,
      false,
    )
    if (s() < 0.193) r.worn = true
  }
  objective(b)
  const facades = b.runs.slice()
  // Also furnish the fixed jambs of the perimeter. Keep door approaches clear.
  for (let side = 0; side < 4; side++)
    for (const v of [-3.946, 3.946]) {
      const [x, , z] = local(0, 0, side * Q)(v, 0, -11.87)
      if (s() < 0.536) facades.push({ x, z, a: side * Q, w: 3.338, d: 0.259, h: r.h })
    }
  for (const face of facades) {
    const chance = district === 'yellow' ? 0.519 : district === 'night' ? 0.9 : 0.752
    if (s() < chance) pattern(b, face, 1)
    if (Math.max(Math.abs(face.x), Math.abs(face.z)) < 10.61 && s() < chance * 0.761) pattern(b, face, -1)
  }
  services(b)
  lighting(b)
  installation(b)
  furnished(b)
  if (district === 'yellow' || district === 'office') {
    sockets(r)
    if (s() < 0.52) {
      const clear = findPosition(b, 0.92)
      if (clear) droppedPanel(r, clear.x, clear.z)
    }
  }
  if (district === 'pool' || district === 'garage' || district === 'pipes')
    for (let i = 0; i < 4; i++) {
      const p = findPosition(b, 0.31)
      if (p) drain(r, p.x, p.z, s.range(0.467, 0.932))
    }
  for (let i = 0; i < 2 + s.int(5); i++) {
    const p = findPosition(b, 0.03)
    if (p) r.scatter(p.x, p.z, s.range(0.69, 2.582), s.int(168) + 39, s() < 0.4 ? 1 : 0)
  }
  return r
}
