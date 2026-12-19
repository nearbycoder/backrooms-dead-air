export type Volume = { data: Uint8Array; size: number; frames: number }

// Both OffscreenCanvas and the main-thread fallback unpack the same bytes.
export async function unpack(blob: Blob, canvas: HTMLCanvasElement | OffscreenCanvas): Promise<Volume> {
  const image = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
  // A water or cloud volume can be more than 10,000 rows tall. Stage
  // whole slices in strips of at most 1 MiB, well below mobile canvas limits.
  const w = image.width,
    h = image.height
  const size = w / 3,
    frames = h / size
  let data: Uint8Array
  try {
    if (!Number.isInteger(frames) || !Number.isInteger(size)) throw Error('Invalid 3D texture')
    const rows = size * Math.max(1, Math.floor(1048576 / (w * size * 4)))
    canvas.width = w
    canvas.height = Math.min(rows, h)
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    ctx.globalCompositeOperation = 'copy'
    data = new Uint8Array(size * h * 4)
    let k = 0
    for (let top = 0; top < h; top += rows) {
      const count = Math.min(rows, h - top)
      ctx.drawImage(image, 0, top, w, count, 0, 0, w, count)
      const source = ctx.getImageData(0, 0, w, count).data
      for (let y = 0; y < count; y++)
        for (let x = 0; x < size; x++) {
          const start = 4 * (w * y + x)
          data[k++] = source[start]
          data[k++] = source[start + size * 4]
          data[k++] = source[start + size * 8]
          data[k++] = 255
        }
    }
  } finally {
    image.close()
    canvas.width = canvas.height = 0
  }
  return { data, size, frames }
}
