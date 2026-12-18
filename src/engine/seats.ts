import type { BufferAttribute, BufferGeometry } from 'three'
import type { Plate } from './plate'
import { turn, Q } from '../world/math'

// A pivot is an offset and length in the same indexed draw as all of the
// other furniture. Update normals as well, including in the flashlight view.
function pivot(mesh: BufferGeometry, offset: number, size: number, px: number, pz: number, angle: number) {
  const position = mesh.getAttribute('position') as BufferAttribute
  const normal = mesh.getAttribute('normal') as BufferAttribute
  const c = Math.cos(angle),
    s = Math.sin(angle)
  for (let j = offset; j < offset + size; j++) {
    const x = position.getX(j) - px,
      z = position.getZ(j) - pz
    position.setX(j, px + x * c + z * s)
    position.setZ(j, pz - x * s + z * c)
    const nx = normal.getX(j),
      nz = normal.getZ(j)
    normal.setX(j, nx * c + nz * s)
    normal.setZ(j, -nx * s + nz * c)
  }
  for (const attr of [position, normal]) {
    attr.addUpdateRange(offset * 3, size * 3)
    attr.needsUpdate = true
  }
}

export class Seat {
  x: number
  z: number
  yaw: number
  delta = 0
  lastSeen = -Infinity
  constructor(
    public plate: Plate,
    public index: number,
  ) {
    const m = plate.room.models[index]
    const a = plate.place.turn * Q
    const [x, z] = turn(m.p[0], m.p[2], a)
    this.x = plate.scene.position.x + x
    this.z = plate.scene.position.z + z
    this.yaw = m.yaw + a
  }
  apply() {
    const geometry = this.plate.props[0].geometry
    const seats = geometry.userData.seats as Uint32Array
    for (let k = 0; k < seats.length; k += 3) {
      if (seats[k] !== this.index) continue
      const m = this.plate.room.models[this.index]
      pivot(geometry, seats[k + 1], seats[k + 2], m.p[0], m.p[2], this.delta)
      break
    }
  }
}
export class Watchers {
  items: Seat[] = []
  geometry: BufferGeometry
  constructor(public plate: Plate) {
    this.geometry = plate.props[0].geometry
    const slots = this.geometry.userData.seats as Uint32Array | undefined
    if (slots)
      for (let k = 0; k < slots.length; k += 3) {
        const i = slots[k]
        const [x, , z] = plate.room.models[i].p
        if (
          !plate.room.solids.some(
            (b) =>
              Math.abs(b.x - x) < 0.001 &&
              Math.abs(b.z - z) < 0.001 &&
              b.top > 0.64 &&
              b.top < 1.21 &&
              b.sx <= 0.32 &&
              b.sz <= 0.32,
          )
        )
          continue
        this.items.push(new Seat(plate, i))
        if (this.items.length === 8) break
      }
  }
  sync() {
    // The GPU slider can swap the Blender mesh to a different topology.
    const current = this.plate.props[0].geometry
    if (this.geometry === current) return
    this.geometry = current
    for (const chair of this.items) if (chair.delta) chair.apply()
  }
}
