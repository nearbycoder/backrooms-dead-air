import * as T from 'three'
import { CAR, gap, landingHeight } from '../world/lift'
import { brass, dark, light, steel } from '../world/surfaces'
import { mobileMaterial, parts } from './objects'
import type { Plate } from './plate'

// The leaves slide into the jamb. Clip the moving edges at the pocket so
// each pair is a single draw and needs no per-pixel clipping branch.
export class SlidingDoors {
  panel: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  indicator?: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  private rest: Float32Array
  private last = -1
  constructor(plate: Plate) {
    const m = mobileMaterial(plate),
      rail = steel(0x968b77, 0.42),
      skin = steel(0xbcb4a4, 0.365)
    const geometry = parts((r) => {
      for (const side of [-1, 1]) {
        r.box(0.46 * side, 1.15, 0, 0.914, 2.308, 0.038, skin)
        r.box(0.009 * side, 1.15, 0.021, 0.014, 2.302, 0.009, dark)
        r.box(0.029 * side, 1.15, 0.022, 0.013, 2.304, 0.011, rail)
        r.box(0.462 * side, 0.107, 0.021, 0.855, 0.132, 0.006, rail)
        for (const u of [0.07, 0.304, 0.64, 0.808]) r.box(u * side, 0.107, 0.027, 0.007, 0.01, 0.008, brass)
        for (const u of [0.065, 0.077]) r.box(u * side, 1.15, 0.021, 0.005, 2.293, 0.003, rail)
      }
    })
    const position = geometry.getAttribute('position')
    this.rest = Float32Array.from({ length: position.count }, (_, i) => position.getX(i))
    const at = plate.room.lifts[0]
    this.panel = new T.Mesh(geometry, m)
    this.panel.rotation.y = at.a
    this.panel.position.set(at.x - 0.043 * Math.sin(at.a), landingHeight(at), at.z - 0.043 * Math.cos(at.a))
    plate.scene.add(this.panel)
    if (plate.room.id === CAR) {
      const bulb = parts((r) => r.box(0, 0, 0, 0.022, 0.079, 0.028, light(0xf26d1b, 3.5, 0)))
      this.indicator = new T.Mesh(bulb, m)
      this.indicator.position.set(-1.238, 1.702, 0.62)
      plate.scene.add(this.indicator)
    }
  }
  open(f: number) {
    if (f === this.last) return
    this.last = f
    this.panel.visible = f < 0.999
    if (!this.panel.visible) return
    const x = this.panel.geometry.getAttribute('position')
    for (let i = 0; i < x.count; i++) {
      const offset = this.rest[i]
      x.setX(i, Math.sign(offset) * Math.min(0.918, Math.abs(offset) + f * gap * 0.5))
    }
    x.needsUpdate = true
  }
  dispose() {
    this.panel.material.dispose()
    this.panel.geometry.dispose()
    this.indicator?.geometry.dispose()
  }
}
