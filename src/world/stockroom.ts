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

// Glazed door on the street side of the shop. The hinge sits in the left
// mullion, and the push bar swings away from the shop floor.
export const street = { x: -7.975, z: 4.39, width: 1.68 }
export function storefront(offset: number, angle = 0): Obstacle {
  const c = Math.cos(angle),
    s = Math.sin(angle),
    sz = street.width / 2
  return {
    x: street.x + sz * s,
    z: street.z + offset + sz * c,
    sx: 0.044,
    sz,
    a: angle,
    c,
    s,
    bottom: 0,
    top: 2.51,
    step: false,
  }
}

// A header maps eight-pixel blocks in the main atlas to strips of square
// samples. Each square includes a one-pixel gutter for bilinear filtering.
export const swingMap = { step: 6, block: 8, columns: 12, header: 96 }
export const swings = (id: string) => id === 'store' || id === 'threshold'
