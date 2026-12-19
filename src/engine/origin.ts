import { Matrix4, Vector3 } from 'three'
import type { PerspectiveCamera, Scene } from 'three'
import type { Plate } from './plate'
import { SIZE } from '../world/room'

// At 24 km two adjacent float32 values are already almost 2 mm apart.
// Keep the world in doubles until just before submitting it to WebGL.
// 4 sections per axis keeps the eye within 48 m of the draw origin.
export const originStride = 4 * SIZE
export class DrawOrigin {
  offset = new Vector3()
  private shift = new Matrix4()
  private rooms: Plate[] = []
  private eye = new Vector3()

  // Points move by -offset. A transform that accepts world positions
  // needs the inverse translation. This also covers a sun map or cube
  // captured on this frame and reused after a change of origin.
  private move(scene: Scene, x: number, z: number) {
    const delta = this.shift.makeTranslation(x, 0, z)
    for (const obj of scene.children) {
      obj.position.x -= x
      obj.position.z -= z
    }
    for (const p of this.rooms) {
      p.inv.multiply(delta)
      p.sunPane.multiply(delta)
      p.sunMatrix.multiply(delta)
      p.probe.x -= x
      p.probe.z -= z
      p.secondProbe.x -= x
      p.secondProbe.z -= z
    }
    scene.updateMatrixWorld()
  }

  draw(camera: PerspectiveCamera, scene: Scene, plates: Iterable<Plate>, render: () => void) {
    const x = originStride * Math.round(camera.position.x / originStride)
    const z = originStride * Math.round(camera.position.z / originStride)
    if (!(x || z)) return render()
    this.offset.set(x, 0, z)
    this.eye.copy(camera.position)
    for (const p of plates) this.rooms.push(p)
    camera.position.sub(this.offset)
    camera.updateMatrixWorld()
    this.move(scene, x, z)
    try {
      render()
    } finally {
      // Input raycasts, collisions, map keys and the next doorway all use
      // world coordinates, including immediately after this draw.
      this.move(scene, -x, -z)
      this.rooms.length = 0
      camera.position.copy(this.eye)
      camera.updateMatrixWorld()
      this.offset.set(0, 0, 0)
    }
  }
}
