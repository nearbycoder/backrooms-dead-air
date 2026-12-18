import { identify } from '../distribution'
import restrictions from './portal-masks.json'
import type { Spot } from '../room'
import { hash, Q, turn } from '../math'
import { landmarkAt, bathsAt } from '../sites'

export const destinations = [
  {
    id: 'last-fill',
    title: 'Exit 19',
    card: 'Half a tank',
    memory: 'The clerk gave me this photo as change. That is my car at pump two. I came on foot.',
  },
  {
    id: 'hollow-point',
    title: 'Hollow Point',
    card: 'Low tide',
    memory: 'The lighthouse blinks in time with the shop sign. Both go dark for eleven seconds.',
  },
  {
    id: 'last-train',
    title: 'Winter Transfer',
    card: 'Northbound',
    memory: 'The man at the ticket window said every train is the last train. His window is boarded up.',
  },
  {
    id: 'farrow',
    title: 'Farrow Field',
    card: 'A good harvest',
    memory: 'My brother is standing in the barn door. He was still a baby when we sold this place.',
  },
  {
    id: 'relay',
    title: 'Channel Six',
    card: 'Test pattern',
    memory:
      'The red light on the transmitter went out. For an instant the whole city was a ceiling of white tiles.',
  },
  {
    id: 'innings',
    title: 'Sunday League',
    card: 'Extra innings',
    memory: 'Look closely at the empty stand. Every shadow belongs to somebody.',
  },
  {
    id: 'camp',
    title: 'Copperwood',
    card: 'Visitor register',
    memory: 'The ranger wrote my name on the back of this one. His handwriting is just like mine.',
  },
  {
    id: 'bell-square',
    title: 'Bell Square',
    card: 'The next hour',
    memory:
      'Eight pictures of places that are gone. When I turn this one over, I can hear water in the paper.',
  },
] as const
export type Destination = (typeof destinations)[number]
export const places = new Map<string, Destination>(destinations.map((d) => [d.id, d]))
export type Passage = Spot & { id: string }
export const width = 1.946,
  height = 2.32
export const entry = (id: string): Passage => ({ x: 0, y: 0, z: 31.6, a: Math.PI, id })
// Dimensions include the door frame. Approach from the normal side.
export function portalSides(id: string) {
  return (restrictions as Record<string, number>)[id] ?? 15
}
function sideFor(name: string, rotation: number, desired: number, first: boolean) {
  const mask = portalSides(name)
  for (let j = 0; j < 4; j++) {
    const n = (desired + j) & 3
    if ((!first || n !== 1) && mask & (1 << ((n - rotation) & 3))) return n
  }
}
export function doorAt(seed: number, x: number, z: number): Passage | undefined {
  const first = x === 1 && z === 0
  const k = hash(seed, x, z, 64892)
  if (!first && (Math.max(Math.abs(x), Math.abs(z)) < 2 || k % 14 !== 0)) return
  if (landmarkAt(seed, x, z) || bathsAt(x, z)) return
  const plan = identify(seed, x, z)
  const side = sideFor(plan.name, plan.turn, first ? 3 : (k >>> 8) % 4, first)
  if (side === undefined) return
  const a = side * Q
  const [dx, dz] = turn(0, -11.396, a)
  const id = destinations[first ? hash(seed, 447) % destinations.length : (k >>> 15) % destinations.length].id
  return { id, x: x * 24 + dx, z: z * 24 + dz, y: 0, a }
}
export function faces(d: Passage | undefined, x: number, z: number) {
  return !!d && Math.abs(d.x - x * 24) < 13 && Math.abs(d.z - z * 24) < 13
}
// Camera and point mapping use the same rigid transform. The normal is
// reversed so a stride into one opening comes out of the other opening.
export function relative(door: Spot, x: number, z: number) {
  return turn(x - door.x, z - door.z, -door.a)
}
// The two metal saddles meet just ahead of the backing wall. Use exactly
// the same transform for the eye that sees through it and for a walking body.
export const sill = 0.215
export function throughDoor(from: Spot, to: Spot, x: number, z: number) {
  const [side, depth] = relative(from, x, z)
  const [dx, dz] = turn(-side, 2 * sill - depth, to.a)
  return { x: to.x + dx, z: to.z + dz, angle: to.a + Math.PI - from.a }
}
export function crossPlane(door: Spot, fromX: number, fromZ: number, x: number, z: number, y: number) {
  const [u, start] = relative(door, fromX, fromZ),
    [v, end] = relative(door, x, z)
  const distance = start - end
  if (y > 0.26 || distance < 0.0001 || start < -0.07 || end > sill) return false
  const t = Math.min(1, Math.max(0, (start - sill) / distance))
  return Math.abs(u + (v - u) * t) < width * 0.5 - 0.108
}
