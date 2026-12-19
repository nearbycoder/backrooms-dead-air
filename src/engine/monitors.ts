import * as T from 'three'
import type { Engine } from './renderer'
import type { Plate } from './plate'

// Two fixed store cameras share one 4:3 pair. Once both fields are
// populated, alternate them at the rate of a time-lapse security deck.
// Only the game scene is rendered. No MediaStream or external input.
export class Monitors {
  map?: T.WebGLRenderTarget
  private lens = new T.PerspectiveCamera(60, 4 / 3, 0.052, 42)
  private next = 0
  private previous = -1
  private slot = 0
  private lookAt = new T.Vector3()
  constructor() {
    this.lens.layers.enable(2)
  }
  update(engine: Engine, shop: Plate, time: number) {
    const { gl, scene, level } = engine
    const width = level < 2 ? 160 : level < 4 ? 256 : 352
    const height = (width * 3) / 4
    let count = 1
    if (!this.map || this.map.width !== width * 2 || time < this.previous) {
      this.dispose()
      this.map = new T.WebGLRenderTarget(width * 2, height, { stencilBuffer: false, depthBuffer: true })
      this.map.scissorTest = true
      this.map.texture.name = 'After Hours | stockroom and shop cameras'
      count = 2
    }
    this.previous = time
    const map = this.map
    if (time >= this.next) {
      this.next = time + (level < 2 ? 0.175 : 0.079)
      const old = gl.getRenderTarget(),
        camera = this.lens
      // No feedback loop. CRTs in a camera feed show an unmodulated field.
      engine.all({ uPlayback: null, uPass: 3, uFlash: 0 })
      try {
        for (let i = 0; i < count; i++) {
          const slot = this.slot
          this.slot = 1 - slot
          if (slot === 0) {
            camera.fov = 40
            camera.position.set(0.844, 2.32, -6.126)
            this.lookAt.set(-0.09, 1.17, -11.84)
          } else {
            camera.fov = 65
            camera.position.set(-4.92, 3.088, 7.639)
            this.lookAt.set(1.33, 1.066, -1.214)
          }
          camera.position.applyMatrix4(shop.scene.matrixWorld)
          camera.lookAt(this.lookAt.applyMatrix4(shop.scene.matrixWorld))
          camera.updateProjectionMatrix()
          camera.updateMatrixWorld()
          map.viewport.set(slot * width, 0, width, height)
          map.scissor.copy(map.viewport)
          gl.setRenderTarget(map)
          gl.render(scene, camera)
        }
      } finally {
        gl.setRenderTarget(old)
        engine.all({ uPass: 0, uPlayback: engine.projector.texture })
      }
    }
    shop.set({ uPlayback: map.texture })
  }
  dispose() {
    this.map?.dispose()
    this.map = undefined
    this.previous = -1
    this.slot = this.next = 0
  }
}
