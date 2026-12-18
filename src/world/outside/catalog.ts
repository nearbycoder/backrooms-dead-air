import { square } from './square'
import { camp } from './camp'
import { ballpark } from './ballpark'
import { city } from './city'
import { farm } from './farm'
import { train } from './train'
import { coast } from './coast'
import { places } from './destinations'
import { outside, finish } from './common'
import { gas } from './gas'
import type { Room } from '../room'
export const builders: Record<string, (r: Room) => void> = {
  'last-fill': gas,
  'bell-square': square,
  camp: camp,
  innings: ballpark,
  relay: city,
  farrow: farm,
  'last-train': train,
  'hollow-point': coast,
}
export function buildDestination(id: string) {
  const site = places.get(id)
  if (!site || !Object.hasOwn(builders, id)) throw Error('No destination ' + id)
  const r = outside(site)
  builders[id](r)
  return finish(r)
}
