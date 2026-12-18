import * as T from 'three'
import type { Model } from '../world/room'
import type { PropBuffer } from './prop-buffer'
import { hash } from '../world/math'

// The same blueprint can furnish two places very differently. The seed only
// changes mesh variations, leaving collision envelopes and baked occluders intact.
export function populate(models: Model[], seed: number) {
  return models.map((model, i) => ({ ...model, variant: (model.variant + hash(seed, i, 74)) % 64 }))
}

function geometry(p: PropBuffer) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(p.position, 3))
  g.setAttribute('normal', new T.BufferAttribute(p.normal, 3, true))
  g.setAttribute('uv', new T.Float16BufferAttribute(p.uv, 2))
  g.setAttribute('lux', new T.BufferAttribute(p.lux, 2))
  g.setAttribute('tint', new T.BufferAttribute(p.tint, 3, true))
  g.setAttribute('surface', new T.Float16BufferAttribute(p.surface, 4))
  g.setAttribute('response', new T.Float16BufferAttribute(p.response, 4))
  g.setIndex(new T.BufferAttribute(p.index, 1))
  g.userData.clusters = p.clusters
  g.userData.seats = p.seats
  if (!p.clusters.length) g.computeBoundingSphere()
  return g
}

export function sectors(buffer: T.BufferGeometry) {
  const data = buffer.userData.clusters as Float32Array | undefined
  if (!data?.length) return [buffer]
  const pieces: T.BufferGeometry[] = []
  for (let i = 0; i < data.length; i += 6) {
    // These draw ranges have a common lifetime. There is still only one GPU
    // upload of each attribute regardless of the number of visible sectors.
    const piece = i === 0 ? buffer : new T.BufferGeometry()
    if (i !== 0) {
      for (const name in buffer.attributes) piece.setAttribute(name, buffer.attributes[name])
      piece.setIndex(buffer.index)
    }
    piece.setDrawRange(data[i], data[i + 1])
    piece.boundingSphere = new T.Sphere(new T.Vector3(data[i + 2], data[i + 3], data[i + 4]), data[i + 5])
    pieces.push(piece)
  }
  return pieces
}

type Ticket = { fallback: () => void; resolve: (b: T.BufferGeometry) => void; reject: (err: Error) => void }
let worker: Worker | undefined,
  serial = 0,
  local = false
const tickets = new Map<number, Ticket>()
export async function furniture(models: Model[], seed?: number, compact = false) {
  if (!models.length) return new T.BufferGeometry()
  const items = seed === undefined ? models : populate(models, seed)
  async function assembleHere() {
    const { assemble } = await import('./prop-buffer')
    return geometry(await assemble(items, undefined, compact))
  }
  if (!window.Worker || local) return assembleHere()
  if (!worker) {
    try {
      worker = new Worker(new URL('./props.worker.ts', import.meta.url), { type: 'module' })
    } catch {
      local = true
      return assembleHere()
    }
    worker.onmessage = ({ data: { id, buffer, error } }) => {
      const ticket = tickets.get(id)
      if (!ticket) return
      tickets.delete(id)
      if (error) ticket.reject(new Error(error))
      else ticket.resolve(geometry(buffer))
    }
    worker.onerror = (e) => {
      e.preventDefault()
      local = true
      for (const t of tickets.values()) t.fallback()
      tickets.clear()
      worker?.terminate()
      worker = undefined
    }
  }
  return new Promise<T.BufferGeometry>((resolve, reject) => {
    const id = serial++
    tickets.set(id, { resolve, reject, fallback: () => void assembleHere().then(resolve, reject) })
    worker!.postMessage({
      id,
      items,
      compact,
      base: new URL(import.meta.env.BASE_URL, document.baseURI).href,
    })
  })
}
