import * as T from 'three'
import { mobileMaterial, parts } from './objects'
import { stock, street } from '../world/stockroom'
import { brass, dark, paint, steel, timber } from '../world/surfaces'
import type { Plate } from './plate'
import type { Signs } from './signs'

// Local origin is at the hinge pin, on the latch-side face of the jamb.
// Both the shop and the hall can draw the shut door independently.
export function stockPanel(plate: Plate, signs: Signs) {
  const { width: w, height: h, depth: d } = stock
  const trim = steel(0xc3ac81),
    bronze = steel(0x76512a),
    end = timber(0x563219),
    face = timber(0x975934)
  const geo = parts((r) => {
    r.box(-w * 0.5, h / 2 + 0.006, 0, w, h - 0.012, d, end)
    r.box(-w * 0.5, h / 2 + 0.009, 0.029, w - 0.014, h - 0.024, 0.004, face)
    // The reverse face has no handle.
    r.box(-w * 0.5, h / 2 + 0.009, -0.029, w - 0.014, h - 0.024, 0.004, paint(0x867558))
    r.box(-w * 0.5, 1.654, 0.037, 0.57, 0.196, 0.012, bronze)
    r.sign('buzz', -w * 0.5, 1.654, 0.044, 0.553, 0.181, 0, 0.043)
    for (const sign of [-1, 1]) {
      const z = sign * 0.034
      r.box(-w * 0.5, 0.144, z, w - 0.063, 0.215, 0.006, trim)
      for (const x of [-w + 0.061, -w * 0.5, -0.061]) {
        for (const y of [0.064, 0.228]) r.tube([x, y, z], [x, y, sign * 0.039], 0.0065, bronze)
      }
    }
    // Escutcheon, latch, keyway and a bent lever.
    const x = -w + 0.116
    r.box(x, 1.021, 0.036, 0.092, 0.307, 0.015, brass)
    r.tube([x, 0.949, 0.04], [x, 0.949, 0.06], 0.023, trim)
    r.box(x, 0.949, 0.061, 0.005, 0.021, 0.004, dark)
    r.tube([x, 1.076, 0.04], [x, 1.076, 0.079], 0.036, bronze)
    r.tube([x, 1.076, 0.075], [x, 1.076, 0.136], 0.019, brass)
    r.tube([x - 0.006, 1.076, 0.13], [x + 0.183, 1.065, 0.13], 0.021, brass)
    r.tube([x + 0.18, 1.065, 0.131], [x + 0.186, 1.065, 0.085], 0.018, brass)
    r.box(-w - 0.001, 1.069, 0, 0.004, 0.144, 0.045, trim)
    for (const y of [0.228, 1.032, 2.043]) {
      r.tube([0, y, -0.035], [0, y + 0.111, -0.035], 0.013, trim)
      r.box(-0.033, y + 0.055, -0.033, 0.063, 0.113, 0.006, bronze)
    }
    r.box(-0.301, h - 0.116, -0.058, 0.344, 0.085, 0.067, bronze)
    r.tube([-0.193, h - 0.112, -0.087], [-0.193, h - 0.112, -0.135], 0.021, trim)
    r.box(-0.308, h - 0.107, -0.135, 0.248, 0.023, 0.025, trim)
  }, signs)
  const panel = new T.Mesh(geo, mobileMaterial(plate))
  // The door only swings between two roofed spaces. At the edge of the
  // shop's sunlight atlas the missing hall would otherwise admit direct sun.
  panel.material.uniforms.uDay = { value: new T.Vector3() }
  panel.position.set(w / 2, 0, stock.z - (plate.room.id === 'store' ? 24 : 0))
  panel.layers.set(2)
  plate.scene.add(panel)
  return panel
}

export function frontPanel(plate: Plate, signs: Signs) {
  const ink = paint(0x14262d),
    edge = steel(0xa39c79),
    w = street.width
  const geo = parts((r) => {
    for (const dz of [0.041, w - 0.041]) {
      r.box(0, 1.247, dz, 0.071, 2.476, 0.082, ink)
      r.box(0.038, 1.24, dz, 0.014, 2.41, 0.037, edge)
    }
    for (const y of [0.343, 0.634, 2.438]) r.box(0, y, w / 2, 0.072, 0.066, w - 0.099, ink)
    r.box(0, 0.181, w / 2, 0.076, 0.346, w, ink)
    r.box(0.043, 0.171, w / 2, 0.012, 0.208, w - 0.18, edge)
    for (const dz of [0.15, w - 0.15]) r.box(0.068, 1.108, dz, 0.104, 0.108, 0.101, edge)
    r.box(0.121, 1.11, w / 2, 0.049, 0.068, w - 0.223, brass)
    for (const y of [0.334, 1.104, 2.217]) r.tube([-0.012, y, 0], [-0.012, y + 0.128, 0], 0.043, brass)
    r.box(0.021, 1.946, 0.691, 0.037, 0.452, 1.126, ink)
    r.sign('open', 0.044, 1.946, 0.691, 1.063, 0.396, Math.PI / 2, 1.26)
    r.sign('hours', 0.028, 1.483, 1.206, 0.38, 0.5, Math.PI / 2)
    for (const d of [-1, 1]) r.tube([0.02, 2.148, 0.691 + d * 0.416], [0.02, 2.404, 0.694], 0.007, edge)
  }, signs)
  const mesh = new T.Mesh(geo, mobileMaterial(plate))
  mesh.position.set(street.x, 0, street.z)
  mesh.layers.set(2)
  plate.scene.add(mesh)
  return mesh
}
