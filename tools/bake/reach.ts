import { catalog } from '../../src/world/catalog'
import { bakePassages } from './passages'

const rooms = process.argv.slice(2)
await bakePassages(rooms.length ? rooms : catalog)
