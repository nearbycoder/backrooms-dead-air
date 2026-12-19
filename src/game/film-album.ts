import { channels } from '../world/channel/library'

const key = 'deadair.channel.1'
let database: Promise<IDBDatabase> | undefined
function storage() {
  if (!database)
    database = new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(key, 1)
      req.onupgradeneeded = () => req.result.createObjectStore('frames')
      req.onsuccess = () => resolve(req.result)
      req.onerror = req.onblocked = () => reject(new Error('Photo storage unavailable'))
    })
  return database
}
async function write(slot: number, blob: Blob) {
  const db = await storage()
  return new Promise<void>((resolve, reject) => {
    const t = db.transaction('frames', 'readwrite')
    t.oncomplete = () => resolve()
    t.onabort = t.onerror = () => reject(t.error)
    t.objectStore('frames').put(blob, slot)
  })
}
async function read(slot: number) {
  const db = await storage()
  return new Promise<Blob | undefined>((resolve, reject) => {
    const r = db.transaction('frames').objectStore('frames').get(slot)
    r.onsuccess = () => resolve(r.result instanceof Blob ? r.result : undefined)
    r.onerror = () => reject(r.error)
  })
}

// Record only the rendered world, before WebGL releases the drawing buffer.
// Keep its original framing even when a phone is held vertically.
export function printFrame(source: HTMLCanvasElement, extended: boolean) {
  const canvas = document.createElement('canvas')
  const w = source.width,
    h = source.height,
    k = Math.min(1, 640 / Math.max(w, h))
  canvas.width = Math.max(1, Math.round(w * k))
  canvas.height = Math.max(1, Math.round(h * k))
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx || w === 0 || h === 0) return
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  if (extended) {
    // The HDR presentation maps 0.77 to paper white. Expand the
    // normalized SDR part on the small copy without touching the game.
    const p = ctx.getImageData(0, 0, canvas.width, canvas.height)
    for (let i = 0; i < p.data.length; i += 4) for (let j = 0; j < 3; j++) p.data[i + j] /= 0.77
    ctx.putImageData(p, 0, 0)
  }
  return new Promise<Blob | undefined>((resolve) =>
    canvas.toBlob((blob) => resolve(blob ?? undefined), 'image/jpeg', 0.844),
  )
}

// Separate lifetimes. Game over clears every tape and live objective.
// Channel numbers and private stills belong to the player across runs.
export class FilmAlbum {
  readonly have = new Set<number>()
  private memory = new Map<number, Promise<Blob | undefined>>()
  persistent = true
  pictures = true
  constructor() {
    this.sync()
  }
  private sync() {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
      if (Array.isArray(stored))
        for (const value of stored) {
          if (Number.isInteger(value) && value >= 0 && value < channels.length) this.have.add(value)
        }
    } catch {
      this.persistent = false
    }
  }
  register(slot: number) {
    if (!Number.isInteger(slot) || !channels[slot] || this.have.has(slot)) return false
    this.sync()
    this.have.add(slot)
    try {
      localStorage.setItem(key, JSON.stringify([...this.have]))
      this.persistent = true
    } catch {
      this.persistent = false
    }
    return true
  }
  develop(slot: number, source: HTMLCanvasElement, extended: boolean) {
    const encode = async () => {
      try {
        const blob = await printFrame(source, extended)
        if (blob) {
          if (this.persistent)
            try {
              await write(slot, blob)
            } catch {
              this.pictures = false
            }
          return blob
        }
      } catch {
        /* A blocked canvas read must not stop the next frame. */
      }
      this.pictures = false
    }
    this.memory.set(slot, encode())
  }
  async picture(slot: number) {
    if (!this.have.has(slot)) return
    if (!this.memory.has(slot))
      this.memory.set(
        slot,
        read(slot).catch(() => undefined),
      )
    return this.memory.get(slot)
  }
  count(chapter: number) {
    let n = 0
    for (let j = 0; j < 8; j++) if (this.have.has(chapter * 8 + j)) n++
    return n
  }
  get complete() {
    return this.have.size === channels.length
  }
}
