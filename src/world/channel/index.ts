import { night } from './night'
import { arcade } from './arcade'
import { pool } from './pool'
import { hotel } from './hotel'
import { office } from './office'
import { pipes } from './pipes'
import type { Room } from '../room'
import { channelAt } from './library'
import { Stage, type Design } from './stage'
import { garage } from './garage'
import { yellow } from './yellow'
export const designs: Design[] = [
  ...yellow,
  ...garage,
  ...pipes,
  ...office,
  ...hotel,
  ...pool,
  ...arcade,
  ...night,
]
export function install(room: Room) {
  const c = channelAt(room.id)
  if (c) designs[c.slot](new Stage(room, c))
  return room
}
