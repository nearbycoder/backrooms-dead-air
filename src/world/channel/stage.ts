import { add, rot, TAU, type V } from '../math'
import { Room, type Spot } from '../room'
import { light, paint, steel, steelPipe, dark, type Finish } from '../surfaces'
import type { Channel } from './library'

export type Pose = [x: number, y: number, z: number, yaw?: number, pitch?: number, roll?: number]
export type Drive = (time: number, look: number) => Pose
export interface Movement {
  body: Room
  drive: Drive
}
export interface Installation {
  slot: number
  mark: Spot
  firstSolid: number
  base: number
  moving: Movement[]
}
export type Design = (s: Stage) => void
export const crimson = paint(0xb72b20),
  ivory = paint(0xe7d6ac),
  aqua = paint(0x227772),
  pipe = steelPipe
export const black = dark,
  zinc = steel(0x7f837b),
  bulb = light(0xffe4bc, 2.61, 0)
export const ice = light(0x9ddcff, 2.84, 0),
  ruby = light(0xff3414, 2.14, 0)
export const around = (count: number, fn: (angle: number, i: number) => void, offset = 0) => {
  for (let i = 0; i < count; i++) fn(offset + (TAU * i) / count, i)
}

// All scene directions are relative to the side the receiver points
// toward. The same builders also construct geometry around a moving pivot.
export class Kit {
  constructor(
    readonly room: Room,
    readonly origin: V = [0, 0, 0],
    readonly yaw = 0,
  ) {}
  at(x: number, y: number, z: number) {
    return add(this.origin, rot([x, y, z], this.yaw))
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    finish: Finish,
    a = 0,
    trace = false,
  ) {
    this.room.box(...this.at(x, y, z), w, h, d, finish, this.yaw + a, false, trace)
  }
  part(
    kind: string,
    x: number,
    y: number,
    z: number,
    yaw = 0,
    scale: number | V = 1,
    pitch = 0,
    roll = 0,
    tint?: number,
  ) {
    this.room.model(
      kind,
      ...this.at(x, y, z),
      this.yaw + yaw,
      undefined,
      typeof scale === 'number' ? [scale, scale, scale] : scale,
      pitch,
      roll,
      tint,
    )
  }
  rod(a: V, b: V, r: number, finish = pipe, steps = 10, r2 = r) {
    this.room.tube(this.at(...a), this.at(...b), r, finish, steps, r2)
  }
  wire(a: V, b: V, slack = 0.18, width = 0.012, finish = black) {
    this.room.wire(this.at(...a), this.at(...b), slack, width, finish)
  }
  // The rotation selects a horizontal hoop or a vertical wheel.
  hoop(center: V, r: number, width: number, finish = pipe, vertical = false, n = 24) {
    const at = (a: number): V =>
      add(center, vertical ? [Math.cos(a) * r, Math.sin(a) * r, 0] : [Math.cos(a) * r, 0, Math.sin(a) * r])
    around(n, (a) => this.rod(at(a), at(a + TAU / n), width, finish, 6))
  }
  disc(x: number, y: number, z: number, r: number, thickness: number, finish: Finish, vertical = false) {
    const h = thickness / 2
    if (vertical) this.rod([x, y, z - h], [x, y, z + h], r, finish, 28)
    else this.rod([x, y - h, z], [x, y + h, z], r, finish, 28)
    this.room.tubes.at(-1)!.closed = true
  }
}

export class Stage extends Kit {
  readonly h: number
  readonly installation: Installation
  readonly slot: number
  constructor(room: Room, c: Channel) {
    const y = Math.max(room.spec.water ?? 0, 0) + 0.004
    super(room, [c.x, y, c.z], c.a)
    this.h = Math.min(6.98, room.h - y - 0.368)
    this.slot = c.slot
    this.installation = { slot: c.slot, mark: c.mark, firstSolid: room.solids.length, base: y, moving: [] }
    room.installation = this.installation
  }
  block(w: number, d: number, x = 0, z = 0, a = 0, top = this.h) {
    const [u, , v] = this.at(x, 0, z)
    this.room.block(u, v, w, d, 0, top + this.origin[1], a + this.yaw)
    this.room.shade(u, v, w * 0.916, d * 0.894, 0.52, this.origin[1] + 0.013, a + this.yaw)
  }
  move(drive: Drive, create: (kit: Kit) => void) {
    const body = new Room(this.room.id + '-mechanism-' + this.installation.moving.length, this.room.spec)
    create(new Kit(body))
    this.installation.moving.push({ body, drive })
  }
  lamp(x: number, y: number, z: number, w: number, d: number, color: number, power: number, visible = true) {
    const p = this.at(x, y, z)
    if (!visible) {
      this.room.area(p, rot([w, 0, 0], this.yaw), rot([0, 0, d], this.yaw), color, power, false)
      return
    }
    // A narrow ballast, flanges and two suspension rods enclose the
    // same prismatic diffuser used by the room fixtures.
    this.room.lamp(p[0], p[2], power, color, p[1], this.yaw, w, d)
    this.box(x, y + 0.071, z, w - 0.108, 0.083, d * 0.6, zinc)
    for (const k of [-1, 1]) {
      this.box(x, y + 0.016, z + k * (d * 0.5 + 0.02), w + 0.052, 0.117, 0.026, black)
      const X = x + k * w * 0.394
      this.rod([X, y + 0.086, z], [X, this.room.h - this.origin[1], z], 0.009, zinc, 5)
    }
  }
  frame(x: number, y: number, z: number, w: number, h: number, m: Finish, width = 0.075) {
    for (const sign of [-1, 1]) {
      this.box(x + (sign * w) / 2, y, z, width, h, width * 1.54, m, 0, true)
      this.box(x, y + (sign * h) / 2, z, w + width, width, width * 1.54, m, 0, true)
    }
  }
}
