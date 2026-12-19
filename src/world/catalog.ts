import { yellowIDs, arcadeIDs, nightIDs, officeIDs, hotelIDs, garageIDs, pipeIDs, poolIDs } from './ids'
export { byZone } from './ids'
import { install } from './channel'
import { annex } from './annex'
import { wings, annexIndex } from './annex/library'
import { baths } from './baths'
import { landmark } from './landmarks'
import { siteIDs, siteIndex, bathIDs } from './sites'
import { mall, night } from './retail'
import { office, hotel } from './workplaces'
import { garage, pipes } from './industrial'
import { pool } from './pools'
import { yellow } from './threshold'
import { videoStore } from './store'
import { CAR, serviceCar } from './lift'
import type { Room } from './room'
export const catalog = [
  'store',
  ...yellowIDs,
  ...poolIDs,
  ...garageIDs,
  ...pipeIDs,
  ...officeIDs,
  ...hotelIDs,
  ...arcadeIDs,
  ...nightIDs,
  ...siteIDs,
  ...bathIDs,
  ...wings,
]
export function generate(id: string): Room {
  const index = annexIndex(id)
  if (wings[index] === id) return install(annex(index))
  if (bathIDs.includes(id)) return baths(id)
  if (siteIndex.has(id)) return landmark(id)
  if (id === 'store') return videoStore()
  if (id === CAR) return serviceCar()
  if (yellowIDs.includes(id)) return yellow(id)
  if (poolIDs.includes(id)) return pool(id)
  if (garageIDs.includes(id)) return garage(id)
  if (pipeIDs.includes(id)) return pipes(id)
  if (officeIDs.includes(id)) return office(id)
  if (hotelIDs.includes(id)) return hotel(id)
  if (arcadeIDs.includes(id)) return mall(id)
  if (nightIDs.includes(id)) return night(id)
  throw new Error('Unknown plate ' + id)
}
