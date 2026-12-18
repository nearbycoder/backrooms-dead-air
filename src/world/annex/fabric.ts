import { Room, type Profile, place } from '../room'
import { hash, random, type Rng, clamp } from '../math'
import { districtOf, annexId, familyCount, type District } from './library'
import { profiles } from '../profiles'
import { arch, local, rail, stepsWithRails } from '../architecture'
import {
  type Finish,
  steel,
  steelPipe,
  brass,
  paint,
  stone,
  wet,
  recolor,
  carpet,
  timber,
  plaster,
  concrete,
  ivory,
  material,
  STYLE,
  marble,
} from '../surfaces'

const names: Record<District, string[]> = {
  yellow: [
    'The Yellow Suite',
    'Break Room B',
    'The Lobby Annex',
    'Low Clearance',
    'Lower Registry',
    'Caretaker’s Office',
    'Private Functions',
    'After the Meeting',
    'Service Entrance',
    'The Moth Wing',
    'Orange Peel',
    'Unclaimed Floors',
    'The Blind Turn',
    'Model Tenancy',
    'The Paper Annex',
    'Wallpaper Samples',
  ],
  garage: [
    'Night Parking',
    'Tow Away',
    'The Car Wash',
    'Northbound',
    'Level P4',
    'Freight Entrance',
    'The Passing Lane',
    'Exit Toll',
    'Fleet Services',
    'Auto Glass',
    'Gridlock',
    'Carriage House',
    'Short Stay',
    'The Flyover',
    'Overnight Return',
    'Overflow Parking',
  ],
  pipes: [
    'Utility Room',
    'The Intake',
    'Return Ducts',
    'Condensate',
    'Pump Two',
    'The Feed Line',
    'Power House',
    'Auxiliary Heat',
    'Waterworks',
    'The Service Loop',
    'Cold Storage',
    'Low Pressure',
    'The Overflow',
    'Furnace Gallery',
    'Old Turbines',
    'Staff Access',
  ],
  office: [
    'The Copy Room',
    'Claims Department',
    'Local Calls',
    'Dispatch',
    'Department K',
    'Overtime',
    'The New Offices',
    'Switchboard',
    'The Interview',
    'Cash Office',
    'Public Records',
    'No Visitors',
    'Meeting Room 3',
    'Third Shift',
    'The Typing Pool',
    'Personnel',
  ],
  hotel: [
    'The Drawing Room',
    'Room Service',
    'The Ballroom',
    'The Key Desk',
    'Luggage Check',
    'Long Stay',
    'The Old Wing',
    'Bed & Breakfast',
    'The Palm Court',
    'Garden Suite',
    'Housekeeping',
    'Boarders Only',
    'The Music Room',
    'No Vacancy',
    'Concierge',
    'Arrivals',
  ],
  pool: [
    'The Lap Pool',
    'Steps to Water',
    'The Cooling Room',
    'The Solarium',
    'Infinity Baths',
    'Still Basin',
    'The Aqueduct',
    'Spring Water',
    'Reflection Hall',
    'The Indoor Sea',
    'Deep Water',
    'Members Only',
    'The Thermal Baths',
    'The Warm Current',
    'The Changing Tide',
    'The Fountain Court',
  ],
  arcade: [
    'Music Exchange',
    'Food Court',
    'Video Rental',
    'Family Fun',
    'The Parade',
    'The Shopping Centre',
    'The Late Show',
    'Outlet Village',
    'The Record Store',
    'Free Play',
    'Lost & Found',
    'Box Office',
    'West Pavilion',
    'The Empty Cinema',
    'Closing Sale',
    'Retail Park',
  ],
  night: [
    'Hawthorn Street',
    'The Last Stop',
    'The Side Streets',
    'Delivery Alley',
    'The Loading Dock',
    'Linden Lane',
    'Crescent Row',
    'Railway Mews',
    'Private Road',
    'The Back Gardens',
    'One Way',
    'The Convenience Store',
    'South Terrace',
    'The Dark Block',
    'The Underpass',
    'Crossroads',
  ],
}
const walls: Record<District, number[]> = {
  yellow: [0xdac47c, 0xd8bc61, 0xc2ae61, 0xe0ce87, 0xbfb770, 0xd3a54c, 0xd5c689, 0xdbc177],
  garage: [0x858685, 0xa19e93, 0x6a8385, 0xaaa195, 0x918c7b, 0x86897a],
  pipes: [0x9c8064, 0x7b7e70, 0x61807b, 0x7d5e48, 0x927057, 0xab9e81],
  office: [0x8ea59d, 0xb2bbbe, 0x83989d, 0xd2c8ae, 0xc1b3a7, 0x8294a1, 0x7e9685],
  hotel: [0xb79c73, 0xac8568, 0x698680, 0xa87b73, 0xb39c79, 0xb9b283, 0xc3af80],
  pool: [0xc7dad0, 0xb3cdc6, 0xb4cfc7, 0x8dbbb6, 0xe2ebde, 0xcccac0, 0xa6c9d7],
  arcade: [0xdfc0a4, 0xc69f8a, 0xb9b4b6, 0xc8cabf, 0xc49a95, 0xc4ac9e],
  night: [0x985947, 0x866256, 0x683f36, 0x4a595e, 0x746961, 0x746456, 0x716459],
}
const heights: Record<District, number[]> = {
  yellow: [2.69, 2.86, 2.98, 3.17, 3.6, 4.82],
  garage: [3.44, 3.91, 4.35, 5.41, 6.82],
  pipes: [2.88, 3.37, 4.65, 5.69, 7.48],
  office: [2.76, 2.99, 3.18, 3.81, 4.36, 5.23],
  hotel: [3.25, 3.56, 4.13, 5.08, 6.37, 7.41],
  pool: [3.13, 4.27, 5.33, 6.25, 7.36, 9.28],
  arcade: [3.61, 4.19, 5.57, 6.89, 8.52],
  night: [7.12, 8.46, 10.2, 11.33],
}
export interface Run {
  x: number
  z: number
  w: number
  d: number
  a: number
  h: number
}
export class Build {
  r: Room
  district: District
  family: number
  rng: Rng
  style: Rng
  runs: Run[] = []
  courts: { x: number; z: number; w: number; d: number }[] = []
  thickness: number
  wall: Finish
  pillar: Finish
  trim: Finish
  skipFloor = false
  covered = false
  protected: { x: number; z: number; r: number }[] = []
  constructor(
    public index: number,
    salt: number,
  ) {
    const district = (this.district = districtOf(index))
    const rng = (this.rng = random(hash(31041, index, salt)))
    const s = (this.style = random(hash(3021, index, salt)))
    this.family = index % familyCount
    const base = profiles[district]
    const name = names[district][Math.floor(index / 16) % 16]
    const spec: Profile = {
      ...base,
      name,
      h: s.pick(heights[district]),
      wall: recolor(base.wall, s.pick(walls[district])),
    }
    if (this.family === 22) spec.h = Math.max(4.238, spec.h)
    if ([18, 19, 23, 29].includes(this.family)) spec.h = Math.max(spec.h, s.range(5.95, 8.3))
    const wall = (this.wall = spec.wall)
    this.pillar = wall
    this.trim = steelPipe
    this.thickness = rng.pick([0.247, 0.316, 0.423, 0.558, 0.786, 0.927])
    switch (district) {
      case 'yellow':
        spec.floor = recolor(carpet, s.pick([0xb39d72, 0xb29e5f, 0x95805b, 0xae955a, 0x938658, 0xb9a477]))
        this.trim = spec.base = paint(s.pick([0x60452f, 0x453225, 0x655439, 0x797146]))
        if (s() < 0.32) this.pillar = recolor(plaster, 0xdbc999)
        break
      case 'garage':
        this.pillar = recolor(concrete, s.pick([0x8a8e85, 0x657174, 0xb1ada1, 0x819089]))
        this.trim = paint(s.pick([0xe0ac46, 0xa84f36, 0x527e79, 0x3c6490]))
        spec.floor = wet(recolor(stone, s.pick([0x84817a, 0x777772, 0x8a867a])), s.range(0.12, 0.81))
        break
      case 'pipes':
        this.pillar = s.pick([concrete, steel(0x5f5953, 0.46), spec.wall])
        this.trim = paint(s.pick([0x855038, 0x427474, 0xaa7040, 0x8f3329]))
        break
      case 'office':
        spec.floor = recolor(base.floor, s.pick([0x415461, 0x565d57, 0x665659, 0x79706b, 0x506661, 0x735445]))
        this.pillar = s.pick([spec.wall, plaster, concrete])
        this.trim = spec.base = paint(s.pick([0x484f53, 0x4d3630, 0x2d545c]))
        break
      case 'hotel':
        spec.floor = recolor(base.floor, s.pick([0x8f3b35, 0x4a5358, 0x643d39, 0x1f5650, 0x795e55, 0x673a3d]))
        this.pillar = s.pick([marble, wall, timber(0x694230)])
        this.trim = brass
        break
      case 'pool':
        this.trim = recolor(ivory, s.pick([0x17758c, 0x168481, 0x245782, 0x18486d]))
        this.pillar = s.pick([ivory, wall, recolor(ivory, 0x96bec8)])
        spec.water = s.pick([0.074, 0.129, 0.023, 0.204, 0.161, undefined])
        spec.floor = wet(
          recolor(ivory, s.pick([0x6e8988, 0x86aaa9, 0xa6bfb7, 0x8da7ae])),
          s.range(0.47, 0.87),
        )
        spec.sun = [s.range(-0.634, 0.36), s.range(0.77, 0.96), s.range(-0.36, 0.4)]
        break
      case 'arcade':
        this.pillar = s.pick([marble, wall, concrete, plaster])
        this.trim = paint(s.pick([0x984550, 0x317170, 0xb37231, 0x804977]))
        if (s() < 0.35) spec.floor = material(0x345061, 'carpet', 3.15, 0.91, 0.65, STYLE.music)
        break
      case 'night':
        this.pillar = s.pick([wall, concrete, stone])
        this.trim = steel(0x4e4b45)
        spec.floor = wet(base.floor, s.range(0.25, 0.87))
        spec.sky = [0.13, 0.16, 0.27]
        spec.fog = s.range(0.023, 0.051)
        break
    }
    spec.fog *= s.range(0.81, 1.26)
    this.r = new Room(annexId(index), spec)
  }
  get height() {
    return this.r.h
  }
  // These are structural runs only. Finish carpentry and prop collisions are
  // added after structural uniqueness has been measured.
  span(x: number, z: number, w: number, a = 0, d = this.thickness, h = this.height, m = this.wall) {
    if (w < 0.12) return
    this.r.wall(x, z, w, d, m, a, h)
    this.runs.push({ x, z, w, d, a, h })
  }
  between(x1: number, z1: number, x2: number, z2: number, d = this.thickness, h = this.height) {
    this.span(
      (x1 + x2) * 0.5,
      (z1 + z2) * 0.5,
      Math.hypot(x2 - x1, z2 - z1),
      Math.atan2(z1 - z2, x2 - x1),
      d,
      h,
    )
  }
  pier(x: number, z: number, w: number, d = w, a = 0, h = this.height, round = false) {
    if (round) {
      this.r.tube([x, 0, z], [x, h, z], w * 0.5, this.pillar, 18)
      this.r.block(x, z, w * 0.86, w * 0.86, 0, h, a)
      this.r.box(x, h * 0.5, z, w * 0.732, h, w * 0.732, this.pillar, a, false, true, 15)
      this.r.rects.slice(-4).forEach((q) => (q.back = true))
      for (const y of [0.125, h - 0.125])
        this.r.tube([x, y - 0.12, z], [x, y + 0.12, z], w * 0.537, this.trim, 16)
      return
    }
    this.r.wall(x, z, w, d, this.pillar, a, h, 0, null)
    if (h > 0.9 && w > 0.38) {
      for (const y of [0.129, h - 0.124]) this.r.box(x, y, z, w + 0.058, 0.155, d + 0.058, this.trim, a)
    }
  }
  // Leave a real opening, with independently sized side spans.
  gate(
    x: number,
    z: number,
    w: number,
    a: number,
    opening = 2.07,
    offset = 0,
    d = this.thickness,
    arched = false,
  ) {
    const h = Math.min(this.height - 0.14, this.rng.range(2.21, 2.64))
    const t = local(x, z, a)
    const shift = clamp(offset, (opening - w) * 0.5 + 0.18, (w - opening) * 0.5 - 0.18)
    for (const s of [-1, 1]) {
      const width = (w - opening) * 0.5 - shift * s
      const [px, , pz] = t((w - width) * 0.5 * s, 0, 0)
      this.span(px, pz, width, a, d)
      const [jx, , jz] = t(shift + (opening * 0.5 + 0.035) * s, 0, 0)
      this.r.box(jx, h * 0.5, jz, 0.069, h, d + 0.046, this.trim, a)
    }
    const [cx, , cz] = t(shift, 0, 0)
    if (arched && this.height > h + 0.391)
      arch(
        this.r,
        cx,
        cz,
        opening * 0.5,
        h,
        Math.min(opening * 0.45, this.height - h),
        d,
        a,
        this.wall,
        this.height,
        10,
      )
    else if (this.height > h + 0.07) {
      this.r.wall(cx, cz, opening, d, this.wall, a, this.height - h, h, null)
      this.r.box(cx, h - 0.023, cz, opening + 0.12, 0.062, d + 0.046, this.trim, a)
    }
  }
  // An elevated platform with walkable stairs, protected edges and a landing.
  deck(x: number, z: number, w: number, d: number, a: number, rise: number) {
    const t = local(x, z, a),
      run = Math.ceil(rise / 0.181) * 0.301,
      sw = Math.min(w - 0.53, this.rng.range(1.61, 2.62))
    const v = this.district === 'pool' ? ivory : this.r.spec.floor
    this.r.mass(x, rise * 0.5, z, w, rise, d, v, a, 31, true)
    this.r.box(...t(0, rise - 0.106, 0), w + 0.075, 0.123, d + 0.06, this.trim, a)
    for (const s of [-1, 1]) {
      rail(
        this.r,
        t(s * (w * 0.5 - 0.061), rise, -d * 0.5),
        t(s * (w * 0.5 - 0.061), rise, d * 0.5),
        0.86,
        3,
        this.trim,
      )
      rail(
        this.r,
        t(s * sw * 0.5, rise, d * 0.5),
        t(s * (w * 0.5 - 0.061), rise, d * 0.5),
        0.86,
        2,
        this.trim,
      )
    }
    rail(this.r, t(-w * 0.5, rise, -d * 0.5 + 0.058), t(w * 0.5, rise, -d * 0.5 + 0.058), 0.86, 4, this.trim)
    const [sx, , sz] = t(0, 0, d * 0.5 + run)
    stepsWithRails(this.r, sx, sz, sw, Math.ceil(rise / 0.181), rise, run, v, a)
    this.protected.push({ x: sx, z: sz, r: 1.46 })
    this.r.perches.push(place(x, z, rise + 0.04))
  }
}
