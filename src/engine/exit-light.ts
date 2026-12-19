// Sunlight through a distant exterior. At bake time we know the sun,
// sky and exterior geometry. At load time we know the walls in this hall.
import * as T from 'three'
import { rayBox } from '../game/physics'
import { Q, turn, unit, type V } from '../world/math'
import { SIZE, type Obstacle } from '../world/room'
import { weather } from '../world/outside/climate'
import { height, sill, width, type Passage } from '../world/outside/destinations'
import exits from './data/exits.json'
import type { Placement } from './plate'

export const columns = 96,
  rows = 114
const maxTravel = 18
const bottom = 0.021
const zero = new T.Vector4()
const dark = new T.Vector3()

// Project only the bounds that can cast a shadow inside the opening. The
// map stores the first hit distance from the sill, not distance from the
// eye. A wall receiving light can be illuminated on one side and dark on
// the other. The blue channel carries the exterior visibility.
export function shadowField(door: Passage, blockers: Obstacle[], sun: V, mask: number[]) {
  if (sun[2] >= 0) return
  const { a } = door
  const [dx, dz] = turn(-sun[0], -sun[2], a)
  const ray: V = [dx, -sun[1], dz]
  const slopeX = -sun[0] / sun[2],
    slopeY = -sun[1] / sun[2]
  const cutoff = Math.min(maxTravel, (height + bottom) / sun[1])
  const o: V = [0, 0, 0]
  let nearest: Float32Array | undefined
  const c = Math.cos(a),
    s = Math.sin(a)
  for (const box of blockers) {
    if (box.top < 0.03 || box.bottom > height + bottom) continue
    const x = box.x - door.x,
      z = box.z - door.z
    const d = x * s + z * c - sill
    const co = Math.cos(box.a - a),
      si = Math.sin(box.a - a)
    const radius = Math.abs(box.sx * si) + Math.abs(box.sz * co)
    if (d + radius <= 0 || d - radius > cutoff * -sun[2]) continue
    const center = x * c - z * s + slopeX * d
    const span = box.sx * Math.abs(co - slopeX * si) + box.sz * Math.abs(si + slopeX * co)
    const x0 = Math.max(0, Math.floor(columns * (0.5 + (center - span) / width)))
    const x1 = Math.min(columns, Math.ceil(columns * (0.5 + (center + span) / width)))
    const y0 = Math.max(0, Math.floor((rows * (box.bottom - bottom + (d - radius) * slopeY)) / height))
    const y1 = Math.min(rows, Math.ceil((rows * (box.top - bottom + (d + radius) * slopeY)) / height))
    if (x0 >= x1 || y0 >= y1) continue
    nearest ??= new Float32Array(columns * rows).fill(maxTravel)
    for (let i = x0; i < x1; i++) {
      const u = ((i + 0.5) / columns - 0.5) * width
      o[0] = door.x + u * c + sill * s
      o[2] = door.z - u * s + sill * c
      for (let j = y0; j < y1; j++) {
        o[1] = bottom + ((j + 0.5) * height) / rows
        const k = i + j * columns
        const hit = rayBox(box, o, ray, nearest[k])
        if (hit < nearest[k]) nearest[k] = hit
      }
    }
  }
  if (!nearest && mask.length === 2 && mask[1] === 255) return
  const bytes = new Uint8Array(rows * columns * 4)
  let texel = 0
  for (let i = 0; i < mask.length; i += 2) {
    for (let j = 0; j < mask[i]; j++) {
      const shadow = Math.round(((nearest?.[texel] ?? maxTravel) * 65535) / maxTravel)
      bytes[4 * texel] = shadow >> 8
      bytes[4 * texel + 1] = shadow & 255
      bytes[4 * texel + 2] = mask[i + 1]
      bytes[4 * texel + 3] = 255
      texel++
    }
  }
  const field = new T.DataTexture(bytes, columns, rows)
  field.magFilter = field.minFilter = T.LinearFilter
  field.needsUpdate = true
  return field
}

export function exitLight(place: Placement, available: boolean) {
  const d = place.door
  const none = { uExitPlane: zero, uExitRay: zero, uExitPower: zero, uExitSky: dark, uExitBounce: dark }
  if (!d || place.room.spec.exterior || !Object.hasOwn(exits, d.id)) return { uniforms: none }
  const id = d.id as keyof typeof exits
  const climate = weather[id],
    source = exits[id]
  const dir = unit(climate.sun)
  const [x, z] = turn(d.x - SIZE * place.x, d.z - SIZE * place.z, -place.turn * Q)
  const local = { ...d, x, z, a: d.a - place.turn * Q }
  const inward: V = [Math.sin(local.a), 0, Math.cos(local.a)]
  const blocks = place.room.solids
  let reach = 4.85
  const at: V = [x + inward[0] * sill, 1.16, z + inward[2] * sill]
  for (const b of blocks) reach = Math.min(reach, rayBox(b, at, inward, reach))
  const texture = available ? shadowField(local, blocks, dir, source.mask) : undefined
  const uniforms = {
    uExitPlane: new T.Vector4(at[0], at[2], inward[0], inward[2]),
    uExitRay: new T.Vector4(...dir, reach),
    uExitPower: new T.Vector4(...climate.day, texture ? 1 : available ? 0 : -1),
    uExitSky: new T.Vector3().fromArray(source.direct),
    uExitBounce: new T.Vector3().fromArray(source.bounce),
  }
  return { uniforms, texture }
}

// The volume and dust use a single affine transform from the draw origin
// to normalized opening (U, V) and path length from the plane in metres.
// Keep the origin move on the CPU, including on the return through the door.
export const emptyBeam = {
  uBeamProject: new T.Matrix4(),
  uBeamSun: new T.Vector4(0, 0, 0, 0),
  uBeamPower: new T.Vector4(0, 0, 0, 0),
  uBeamMask: null,
}
export class ExitBeam {
  private projection = new T.Matrix4()
  private base = new T.Vector3()
  private values: {
    uBeamProject: T.Matrix4
    uBeamSun: T.Vector4
    uBeamPower: T.Vector4
    uBeamMask: T.Texture | null
  }
  constructor(d: Passage, ray: T.Vector4, power: T.Vector4, mask?: T.Texture) {
    const c = Math.cos(d.a),
      s = Math.sin(d.a)
    const [dx, dz] = turn(ray.x, ray.z, d.a)
    const travel = Math.min(17, (height + bottom) / ray.y, power.w < 0 ? -ray.w / ray.z : Infinity)
    this.base.set(d.x + s * sill, bottom, d.z + c * sill)
    const x = -s / ray.z,
      z = -c / ray.z
    this.projection.set(
      (c + ray.x * x) / width,
      0,
      (-s + ray.x * z) / width,
      0.5,
      (ray.y * x) / height,
      1 / height,
      (ray.y * z) / height,
      0,
      x,
      0,
      z,
      0,
      0,
      0,
      0,
      1,
    )
    this.values = {
      uBeamProject: new T.Matrix4(),
      uBeamSun: new T.Vector4(dx, ray.y, dz, travel),
      uBeamPower: power,
      uBeamMask: mask ?? null,
    }
  }
  at(offset: T.Vector3) {
    this.values.uBeamProject
      .makeTranslation(offset.x - this.base.x, -this.base.y, offset.z - this.base.z)
      .premultiply(this.projection)
    return this.values
  }
}
