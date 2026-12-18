import { assemble } from './prop-buffer'
self.onmessage = async ({ data: { id, items, base, compact } }) => {
  try {
    const buffer = await assemble(items, base, compact)
    self.postMessage({ id, buffer }, { transfer: Object.values(buffer).map((v) => v.buffer) })
  } catch (err) {
    self.postMessage({ id, error: String(err) })
  }
}
