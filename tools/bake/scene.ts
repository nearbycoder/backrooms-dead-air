import { shadowShapes } from './shapes'
import { createHash } from 'node:crypto'
import { layout, PROBE_X, PROBE_Y, type Room } from '../../src/world/room'
import { linear, mul, type V } from '../../src/world/math'
import { builders, buildDestination } from '../../src/world/outside/catalog'
import { generate } from '../../src/world/catalog'
import { stock, leaf } from '../../src/world/stockroom'
import { timber } from '../../src/world/surfaces'
import fs from 'node:fs'
// Hash the expanded tracer. Extracting the shared BVH into a header
// leaves existing lightmaps valid. Changes to ray tests still invalidate them.
const source = fs
  .readFileSync('tools/bake/tracer.cpp', 'utf8')
  .replace('#include "irradiance.hpp"\n', () => fs.readFileSync('tools/bake/irradiance.hpp', 'utf8'))
  .replace('#include "rays.hpp"\n', () => fs.readFileSync('tools/bake/rays.hpp', 'utf8'))
const format = (v: V) => v.map((x) => +x.toFixed(6)).join(' ')
// The same transport description identifies each bake when checking the release.
export function exportScene(id: string, angle = 0) {
  const r: Room = Object.hasOwn(builders, id) ? buildDestination(id) : generate(id)
  // At the stockroom hinge both floors and their lights take part in
  // transport. The moving slab casts shadows without taking an atlas chart.
  if (id === 'store' || id === 'threshold') {
    const inShop = id === 'store'
    r.context.push({ id: inShop ? 'threshold' : 'store', x: 0, z: inShop ? -1 : 1 })
    const slab = leaf(angle)
    r.box(
      slab.x,
      stock.height * 0.5,
      slab.z - (inShop ? 24 : 0),
      stock.width,
      stock.height,
      stock.depth,
      timber(0x8d6036),
      slab.a,
      false,
      true,
    )
  }
  const { width, height, rects } = layout(r)
  const atlas = new Map(rects.map((d) => [d.f, d]))
  const opaque = r.rects.filter((f) => f.trace || f.map)
  opaque.push(...shadowShapes(r))
  // Joined rooms share geometry during transport, but only write to their
  // own charts. A vehicle in the yard can block sun inside the old pool.
  const lights = [...r.lamps]
  for (const side of r.context) {
    const other = generate(side.id)
    const translated = (p: V): V => [p[0] + 24 * side.x, p[1], p[2] + 24 * side.z]
    for (const q of [...other.rects, ...shadowShapes(other)])
      if (q.trace) opaque.push({ ...q, p: translated(q.p) })
    for (const lamp of other.lamps) lights.push({ ...lamp, p: translated(lamp.p) })
  }
  const { sky, sun, daylight, glass } = r.spec
  // A 72 m exterior uses the same 16x6x16 probe grid as an interior.
  // Uniformly scaling all positions and area emitters preserves solid angles.
  const scale = r.spec.exterior ? 1 / 3 : 1
  const coord = (p: V) => format(mul(p, scale))
  const data =
    [
      [
        width,
        height,
        PROBE_X,
        PROBE_Y,
        r.h * scale,
        format(sky ?? [0.085, 0.078, 0.055]),
        format(sun ?? [0, 1, 0]),
        format(daylight ?? [0, 0, 0]),
        ...(glass ?? [0, 0, 0, 0]),
        opaque.length,
        lights.length,
        scale,
      ].join(' '),
      ...opaque.map((f) => {
        const uv = atlas.get(f)
        return [
          coord(f.p),
          coord(f.u),
          coord(f.v),
          format(linear(f.m.color)),
          +f.trace,
          uv?.x ?? 0,
          uv?.y ?? 0,
          uv?.w ?? 0,
          uv?.h ?? 0,
        ].join(' ')
      }),
      ...lights.map((l) =>
        [coord(l.p), coord(l.u), coord(l.v), format(mul(linear(l.color), l.power))].join(' '),
      ),
    ].join('\n') + '\n'
  const sha = createHash('sha256').update(data).update(source).digest('hex').slice(0, 12)
  return { data, width, height, sha }
}
