import type { Obstacle } from './room'

// The stockroom floor ends at the southern edge of the first carpeted hall.
// A single hinge in world space drives both the visible panel and the solid.
export const stock = { z: 11.82, width: 1.32, height: 2.27, depth: 0.058, swing: 1.69 }
export function leaf(angle = 0): Obstacle {
  const sx = stock.width / 2
  const c = Math.cos(angle),
    s = -Math.sin(angle)
  return {
    x: sx - sx * c,
    z: stock.z + sx * s,
    sx,
    sz: stock.depth / 2,
    a: -angle,
    c,
    s,
    bottom: 0,
    top: stock.height,
    step: false,
  }
}
