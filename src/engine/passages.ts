import type { Texture } from 'three'
import energyURL from './data/reach.bin?url'
import { asset } from './transfer'
import { lightMap } from './textures'
import type { Plate, Placement } from './plate'
import { catalog } from '../world/catalog'
import { apertureSlot, apertureCount } from '../world/apertures'
import { turn, Q, type V } from '../world/math'
import { rayBox } from '../game/physics'
import { key } from '../world/grid'

const offsets = new Map(catalog.map((id, i) => [id, 3 * i * apertureCount]))
let table: Uint8Array | undefined
let loading: Promise<void> | undefined
function loadEnergy() {
  if (!loading)
    loading = asset(energyURL, 20, true)
      .then(async (blob) => {
        if (blob.size !== 3 * catalog.length * apertureCount)
          throw Error('Incomplete aperture lighting table')
        table = new Uint8Array(await blob.arrayBuffer())
      })
      .catch(() => {
        loading = undefined
      })
  return loading
}

// A small optional second map for static surfaces. It shares the life of
// the base atlas across repeats of the same plan. A missed download
// or a change in quality never blocks room traversal.
export class PassageMap {
  texture?: Texture<ImageBitmap>
  pending?: Promise<void>
  private released = false
  constructor(private id: string) {}
  fetch() {
    if (!this.pending)
      this.pending = lightMap('reach/' + this.id, false, true)
        .then((tex) => {
          if (this.released) {
            tex.image.close?.()
            tex.dispose()
          } else this.texture = tex
        })
        .catch(() => {})
    return this.pending
  }
  dispose() {
    this.released = true
    this.texture?.dispose()
    this.texture?.image.close?.()
  }
}

type Opening = {
  slot: number
  x: number
  z: number
  key: string
  width: number
  matched?: number
}
const empty = new Float32Array(4 * apertureCount)
const noSeam = new Float32Array(4 * apertureCount)
export function passageUniforms(transfer?: PassageLight) {
  return { uIncoming: transfer?.incoming ?? empty, uSill: transfer?.sill ?? noSeam, uTransfer: 0 }
}

export class PassageLight {
  readonly incoming = new Float32Array(4 * apertureCount)
  readonly sill = new Float32Array(4 * apertureCount)
  readonly openings: Opening[] = []
  readonly ready = loadEnergy()
  private offset: number
  private mix = 0
  constructor(place: Placement) {
    this.offset = offsets.get(place.room.id)!
    for (const port of place.links!.ports) {
      const [x, z] = turn(port.x, port.z, place.turn * Q)
      const dx = Math.abs(x) > 11 ? Math.sign(x) : 0,
        dz = Math.abs(z) > 11 ? Math.sign(z) : 0
      const slot = apertureSlot(port.x, port.z)
      const origin: V = [port.x, 1.33, port.z]
      const inward: V = [Math.sin(port.a), 0, Math.cos(port.a)]
      // One center ray per opening prevents the inexpensive approximation
      // from continuing past the first partition in a narrow passage.
      let depth = 4.85
      for (const solid of place.room.solids) depth = Math.min(depth, rayBox(solid, origin, inward, depth))
      this.sill[4 * slot + 3] = depth + 0.126
      this.openings.push({
        slot,
        x: x - 24 * dx,
        z: z - 24 * dz,
        key: key(place.x + dx, place.z + dz),
        width: port.w,
      })
    }
  }
  update(p: Plate, plates: Map<string, Plate>, dt: number, detail: boolean) {
    if (!table) return
    const u = p.shader.uniforms
    const active = detail && p.distance < 10
    const field = p.data.passage
    if (active && !field?.pending) void field?.fetch()
    const detailed = detail && !!field?.texture
    this.mix = Math.max(0, Math.min(1, this.mix + (detailed ? 1 : -1) * Math.max(0, dt) * 3))
    // Values 1..2 blend from the compact sill model to the traced field.
    u.uTransfer.value = 1 + this.mix
    u.uReach.value = this.mix > 0 ? field?.texture : null
    for (const port of this.openings) {
      const other = plates.get(port.key),
        id = other?.scene.id
      if (id === port.matched) continue
      port.matched = id
      const out = 4 * port.slot
      if (!other?.passage) {
        this.incoming[out + 3] = 0
        continue
      }
      const local = turn(port.x, port.z, -other.place.turn * Q)
      const slot = apertureSlot(...local)
      const peer = other.passage.openings.find((o) => o.slot === slot && o.key === p.place.key)
      if (!peer) {
        this.incoming[out + 3] = 0
        continue
      }
      const there = other.passage.offset + 3 * slot
      for (let c = 0; c < 3; c++) {
        const incident = (table[there + c] / 127.5) ** 2
        const present = (table[this.offset + port.slot * 3 + c] / 127.5) ** 2
        this.incoming[out + c] = incident
        this.sill[4 * port.slot + c] = 0.5 * (incident + present)
      }
      this.incoming[out + 3] = Math.min(port.width, peer.width)
    }
  }
}
