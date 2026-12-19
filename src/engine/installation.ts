import * as T from 'three'
import { casterLayer } from './fixture-shadows'
import type { Room } from '../world/room'
import type { Installation } from '../world/channel/stage'
import { Batch } from './geometry'
import { loadModels } from './models'
import { populate } from './props'
import type { Signs } from './signs'

// The geometry belongs to the room template. Each placement only needs
// its transforms, so duplicate wings share buffers and slider changes
// cannot interrupt a running mechanism.
export async function buildMovements(r: Room, signs: Signs, small: boolean, seed: number) {
  const movements = r.installation?.moving
  if (!movements?.length) return []
  const models = populate(
    movements.flatMap((m) => m.body.models),
    seed,
  )
  const packed = await loadModels(models, undefined, small)
  let next = 0
  return movements.map(({ body }) => {
    const batch = new Batch(128)
    for (const f of body.rects) batch.rect(f, signs, 1)
    for (const t of body.tubes) batch.tube(t)
    for (const m of body.models) batch.model(m, packed[next++])
    return batch.finish()
  })
}
export class Apparatus {
  private parts: T.Mesh[] = []
  private pivot = new T.Group()
  constructor(
    readonly scene: Installation,
    geometry: T.BufferGeometry[],
    parent: T.Group,
    material: T.Material,
  ) {
    const p = scene.mark
    this.pivot.position.set(p.x, scene.base, p.z)
    this.pivot.rotation.y = p.a
    parent.add(this.pivot)
    this.parts = geometry.map((g) => {
      const mesh = new T.Mesh(g, material)
      mesh.layers.set(2)
      mesh.layers.enable(casterLayer)
      this.pivot.add(mesh)
      return mesh
    })
    this.update(0)
  }
  update(time: number, eye?: T.Vector3) {
    const { mark, moving } = this.scene
    const yaw = eye ? Math.atan2(eye.x - mark.x, eye.z - mark.z) - mark.a : 0
    for (let i = 0; i < this.parts.length; i++) {
      const [x, y, z, a = 0, b = 0, c = 0] = moving[i].drive(time, yaw)
      const m = this.parts[i]
      m.position.set(x, y, z)
      m.rotation.set(b, a, c, 'YXZ')
    }
  }
}
