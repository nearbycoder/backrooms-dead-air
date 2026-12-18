import { builders, buildDestination } from '../src/world/outside/catalog'
import { catalog, generate } from '../src/world/catalog'
import { writeFileSync } from 'node:fs'
import type { Room } from '../src/world/room'
import { turn, Q } from '../src/world/math'
import { bathIDs, siteIndex } from '../src/world/sites'
// The full frame, return landing, and the first stride must fit. Test all
// four sides offline so signal searches never need to instantiate a room.
function portalMask(r: Room) {
  let mask = 0
  for (let i = 0; i < 4; i++) {
    const angle = i * Q
    const center = -10.73,
      hx = 1.082,
      hz = 0.897
    const blocked = r.solids.some((b) => {
      if (b.bottom > 2.365 || b.top < 0.13) return false
      const [dx, z] = turn(b.x, b.z, -angle),
        dz = z - center
      const c = Math.cos(b.a - angle),
        s = Math.sin(b.a - angle)
      const co = Math.abs(c),
        si = Math.abs(s)
      return (
        Math.abs(dx) < hx + co * b.sx + si * b.sz &&
        Math.abs(dz) < hz + si * b.sx + co * b.sz &&
        Math.abs(dx * c - dz * s) < b.sx + co * hx + si * hz &&
        Math.abs(dx * s + dz * c) < b.sz + si * hx + co * hz
      )
    })
    if (!blocked) mask |= 1 << i
  }
  return mask
}
const restrictions: Record<string, number> = {}
const directory: Record<string, number[][]> = {}
const signs = new Set<string>(['buzz', 'open', 'hours']) // Moving stockroom door
for (const id of catalog) {
  const r = generate(id)
  if (!siteIndex.has(id) && !bathIDs.includes(id) && id !== 'store') {
    const mask = portalMask(r)
    if (mask !== 15) restrictions[id] = mask
  }
  for (const face of r.rects) if (face.sign && !face.sign.startsWith('box:')) signs.add(face.sign)
  directory[id] = [r.tapes, r.phones, r.lifts, r.reels].map((points) => {
    const s = points[0]
    return s ? [s.x, s.z, s.y, s.a].map((n) => Number(n.toFixed(5))) : []
  })
}
for (const face of generate('service-car').rects) if (face.sign) signs.add(face.sign)
for (const id of Object.keys(builders))
  for (const face of buildDestination(id).rects)
    if (face.sign && !face.sign.startsWith('box:')) signs.add(face.sign)
writeFileSync('src/world/points.json', JSON.stringify(directory, null, 1) + '\n')
writeFileSync('src/world/signage.json', JSON.stringify([...signs].sort(), null, 1) + '\n')
writeFileSync('src/world/outside/portal-masks.json', JSON.stringify(restrictions, null, 1) + '\n')
