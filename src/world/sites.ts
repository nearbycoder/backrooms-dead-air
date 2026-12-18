import { type Zone } from './room'
import { hash } from './math'
export type Site = { id: string; zone: Zone; title: string; h: number; recording: string }
export const sites: Site[] = [
  {
    id: 'inversion',
    zone: 'yellow',
    title: 'The Inversion',
    h: 16.2,
    recording:
      'The camera falls up through a ceiling tile. A hundred people are standing on the other side, listening.',
  },
  {
    id: 'flyover',
    zone: 'garage',
    title: 'The Flyover',
    h: 14.3,
    recording: 'Brake lights come on for sixty miles. The car ahead of us is our car, with our luggage.',
  },
  {
    id: 'heart',
    zone: 'pipes',
    title: 'Boiler Nine',
    h: 19.8,
    recording: 'The pressure gauge has two hands. At a quarter past eleven they begin moving backwards.',
  },
  {
    id: 'exchange',
    zone: 'office',
    title: 'The Exchange',
    h: 15.9,
    recording:
      'Every file has a picture of the door we came through. The last file has a photograph of us leaving.',
  },
  {
    id: 'court',
    zone: 'hotel',
    title: 'The Inner Court',
    h: 21.4,
    recording: 'When the elevator opens, the floor number reads HOME. The carpet is wet under my shoes.',
  },
  {
    id: 'cathedral',
    zone: 'pool',
    title: 'The Rain Cathedral',
    h: 13.8,
    recording:
      'The water stopped falling for a second. I could see our parking lot, upside down in the glass.',
  },
  {
    id: 'screen',
    zone: 'arcade',
    title: 'The Final Showing',
    h: 14.6,
    recording:
      'There is no film in the projector. I can hear the audience breathing whenever the screen goes dark.',
  },
  {
    id: 'still',
    zone: 'night',
    title: 'Stillwater',
    h: 17.7,
    recording:
      'Someone left the porch light on for me. Through the screen door I can see the back of my own head.',
  },
]
export const siteIDs = sites.flatMap((s) => Array.from({ length: 9 }, (_, j) => s.id + '-' + j))
export const siteIndex = new Map(siteIDs.map((name, i) => [name, i]))
// Each 240 m region contains one exceptionally large, contiguous interior.
export function landmarkAt(seed: number, x: number, z: number) {
  const { u, v, id } = landmarkCenter(seed, Math.floor(x / 10), Math.floor(z / 10))
  const dx = x - u,
    dz = z - v
  if (Math.abs(dx) > 1 || Math.abs(dz) > 1) return
  return { name: siteIDs[id * 9 + (dz + 1) * 3 + dx + 1], id, u, v }
}
export function landmarkCenter(seed: number, i: number, j: number) {
  const h = hash(seed, i, j, 9901)
  const u = i * 10 + 3 + (h % 5),
    v = j * 10 + 3 + ((h >>> 8) % 5)
  return { u, v, id: (h >>> 16) % sites.length }
}

// The long bathhouse spans seven rooms and an adjoining service yard.
export const bathIDs = [
  'morrow',
  'dry-hall',
  'works-yard',
  'filtration',
  'lockers-east',
  'washroom',
  'deep-end',
  'lantern-bath',
]
export function bathsAt(x: number, z: number) {
  // The first baths lie just beyond the starting corridor. Displace later
  // copies off that axis. Multiples of ten keep them out of the large halls.
  const u = Math.round(x / 30),
    v = Math.round(-z / 30)
  const h = hash(u, v, 1267)
  if ((u || v) && (h >>> 18) % 3 !== 0) return
  const col = x - 30 * u - (!u && !v ? 0 : ((h % 3) - 1) * 10)
  if (col !== 0 && col !== -1) return
  const row = -z - 30 * v - (!u && !v ? 0 : ((h >>> 8) % 16) - 10)
  if (col === -1 && row === 3) return bathIDs[2]
  if (col !== 0 || row < 2 || row > 8) return
  return bathIDs[row < 4 ? row - 2 : row - 1]
}
export function bathZone(id: string): Zone {
  return id === 'morrow' ? 'yellow' : id === 'filtration' ? 'pipes' : id === 'works-yard' ? 'garage' : 'pool'
}
