import { annexIndex, wings } from '../world/annex/library'

// Only catalogue numbers cross a game-over boundary. No inventory, door
// position, chalk, photographs, routes or encounter state is stored here.
const storageKey = 'deadair.sketchbook.1'
export class Archive {
  private known = new Set<number>()
  private pending = false
  persistent = true
  constructor() {
    this.read()
  }
  private read() {
    try {
      const list: unknown = JSON.parse(localStorage.getItem(storageKey) || '[]')
      if (Array.isArray(list))
        for (const v of list) {
          if (Number.isInteger(v) && v >= 0 && v < wings.length) this.known.add(v)
        }
    } catch {
      this.persistent = false
    }
  }
  collect(index: number) {
    if (!Number.isInteger(index) || index < 0 || index >= wings.length || this.known.has(index)) return
    this.known.add(index)
    this.pending = true
  }
  visit(name: string) {
    this.collect(annexIndex(name))
  }
  get count() {
    return this.known.size
  }
  get plans() {
    return Array.from(this.known).reverse()
  }
  flush() {
    if (!this.pending) return
    try {
      this.read()
      localStorage.setItem(storageKey, JSON.stringify(Array.from(this.known)))
      this.pending = false
      this.persistent = true
    } catch {
      this.persistent = false
    }
  }
}
