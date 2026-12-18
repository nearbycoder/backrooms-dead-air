import type { Physics } from './physics'
import type { Section } from '../world/atlas'
import type { Profile, Spot } from '../world/room'
import { stock } from '../world/stockroom'
import { passages } from '../world/gates'
import { clamp, type V } from '../world/math'
import { mill, lantern, transmitter, firePit, piazza } from '../world/outside/landmarks'

type Listener = { x: number; z: number; eye: number; yaw: number }
type SoundPath = { door: Spot; dest?: { room: { spec: Profile } }; link?: Spot }
type Spill = { space: Profile; pan: number; mix: number; source: number }
const center: V = [0, 0, 0]
const emitters: Record<string, V> = {
  'last-fill': [-22.41, 1, 0.764],
  'last-train': [6.731, 0.812, 10.84],
  'hollow-point': lantern,
  farrow: mill,
  relay: transmitter,
  innings: [-1.621, 6.473, -28.657],
  camp: firePit,
  'bell-square': piazza,
}
function outdoorRange(id: string) {
  return id === 'camp' ? 15 : id === 'bell-square' ? 24 : 58
}
function exteriorVolume(id: string, door: Spot) {
  const [x, y, z] = emitters[id] ?? center
  const distance = Math.hypot(x - door.x, y - door.y - 1.48, z - door.z)
  return Math.max(0, 1 - distance / outdoorRange(id)) ** 2
}
export function locate(p: Listener, world: Physics, x: number, y: number, z: number, range: number) {
  const dx = x - p.x,
    dz = z - p.z,
    h = Math.hypot(dx, dz)
  const d = Math.hypot(h, y - p.eye)
  const pan = clamp((dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)) / Math.max(0.5, h), -1, 1)
  if (d > range) return { amount: 0, pan }
  const wall = world.ray([p.x, p.eye, p.z], [x, y, z])
  const indirect = wall < d - 0.5
  const amount = (1 - d / range) ** 2 * (indirect ? 0.259 : 1)
  return { amount, pan: pan * (indirect ? 0.7 : 1) }
}
// Look at the closest open lane on each shared edge. A wall between the
// listener and a doorway damps the higher frequencies of the next room.
export function acoustics(
  p: Listener,
  world: Physics,
  here: Section,
  tapes?: ReadonlySet<string>,
  portal?: SoundPath,
  elevator?: SoundPath,
  gap = 0,
) {
  const spill: Spill[] = []
  // The doorway is a directional sound source. Combine the two sound fields
  // at the sill itself and use the real occlusion of the approach elsewhere.
  const opening = (x: number, y: number, z: number, space: Profile, area: number, other?: Spot) => {
    if (area <= 0) return
    const { amount, pan } = locate(p, world, x, y + 1.48, z, 11)
    if (!amount) return
    const source = space.exterior && other ? exteriorVolume(space.exterior, other) : 0
    const mix = Math.min(0.5, 0.54 * amount) * area
    // As the opening fills the field around the listener it loses direction.
    spill.push({ space, pan: pan * Math.min(1, Math.hypot(x - p.x, z - p.z) / 1.45), mix, source })
  }
  const { entrance } = world
  if (entrance && world.inStore) {
    const angle = Math.min(Math.PI / 2, Math.abs(entrance.hall.panel?.a ?? 0))
    const other = here === entrance.shop ? entrance.hall : entrance.shop
    opening(0, 0, stock.z, other.room.spec, Math.sqrt(1 - Math.cos(angle)))
  }
  if (portal?.dest && !world.car) {
    const { x, y, z } = portal.door
    opening(x, y, z, portal.dest.room.spec, 1, portal.link)
  }
  if (elevator?.dest && gap > 0) {
    const { x, y, z } = elevator.door
    opening(x, y, z, elevator.dest.room.spec, gap, elevator.link)
  }
  const outside = here.room.spec.exterior
  if (outside) {
    const [x, y, z] = emitters[outside] ?? center
    const range = outdoorRange(outside)
    return { outside, spill, source: locate(p, world, x, Math.max(0.619, y), z, range) }
  }
  const radio = here.tapes.length
    ? tapes?.has(here.room.spec.zone)
      ? undefined
      : here.tapes[0]
    : here.radios[0]
  const source = radio ? locate(p, world, radio.x, radio.y + 0.261, radio.z, 13) : { amount: 0, pan: 0 }
  const neighbor = { water: 0, machines: 0, hum: 0, pan: 0 }
  const ax = here.x,
    az = here.z
  if (!world.inStore && !world.car) {
    let max = 0
    for (const [dx, dz] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ]) {
      const x = ax * 24 + dx * 12,
        z = az * 24 + dz * 12
      if (Math.abs((p.x - x) * dx + (p.z - z) * dz) > 10) continue
      const mask = passages(world.atlas.seed, ax, az, ax + dx, az + dz)
      if (!mask) continue
      const next = world.atlas.at(ax + dx, az + dz)
      const zone = next.room.spec.zone
      if (zone === here.room.spec.zone) continue
      const type =
        zone === 'pool'
          ? 'water'
          : zone === 'garage' || zone === 'pipes'
            ? 'machines'
            : zone === 'yellow' || zone === 'arcade'
              ? 'hum'
              : undefined
      if (!type) continue
      for (let j = 0; j < 3; j++) {
        if (!(mask & (1 << j))) continue
        const delta = (j - 1) * 7.2
        const hit = locate(p, world, x + Math.abs(dz) * delta, 1.512, z + Math.abs(dx) * delta, 11)
        neighbor[type] = Math.max(neighbor[type], hit.amount)
        if (hit.amount > max) {
          max = hit.amount
          neighbor.pan = hit.pan
        }
      }
    }
  }
  return { source, neighbor, spill }
}
export type EnvironmentSound = ReturnType<typeof acoustics>
