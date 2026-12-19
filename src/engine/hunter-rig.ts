import * as T from 'three'
import { Batch } from './geometry'
import { type Finish, material, light, steel } from '../world/surfaces'
import { type V, unit, cross, mix, clamp, TAU } from '../world/math'

export type Species = 'listener' | 'attendant' | 'spool'
export type Pose = {
  time: number
  phase: number
  speed: number
  perch: number
  alert: number
  attack: number
  recoil: number
  watch: number
}
type Ring = [number, number, number, number, number?]
// The surface classes below use coordinates on the animated skin.
const weave = 50,
  leather = 51,
  lacquer = 52,
  china = 53
const skin = material(0x30251e, 'hide', 0.218, 0.394, 0.72, leather),
  dry = material(0x54402d, 'peel', 0.23, 0.54, 0.52, leather)
const shell = material(0x211b16, 'iron', 0.21, 0.24, 0.38, lacquer, 0.21)
const coat = material(0x5c1715, 'fabric', 0.365, 0.786, 0.57, weave),
  velvet = material(0x231615, 'fabric', 0.24, 0.883, 0.46, weave)
const dark = material(0x060302, 'hide', 0.16, 0.824, 0.32, 54)
const throat = material(0x0e0605, 'hide', 0.152, 0.845, 0.23, 54)
const gum = material(0x281d17, 'hide', 0.125, 0.39, 0.52, leather)
const mask = material(0xa28c68, 'peel', 0.349, 0.385, 0.188, china),
  bone = material(0x92785b, 'hide', 0.165, 0.415, 0.214, china)
const cord = material(0x6b4830, 'fabric', 0.129, 0.66, 0.3, weave)
const oxidized = steel(0x54452b, 0.59)
const tendon = material(0x544537, 'hide', 0.089, 0.335, 0.43, leather)
const enamel = material(0x18110f, 'iron', 0.112, 0.195, 0.143, lacquer, 0.4)
const slit = light(0xffde89, 0.97, 0),
  brass = steel(0xc99959)
const wire = material(0x100a09, 'hide', 0.11, 0.34, 0.3, lacquer)
const X: V = [1, 0, 0]
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const sides = [-1, 1]
const { sin, cos } = Math

// A continuous swept cross section follows each animated chain. Only positions
// and normals change. The body, fingers, jaw, teeth and loose fibers cost one draw.
class Skin {
  batch = new Batch(8192)
  offset = 0
  live?: T.InterleavedBuffer
  // First ring in the rest pose. Transport that frame without rolling it
  // when a long arm or a hand passes through the horizontal.
  private roots = new Map<number, [V, V]>()
  sweep(f: Finish, n: number, ...rings: Ring[]) {
    const b = this.batch,
      buf = this.live?.array
    const root = this.offset
    let across: V = X
    let previous: V | undefined
    let along = 0
    const revolutions = buf
      ? 0
      : Math.max(1, Math.round((TAU * Math.max(...rings.map((q) => q[3]))) / f.scale))
    // Physical distance along the resting chain, with a different start
    // on the scan for each thread or limb. Only computed at bind time.
    const originU = buf ? 0 : f.scale * ((root * 0.831) % 1)
    const originV = buf ? 0 : f.scale * ((root * 0.473) % 1)
    for (let j = 0; j < rings.length; j++) {
      const [x, y, z, w, h = w] = rings[j]
      const a = rings[Math.max(0, j - 1)],
        c = rings[Math.min(j + 1, rings.length - 1)]
      const d: V = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
      const l = Math.max(0.0001, Math.hypot(...d)),
        axis = unit(d)
      const slope = (a[3] - c[3]) / l
      if (!j) {
        if (buf) [previous, across] = this.roots.get(root)!
        else if (Math.abs(axis[0]) > 0.94) across = [0, 1, 0]
      } else if (!buf) along += Math.hypot(x - a[0], y - a[1], z - a[2])
      if (previous) {
        const r = 1 + dot(previous, axis)
        if (r > 0.0001) {
          const q = dot(across, axis) / r
          across = [
            across[0] - q * (previous[0] + axis[0]),
            across[1] - q * (previous[1] + axis[1]),
            across[2] - q * (previous[2] + axis[2]),
          ]
        }
      }
      const up = unit(cross(axis, across))
      across = cross(up, axis)
      if (!buf && !j) this.roots.set(root, [axis, across])
      previous = axis
      const start = this.offset
      // Duplicate the rear vertex so no triangle interpolates through the
      // rest of the texture at the azimuth seam.
      for (let k = 0; k <= n; k++) {
        const angle = (TAU * (k === n ? 0 : k)) / n
        const u = -sin(angle),
          v = cos(angle)
        const rx = u * w,
          ry = v * h
        const vx = x + rx * across[0] + ry * up[0],
          vy = y + rx * across[1] + ry * up[1],
          vz = z + rx * across[2] + ry * up[2]
        const ax = u * h,
          ay = v * w,
          az = slope * h
        const fac = 1 / Math.max(0.00001, Math.hypot(ax, ay, az))
        const nx = (across[0] * ax + up[0] * ay + axis[0] * az) * fac,
          ny = (across[1] * ax + up[1] * ay + axis[1] * az) * fac,
          nz = (across[2] * ax + up[2] * ay + axis[2] * az) * fac
        if (buf) {
          let p = this.offset * 21
          buf[p++] = vx
          buf[p++] = vy
          buf[p++] = vz
          buf[p++] = nx
          buf[p++] = ny
          buf[p] = nz
        } else {
          b.write(
            vx,
            vy,
            vz,
            nx,
            ny,
            nz,
            originU + (f.scale * revolutions * k) / n,
            originV + along,
            -2,
            1,
            f,
          )
          if (j && k < n) {
            b.reserve(6)
            const i = start + k,
              o = i + 1,
              span = n + 1
            b.ids.set([i - span, o - span, i, o - span, o, i], b.at)
            b.at += 6
          }
        }
        this.offset++
      }
    }
    // Close cut ends with a separate center normal. The throat is a
    // recess that opens toward the teeth, so only the back has a cap.
    for (const front of [false, true]) {
      if (front && f === throat) continue
      const j = front ? rings.length - 1 : 0
      const a = rings[j],
        beyond = rings[front ? j - 1 : 1]
      const axis = unit([a[0] - beyond[0], a[1] - beyond[1], a[2] - beyond[2]])
      if (buf) {
        const o = this.offset * 21
        for (let i = 0; i < 3; i++) {
          buf[o + i] = a[i]!
          buf[o + i + 3] = axis[i]
        }
      } else {
        b.write(
          a[0],
          a[1],
          a[2],
          ...axis,
          originU + f.scale * revolutions * 0.5,
          originV + (front ? along : 0),
          -2,
          1,
          f,
        )
        const start = root + j * (n + 1)
        b.reserve(n * 3)
        for (let k = 0; k < n; k++) {
          b.ids[b.at++] = this.offset
          b.ids[b.at++] = start + k + (front ? 0 : 1)
          b.ids[b.at++] = start + k + (front ? 1 : 0)
        }
      }
      this.offset++
    }
  }
  capsule(f: Finish, x: number, y: number, z: number, width: number, height = width, depth = width, n = 9) {
    this.sweep(
      f,
      n,
      [x, y - height, z, 0.0008],
      [x, y - 0.66 * height, z, width * 0.74, depth * 0.74],
      [x, y, z, width, depth],
      [x, y + height * 0.69, z, width * 0.724, depth * 0.724],
      [x, y + height, z, 0.0008],
    )
  }
  finish() {
    const geo = this.batch.finish()
    this.live = (geo.getAttribute('position') as T.InterleavedBufferAttribute).data
    this.live.setUsage(T.DynamicDrawUsage)
    geo.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 2.37)
    return geo
  }
}
export const idle: Pose = { time: 0, phase: 0, speed: 0, perch: 0, alert: 0, attack: 0, recoil: 0, watch: 0 }
export class HunterRig {
  skin = new Skin()
  head = new T.Vector3()
  constructor(public species: Species) {}
  bind() {
    this.pose(idle)
    return this.skin.finish()
  }
  pose(pose: Pose) {
    const s = this.skin
    s.offset = 0
    if (this.species === 'spool') this.spool(pose)
    else this.upright(pose)
    if (s.live) s.live.needsUpdate = true
  }
  upright(p: Pose) {
    const usher = this.species === 'attendant',
      s = this.skin
    const { time: t, perch: k, phase: q, alert: rage, attack, watch } = p
    const walking = clamp(p.speed * 0.65)
    const stretch = sin(t * 2.21 + q * 0.14) * 0.017
    const h =
      (usher ? 1.22 : 1.14) + Math.abs(sin(q)) * 0.083 * walking + stretch * 0.32 - k * 0.79 - 0.174 * attack
    const sway = 0.038 * cos(q) * walking + 0.053 * sin(t * 0.95)
    const tilt = 0.27 * walking + 0.51 * attack - 0.17 * watch
    const spine = h + (usher ? 0.742 : 0.653) + stretch - k * 0.38 - tilt * 0.225
    const cx = sway * 0.76 + 0.041 * sin(t * 0.71),
      cz = 0.044 + tilt - 0.095 * k
    const spineMat = usher ? coat : skin
    s.sweep(
      spineMat,
      17,
      [0, h - 0.122, 0, 0.044, 0.054],
      [0, h - 0.041, 0, 0.127, 0.112],
      [sway * 0.51, h + 0.07, -0.024, 0.119, 0.085],
      [sway * 0.81, h + 0.192, -0.038, 0.078, 0.079],
      [cx, spine - 0.282, cz - 0.107, 0.143, 0.129],
      [cx, spine - 0.087, cz - 0.077, 0.221, 0.158],
      [cx, spine + 0.01, cz, 0.25, 0.131],
      [cx, spine + 0.088, cz + 0.019, 0.12, 0.106],
      [cx, spine + 0.11, cz + 0.027, 0.073, 0.068],
    )
    if (!usher) {
      for (let i = 0; i < 7; i++) {
        const w = 0.205 - i * 0.013,
          ry = spine - 0.058 - i * 0.043
        s.sweep(
          i % 3 === 0 ? dry : skin,
          6,
          [-w + cx, ry + 0.031, cz - 0.067, 0.009],
          [-w * 0.814 + cx, ry, cz + 0.034, 0.018],
          [cx, ry - 0.087, cz + 0.074 - i * 0.007, 0.009],
          [cx + w * 0.784, ry, cz + 0.037, 0.017],
          [cx + w, ry + 0.023, cz - 0.071, 0.011],
        )
      }
      for (let i = 0; i < 24; i++) {
        const a = i * 2.398
        const x = cos(a) * 0.19 + cx,
          dy = 0.32 + 0.49 * sin(i * 3.02) ** 2,
          offset = 0.075 * sin(t * 1.93 + i)
        s.sweep(
          wire,
          4,
          [x, spine - 0.08, cz - 0.092, 0.012],
          [x + offset, spine - dy * 0.57, cz - 0.117, 0.008],
          [x + 0.08 * sin(t * 2.1 - 0.8 + i), spine - dy, cz - 0.214 + 0.089 * cos(a), 0.002],
        )
      }
    } else {
      // The coat opens as it walks. Ragged strips swing independently.
      for (let i = 0; i < 33; i++) {
        const a = (i * TAU) / 33,
          x = sin(a),
          z = cos(a),
          offset = sin(i * 3.07 + t * 1.4) * 0.057
        const bow = walking * cos(q + Math.sign(x) * 1.55) * 0.214
        s.sweep(
          i % 8 === 0 ? velvet : coat,
          6,
          [cx + x * 0.149, spine - 0.242, cz + z * 0.144, 0.063],
          [x * 0.184, h + 0.115, z * 0.137, 0.051],
          [x * 0.247, h - 0.276, z * 0.216 + bow * 0.32, 0.064],
          [x * (0.356 + offset), h - 0.71 + 0.133 * sin(i * 2.97), z * 0.241 + bow + offset, 0.023],
        )
      }
      // Raised lapels, rolled edges and a fraying line of braid. The
      // two panels narrow into the waist as the shoulders pitch forward.
      for (const sign of sides) {
        s.sweep(
          velvet,
          8,
          [cx + sign * 0.172, spine + 0.049, cz + 0.063, 0.027, 0.019],
          [cx + sign * 0.138, spine - 0.046, cz + 0.096, 0.047, 0.019],
          [cx + sign * 0.15, spine - 0.079, cz + 0.084, 0.036, 0.015],
          [cx + sign * 0.067, spine - 0.172, cz + 0.061, 0.034, 0.012],
          [cx + sign * 0.025, spine - 0.236, cz + 0.042, 0.008, 0.007],
        )
        s.sweep(
          cord,
          5,
          [cx + sign * 0.136, spine + 0.058, cz + 0.086, 0.005],
          [cx + sign * 0.102, spine - 0.047, cz + 0.115, 0.005],
          [cx + sign * 0.066, spine - 0.123, cz + 0.089, 0.005],
          [cx + sign * 0.024, spine - 0.195, cz + 0.069, 0.003],
        )
      }
      for (let i = 0; i < 4; i++) {
        const y = spine - i * 0.062,
          z = cz + 0.124 - i * 0.014
        s.capsule(oxidized, cx, y, z - 0.005, 0.023, 0.024, 0.01)
        s.capsule(brass, cx, y, z + 0.003, 0.017, 0.017, 0.008)
        s.capsule(velvet, cx, y, z + 0.01, 0.005, 0.005, 0.003, 5)
      }
    }
    const tiltHead = 0.08 * sin(t * 1.3) + 0.186 * watch + 0.04 * sin(t * 19) * rage
    const hx = cx + tiltHead,
      hy = spine + 0.235 + stretch + 0.039 * sin(t * 2) - 0.194 * attack,
      hz = cz + 0.141 + 0.12 * rage + 0.082 * attack
    this.head.set(hx, hy, hz)
    s.sweep(
      skin,
      11,
      [cx, spine, cz, 0.09],
      [cx + 0.024, spine + 0.136, cz + 0.034, 0.053],
      [hx, hy - 0.098, hz - 0.039, 0.055],
      [hx, hy, hz, 0.061],
    )
    this.face(p, hx, hy, hz)
    for (const side of sides) {
      if (!usher) {
        const hookY = mix(spine - 0.39, 1.163, k)
        const hookX = side * mix(0.243, 0.657, k)
        s.sweep(
          skin,
          8,
          [cx + side * 0.156, spine - 0.072, cz - 0.07, 0.056],
          [cx + side * (0.246 + 0.262 * k), mix(spine + 0.082, 0.943, k), cz - 0.29, 0.036],
          [hookX, hookY - 0.053, cz - 0.079, 0.021],
          [hookX, hookY, cz + 0.011, 0.044],
        )
        for (let i = -1; i <= 1; i++)
          s.sweep(
            shell,
            6,
            [hookX, hookY - 0.042, cz + 0.026, 0.016],
            [hookX + side * 0.07, hookY, cz + 0.081 + i * 0.077, 0.014],
            [hookX + side * 0.18, hookY - 0.01, cz + 0.104 + i * 0.118, 0.001],
          )
      }
      const cycle = q + (side > 0 ? Math.PI : 0)
      const foot = sin(cycle) * walking
      const lift = Math.max(0, -cos(cycle)) * 0.293 * walking
      const toeX = side * (0.192 + 0.114 * k + 0.026 * cos(cycle)),
        toeZ = foot * 0.57 + 0.201 * k - 0.26 * attack
      const kneeX = side * (0.183 + 0.231 * k),
        kneeY = h * 0.51 + 0.188 * k + lift * 0.54
      const kneeZ = 0.181 + toeZ * 0.53 + 0.279 * k + 0.191 * lift
      s.sweep(
        usher ? velvet : skin,
        10,
        [side * 0.082, h + 0.041, 0, 0.068],
        [side * 0.124, h * 0.91, 0, 0.097],
        [kneeX, kneeY + 0.056, kneeZ, 0.045],
        [kneeX, kneeY, kneeZ, 0.058],
        [kneeX, kneeY - 0.052, kneeZ - 0.017, 0.043],
        [toeX, 0.233 + lift, toeZ - 0.13, 0.028],
        [toeX, 0.082 + lift, toeZ - 0.038, 0.039],
        [toeX, 0.038 + lift, toeZ + 0.032, 0.042],
        [toeX, 0.016 + lift, toeZ + 0.155, 0.014],
      )
      for (let j = -1; j <= 1; j++)
        s.sweep(
          shell,
          6,
          [toeX, 0.062 + lift, toeZ, 0.026],
          [toeX + j * 0.03, 0.026 + lift, toeZ + 0.14, 0.022],
          [toeX + j * 0.061, 0.017 + lift, toeZ + 0.203 - 0.032 * j, 0.002],
        )
      const a = side * (0.303 + k * 0.213) + cx,
        elbow = side * (0.48 + 0.175 * k + 0.22 * attack) + cx
      const ey = spine - 0.451 + 0.282 * k + 0.194 * attack,
        ez = cz - 0.205 - foot * 0.44 - 0.096 * rage
      const wx = a + side * (0.073 + 0.089 * cos(t + 0.71) - 0.158 * attack)
      const wy =
        spine - 1.124 + 0.521 * k + attack * 0.95 + 0.089 * cos(cycle) * walking + 0.042 * sin(t * 1.69)
      const wz = cz + 0.221 - 0.497 * foot + 0.276 * k + attack * 0.584
      const upper = usher ? coat : skin
      s.sweep(
        upper,
        9,
        [cx + side * 0.174, spine, cz, 0.082],
        [a, spine - 0.024, cz - 0.049, usher ? 0.113 : 0.071],
        [elbow, ey + 0.058, ez, 0.041],
        [elbow, ey, ez, 0.057],
        [elbow, ey - 0.042, ez + 0.013, 0.043],
        [mix(elbow, wx, 0.36), mix(ey, wy, 0.36), mix(ez, wz, 0.36), usher ? 0.077 : 0.046],
        [wx, wy, wz, usher ? 0.083 : 0.025],
      )
      if (usher) {
        const cuff = (d: number, r: number): Ring => [mix(wx, elbow, d), mix(wy, ey, d), mix(wz, ez, d), r]
        s.sweep(velvet, 12, cuff(-0.012, 0.079), cuff(0.011, 0.089), cuff(0.129, 0.087), cuff(0.141, 0.077))
        for (const d of [0.042, 0.077])
          s.sweep(cord, 12, cuff(d, 0.088), cuff(d + 0.008, 0.09), cuff(d + 0.013, 0.088))
      } else {
        // Pairs of cords pull taut against the elbow in the reaching pose.
        for (const dir of sides)
          s.sweep(
            tendon,
            5,
            [elbow + dir * 0.033, ey, ez + 0.039, 0.008],
            [mix(elbow, wx, 0.22) + dir * 0.024, mix(ey, wy, 0.22), mix(ez, wz, 0.22) + 0.046, 0.012],
            [mix(elbow, wx, 0.64) + dir * 0.021, mix(ey, wy, 0.64), mix(ez, wz, 0.64) + 0.034, 0.007],
            [wx + dir * 0.015, wy - 0.056, wz + 0.049, 0.003],
          )
        s.capsule(dry, elbow + side * 0.025, ey, ez - 0.031, 0.041, 0.055, 0.041)
      }
      s.sweep(
        usher ? mask : dry,
        7,
        [wx, wy + 0.042, wz, 0.027],
        [wx, wy - 0.048, wz + 0.031, 0.046, 0.027],
        [wx, wy - 0.131, wz + 0.071, 0.053, 0.02],
      )
      for (let i = -2; i <= 2; i++) {
        const h1 = wy - 0.26 + 0.017 * i,
          claw = 0.107 - 0.023 * Math.abs(i) + rage * 0.071
        const curl = 0.053 * sin(t * 3.52 + i * 0.43 + side)
        s.sweep(
          usher ? bone : skin,
          6,
          [wx + 0.021 * i, wy - 0.105, wz + 0.072, 0.013],
          [wx + 0.034 * i, h1 + 0.021, wz + 0.11, 0.014],
          [wx + 0.043 * i + curl, h1 - claw * 0.71, wz + 0.111 + claw, 0.008],
          [wx + 0.029 * i + curl, h1 - claw, wz + claw * 0.5, 0.001],
        )
      }
    }
  }
  face(p: Pose, x: number, y: number, z: number) {
    const s = this.skin,
      t = p.time
    if (this.species === 'attendant') {
      s.capsule(velvet, x, y, z - 0.045, 0.189, 0.232, 0.153, 14)
      s.sweep(
        mask,
        18,
        [x, y - 0.202, z + 0.102, 0.002],
        [x, y - 0.186, z + 0.118, 0.041, 0.022],
        [x, y - 0.121, z + 0.124, 0.083, 0.038],
        [x, y + 0.027, z + 0.112, 0.115, 0.061],
        [x, y + 0.101, z + 0.084, 0.106, 0.063],
        [x, y + 0.135, z + 0.088, 0.011],
      )
      for (const i of sides) {
        const orbit = x + i * 0.051
        s.sweep(
          bone,
          6,
          [orbit - i * 0.033, y + 0.021, z + 0.171, 0.001],
          [orbit - i * 0.016, y + 0.031, z + 0.17, 0.005],
          [orbit + i * 0.003, y + 0.037, z + 0.164, 0.006],
          [orbit + i * 0.034, y + 0.034, z + 0.15, 0.002],
        )
        s.capsule(dark, orbit, y + 0.022, z + 0.164, 0.029, 0.011, 0.009)
        s.capsule(enamel, orbit - i * 0.004, y + 0.021, z + 0.172, 0.007, 0.008, 0.003)
        s.capsule(brass, x + i * 0.11, y - 0.006, z + 0.119, 0.005, 0.005, 0.005, 6)
        s.sweep(
          dark,
          5,
          [x + i * 0.047, y + 0.033, z + 0.167, 0.006],
          [x + i * 0.044, y - 0.053, z + 0.165, 0.004],
          [x + i * 0.06, y - 0.116, z + 0.154, 0.001],
        )
      }
      s.sweep(
        mask,
        9,
        [x, y - 0.069, z + 0.164, 0.009, 0.012],
        [x, y - 0.054, z + 0.166, 0.013, 0.019],
        [x, y + 0.033, z + 0.163, 0.004, 0.011],
      )
      s.capsule(dark, x, y - 0.097, z + 0.164, 0.032, 0.009 + 0.024 * p.attack, 0.009)
      s.sweep(
        velvet,
        18,
        [x, y + 0.102, z, 0.211, 0.191],
        [x, y + 0.143, z, 0.21, 0.189],
        [x, y + 0.16, z, 0.167, 0.15],
        [x, y + 0.257, z, 0.158, 0.147],
        [x, y + 0.271, z, 0.001],
      )
      s.sweep(coat, 20, [x, y + 0.174, z, 0.17, 0.154], [x, y + 0.236, z, 0.164, 0.15])
      for (const band of [0.165, 0.227])
        s.sweep(brass, 20, [x, y + band, z, 0.171, 0.155], [x, y + band + 0.008, z, 0.171, 0.155])
      s.capsule(oxidized, x, y + 0.202, z + 0.15, 0.033, 0.027, 0.008, 12)
      s.sweep(
        brass,
        6,
        [x - 0.019, y + 0.202, z + 0.16, 0.004],
        [x, y + 0.215, z + 0.16, 0.006],
        [x + 0.019, y + 0.202, z + 0.16, 0.004],
      )
      for (let i = 0; i < 18; i++) {
        const dx = cos(i * 1.95) * 0.166
        s.sweep(
          velvet,
          5,
          [x + dx, y + 0.03, z, 0.023],
          [x + dx, y - 0.174, z + 0.047, 0.021],
          [x + dx * 1.23, y - 0.26 - 0.051 * cos(i), z + 0.035 + 0.037 * cos(t * 2 + i + 0.3), 0.013],
          [x + dx * 1.35, y - 0.4 - 0.138 * cos(i), z + 0.023 + 0.051 * cos(t * 2 + i), 0.003],
        )
        // Fine loose threads leave the heavy strips at different lengths.
        for (const sign of sides) {
          const curl = 0.04 * sin(i * 5.39 + t * 2.23 + sign)
          s.sweep(
            wire,
            4,
            [x + dx + sign * 0.014, y - 0.037, z + 0.012, 0.0041],
            [x + dx + sign * 0.013, y - 0.176, z + 0.069, 0.003],
            [
              x + dx * 1.26 + curl,
              y - 0.292 - 0.063 * cos(i),
              z + 0.054 + 0.037 * cos(t * 2 + i + 0.3),
              0.002,
            ],
            [
              x + dx * 1.38 + curl * 1.31,
              y - 0.441 - 0.11 * cos(i + sign),
              z + 0.037 + 0.059 * cos(t * 2 + i),
              0.0006,
            ],
          )
        }
      }
    } else {
      s.sweep(
        skin,
        19,
        [x, y - 0.203, z + 0.012, 0.021],
        [x, y - 0.104, z - 0.034, 0.116, 0.076],
        [x, y + 0.008, z - 0.045, 0.141, 0.094],
        [x, y + 0.098, z - 0.046, 0.127, 0.146],
        [x, y + 0.165, z - 0.051, 0.064, 0.098],
        [x, y + 0.183, z - 0.067, 0.001],
      )
      const gape = 0.041 + p.alert * 0.043 + p.attack * 0.095 + 0.006 * sin(t * 3.9)
      const center = y - 0.0205 - gape * 0.5,
        radius = 0.103 + gape * 0.5
      s.sweep(
        throat,
        24,
        [x, center, z + 0.052, 0.025, 0.036],
        [x, center, z + 0.094, 0.061, radius * 0.69],
        [x, center, z + 0.137, 0.084, radius * 0.88],
        [x, center, z + 0.184, 0.098, radius],
      )
      for (const i of sides) {
        const rim: Ring[] = []
        for (let j = 0; j <= 14; j++) {
          const a = (Math.PI * j) / 14
          rim.push([
            x + i * 0.099 * sin(a),
            center + radius * cos(a),
            z + 0.175 - 0.013 * sin(a),
            0.015 + 0.004 * cos(4 * a),
          ])
        }
        s.sweep(gum, 7, ...rim)
        s.sweep(
          dry,
          8,
          [x + i * 0.136, y + 0.023, z + 0.026, 0.056],
          [x + i * 0.122, y - 0.074, z + 0.11, 0.027],
          [x + i * 0.081, y - 0.126 - gape, z + 0.165, 0.027],
          [x + i * 0.036, y - 0.127 - gape, z + 0.203, 0.009],
        )
        for (let j = 0; j < 8; j++) {
          const a = ((j + 0.48) * Math.PI) / 16
          const px = sin(a) * i
          for (const dir of sides) {
            const py = cos(a) * dir
            const length = 0.032 + 0.018 * sin(j * 2.732 + i + dir) + 0.007 * Number(j === 2)
            const rootZ = z + 0.179 - 0.011 * sin(a)
            s.sweep(
              bone,
              6,
              [x + px * 0.096, center + py * radius, rootZ, 0.0085],
              [
                x + px * (0.096 - length * 0.34),
                center + py * (radius - 0.34 * length),
                rootZ + 0.018,
                0.0057,
              ],
              [x + px * (0.096 - length * 0.75), center + py * (radius - length), rootZ + 0.013, 0.0008],
            )
          }
        }
        for (let j = 0; j < 4; j++) {
          const dx = 0.048 + 0.021 * j
          s.capsule(shell, x + i * dx, y + 0.081 - 0.014 * j, z + 0.117 - 0.009 * j, 0.022, 0.031, 0.036)
          s.capsule(
            slit,
            x + i * dx,
            y + 0.083 - 0.014 * j,
            z + 0.152 - 0.009 * j,
            0.008,
            0.014 - 0.002 * j,
            0.007,
          )
        }
        for (let j = 0; j < 9; j++) {
          const shift = sin(t * 2.5 + j) * 0.047
          s.sweep(
            wire,
            5,
            [x + i * 0.081, y + 0.093, z - 0.048, 0.015],
            [x + i * (0.162 + 0.016 * j), y + 0.129 + 0.023 * j, z - 0.094, 0.01],
            [x + i * (0.257 + 0.019 * j) + shift * 0.45, y + 0.151 + 0.005 * j, z - 0.143, 0.008],
            [x + i * (0.31 + 0.018 * j) + shift, y + 0.115 - 0.013 * j, z - 0.136, 0.006],
            [x + i * (0.34 + 0.02 * j) + shift, y - 0.036 - 0.014 * j, z - 0.142 + 0.053 * sin(j), 0.005],
            [
              x + i * (0.344 + j * 0.021) + shift,
              y - 0.27 - 0.19 * sin(j * 2.17),
              z - 0.16 + 0.121 * sin(j),
              0.002,
            ],
          )
        }
      }
    }
  }
  spool(p: Pose) {
    const s = this.skin,
      t = p.time,
      q = p.phase,
      run = clamp(p.speed * 0.67)
    const h =
      0.482 +
      0.078 * sin(q * 2) * run +
      0.052 * sin(t * 3) -
      p.recoil * 0.194 -
      p.perch * 0.159 +
      p.attack * 0.681
    s.sweep(
      shell,
      17,
      [0, h + 0.087, -0.581, 0.006],
      [0, h + 0.157, -0.431, 0.161, 0.22],
      [0, h + 0.091, -0.312, 0.252, 0.26],
      [0, h, -0.125, 0.223, 0.181],
      [0, h, 0.12, 0.218, 0.173],
      [0, h, 0.31, 0.114, 0.138],
    )
    for (let j = 0; j < 11; j++) {
      const z = -0.43 + j * 0.057,
        y = h + 0.046 - z * 0.21
      const r = 0.253 + 0.021 * sin(j * 0.62)
      s.sweep(
        j % 4 === 0 ? dry : skin,
        16,
        [0, y, z, r, r * 0.834],
        [0, y, z + 0.019, r + 0.015, r * 0.878],
        [0, y, z + 0.04, r, r * 0.834],
      )
    }
    const x = 0.067 * sin(t * 3.8),
      y = h + 0.073 + 0.026 * cos(t * 5.7) - 0.08 * p.recoil,
      z = 0.343
    this.head.set(x, y, z)
    s.capsule(skin, x, y, z, 0.177, 0.134, 0.117, 14)
    for (const i of sides) {
      for (let j = 0; j < 4; j++) {
        s.capsule(slit, x + i * (0.023 + j * 0.027), y + 0.071 - 0.012 * j, z + 0.104, 0.014, 0.009, 0.014)
        const rhythm = q + (j % 2) * Math.PI + (i > 0 ? Math.PI : 0) + 0.213 * j
        const legY = h + 0.114 + 0.147 * cos(j) + 0.146 * Math.max(0, sin(rhythm)) * run
        const legZ = (j - 1.614) * 0.274
        const endZ = legZ * 1.74 + 0.313 * cos(rhythm) * run,
          legX = i * (0.479 + 0.131 * sin(j * 2) + 0.059 * cos(rhythm))
        const endX = i * (0.641 + 0.156 * sin(j * 1.078)),
          endY = 0.014 + 0.175 * Math.max(0, sin(rhythm)) * run
        s.sweep(
          skin,
          8,
          [i * 0.14, h, legZ * 0.69, 0.061],
          [i * 0.303, h + 0.041, legZ, 0.034],
          [legX, legY, legZ * 1.42, 0.047],
          [legX * 1.148, legY - 0.114, legZ * 1.52, 0.024],
          [endX, 0.144 + endY, endZ - 0.021, 0.027],
          [endX, endY, endZ, 0.006],
        )
        s.capsule(shell, legX, legY, legZ * 1.42, 0.052, 0.066, 0.056)
        s.capsule(oxidized, legX + i * 0.047, legY, legZ * 1.42, 0.013, 0.019, 0.019, 7)
        s.sweep(
          enamel,
          7,
          [legX * 0.968, legY + 0.031, legZ * 1.42, 0.019],
          [legX * 1.147, legY + 0.082, legZ * 1.44, 0.008],
          [legX * 1.24, legY + 0.177, legZ * 1.45, 0.001],
        )
        for (const sign of sides)
          s.sweep(
            dry,
            5,
            [endX, endY + 0.076, endZ, 0.014],
            [endX + i * 0.027, endY + 0.017, endZ + sign * 0.021, 0.014],
            [endX + i * 0.04, endY - 0.005, endZ + sign * 0.052, 0.001],
          )
      }
      const jaw = i * (0.173 + 0.033 * sin(t * 6) + 0.096 * p.attack)
      s.sweep(
        dry,
        9,
        [x + i * 0.13, y - 0.032, z + 0.035, 0.053],
        [x + jaw, y - 0.091, z + 0.138, 0.04],
        [x + jaw * 0.71, y - 0.152, z + 0.174, 0.026],
        [x + jaw * 0.21, y - 0.103, z + 0.141, 0.004],
      )
      for (let j = 0; j < 6; j++)
        s.sweep(
          wire,
          4,
          [x + i * 0.128, y - 0.038, z, 0.013],
          [x + jaw * (1.36 + j * 0.15), y - 0.122, z + 0.181, 0.005],
          [x + jaw * 1.48, y - 0.243 + 0.047 * sin(t * 7 + j), z + 0.23 + j * 0.042, 0.001],
        )
    }
  }
}
