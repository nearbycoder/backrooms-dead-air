import * as T from 'three'
import { casterLayer } from './fixture-shadows'
import { shadowMaterial } from './plate'
import { clamp } from '../world/math'
import { HunterRig, type Pose, type Species } from './hunter-rig'
import { planes, shadePose } from './hunter-light'
import hunterURL from './data/hunters.bin?url'
import { asset } from './transfer'
let samples: Promise<Uint8Array> | undefined
function lighting() {
  return (samples ??= asset(hunterURL, 20, true).then(
    async (blob) => new Uint8Array(await blob.arrayBuffer()),
  ))
}
export { idle, type Species, type Pose } from './hunter-rig'
function shadow() {
  const g = new T.PlaneGeometry(2, 1.44)
  g.rotateX(-Math.PI / 2)
  g.setAttribute(
    'uvAlpha',
    new T.Float32BufferAttribute([-1, -1, 0.87, 1, -1, 0.87, -1, 1, 0.87, 1, 1, 0.87], 3),
  )
  const m = new T.Mesh(g, shadowMaterial)
  m.layers.set(1)
  m.renderOrder = 2
  return m
}
export class Creature extends HunterRig {
  body: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  shade = shadow()
  readonly ready: Promise<void>
  private baked?: Uint8Array
  private age = 0
  private attachedAt = 0
  constructor(species: Species, shader: T.ShaderMaterial) {
    super(species)
    this.body = new T.Mesh(this.bind(), shader)
    this.body.layers.set(2)
    this.body.layers.enable(casterLayer)
    this.body.userData.hunter = true
    this.ready = lighting()
      .then((bytes) => {
        this.baked = planes(bytes, species, this.body.geometry.getAttribute('position').count)
        this.attachedAt = this.age
      })
      .catch(() => {
        samples = undefined
      })
  }
  override pose(pose: Pose) {
    super.pose(pose)
    this.age = pose.time
    if (this.baked && this.skin.live)
      shadePose(
        this.baked,
        pose,
        this.skin.live.array as Float32Array,
        clamp((pose.time - this.attachedAt) * 3.75),
      )
  }
  attach(scene: T.Scene) {
    scene.add(this.body, this.shade)
  }
  place(x: number, y: number, z: number, yaw: number, lift: number) {
    this.body.position.set(x, y + lift, z)
    this.body.rotation.y = yaw
    this.shade.position.set(x, y + 0.014, z)
    this.shade.rotation.y = yaw
    this.shade.scale.setScalar(clamp(1 - lift * 0.32, 0.21, 1))
  }
  dispose() {
    this.body.removeFromParent()
    this.shade.removeFromParent()
    this.body.geometry.dispose()
    this.shade.geometry.dispose()
  }
}
