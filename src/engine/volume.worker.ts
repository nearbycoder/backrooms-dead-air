import { unpack } from './volume'

self.onmessage = async ({ data }: MessageEvent<Blob>) => {
  try {
    const field = await unpack(data, new OffscreenCanvas(1, 1))
    self.postMessage(field, { transfer: [field.data.buffer] })
  } catch {
    // A browser can expose OffscreenCanvas but lack a working 2D context.
    self.postMessage(null)
  }
}
