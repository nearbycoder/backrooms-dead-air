import * as T from 'three'
import { cross, len, linear, unit } from '../world/math'
import type { Light, Room } from '../world/room'
import { root } from './models'
import { asset } from './transfer'
import sheets from './data/screens.json'

// One small on-demand texture. A paused game or an interruption in the
// narration can continue from the same frame on the simulation clock.
export class TapeDeck {
  readonly source: T.Vector4
  readonly plane: T.Vector4
  readonly frame = new T.Vector4(-1, 0, sheets.columns, 0)
  readonly delta = new T.Vector3()
  private readonly white: T.Vector3
  private readonly entry
  private readonly id: string
  private colors = ''
  private start?: number
  private request = 0
  private disposed = false
  private collected = false
  texture?: T.Texture<ImageBitmap>
  clock?: () => number | undefined
  constructor(room: Room, lamp: Light) {
    this.id = room.spec.zone
    this.entry = sheets.entries[this.id as keyof typeof sheets.entries]
    this.source = new T.Vector4(...lamp.p, room.lamps.indexOf(lamp))
    const face = cross(lamp.u, lamp.v)
    this.plane = new T.Vector4(...unit(face), len(face))
    this.white = new T.Vector3(...linear(lamp.color)).multiplyScalar(lamp.power)
  }
  play(time: number) {
    if (this.disposed || this.start !== undefined || !this.entry) return
    this.start = time + 0.223
    this.colors = atob(this.entry.light)
    this.frame.w = this.entry.rows
    const ticket = ++this.request
    const file = root + 'media/sets/' + this.id + '.webp?edit=' + this.entry.sha
    void asset(file, 6)
      .then((blob) => createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }))
      .then((image) => {
        if (
          this.disposed ||
          ticket !== this.request ||
          image.width !== sheets.width * sheets.columns ||
          image.height !== sheets.height * this.entry.rows
        ) {
          image.close()
          return
        }
        const texture = (this.texture = new T.Texture(image))
        texture.flipY = false
        texture.generateMipmaps = false
        texture.minFilter = texture.magFilter = T.LinearFilter
        texture.needsUpdate = true
      })
      .catch(() => {
        // The original sound and transcript do not depend on this image.
        if (ticket === this.request) this.stop()
      })
  }
  tick(time: number, collected: boolean) {
    if (this.start === undefined) {
      if (collected && !this.collected) this.stop()
      this.collected = collected
      return
    }
    const audio = this.clock?.()
    if (audio !== undefined) this.start = time - audio
    const elapsed = time - this.start
    const count = this.colors.length / 3
    const age = elapsed - count / sheets.rate
    if (age >= 0.52) {
      this.stop()
      return
    }
    if (!this.texture || elapsed < 0) return
    const cursor = Math.min(count - 1, elapsed * sheets.rate)
    const index = Math.floor(cursor)
    this.frame.x = index
    this.frame.y = Math.max(0, age / 0.52)
    // Smooth between adjacent exposure averages, allowing the screen to
    // fall quiet without switching off any other fixture or the skylight.
    for (let k = 0; k < 3; k++) {
      const i = 3 * index + k
      const a = this.colors.charCodeAt(i) / 255
      const b = index + 1 < count ? this.colors.charCodeAt(i + 3) / 255 : a
      const radiance = T.MathUtils.lerp(a * a, b * b, cursor - index)
      const watt = (0.12 + Math.min(5.5, 13.8 * radiance)) * (1 - this.frame.y) ** 2
      this.delta.setComponent(k, watt - this.white.getComponent(k))
    }
  }
  private stop() {
    this.request++
    this.texture?.image.close()
    this.texture?.dispose()
    this.texture = undefined
    this.clock = undefined
    this.start = undefined
    this.colors = ''
    this.collected = true
    this.frame.x = -2
    this.frame.y = 1
    this.delta.copy(this.white).negate()
  }
  dispose() {
    this.disposed = true
    this.stop()
  }
}
