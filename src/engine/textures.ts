import { asset } from './transfer'
import * as T from 'three'
import { LAYERS } from '../world/surfaces'
import { root } from './models'
import finishURL from './data/ggx.bin?url'
import panelURL from './data/ltc.bin?url'

// The last slice is independent of the surface scans. Reusing this sampler
// keeps the room program within WebGL 2's 16 fragment texture units.
async function finishLayer(data: Uint8Array, dim: number) {
  const side = 64
  const copy = async (url: string, offset: number, planes: number) => {
    const bytes = new Uint8Array(await (await asset(url)).arrayBuffer())
    if (bytes.length !== side * side * 4 * planes) throw Error('Incomplete microfacet lookup table')
    for (let y = 0; y < side * planes; y++) {
      const dst = 4 * (dim * dim * LAYERS.length + y * dim + offset * side)
      data.set(bytes.subarray(y * side * 4, (y + 1) * side * 4), dst)
    }
  }
  await Promise.all([copy(finishURL, 0, 1), copy(panelURL, 1, 2)])
}
async function bitmap(file: string, size?: number, background = false) {
  const blob = await asset(root + file, 20, background)
  const opts: ImageBitmapOptions = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }
  if (size) Object.assign(opts, { resizeWidth: size, resizeHeight: size, resizeQuality: 'high' })
  return await createImageBitmap(blob, opts)
}
export async function lightMap(id: string, small = false, background = false) {
  // Keep the production atlas layout and its lighting in the same release.
  const digest = id.startsWith('reach/') ? import.meta.env.PASSAGE_VERSION : import.meta.env.LIGHT_VERSION
  const version = import.meta.env.PROD ? '?bake=' + digest : ''
  const pixels = await bitmap(
    'light/' + (small ? 'compact/' : '') + id + '.webp' + version,
    undefined,
    background,
  )
  const tex = new T.Texture(pixels)
  tex.minFilter = tex.magFilter = T.LinearFilter
  tex.flipY = false
  tex.generateMipmaps = false
  tex.needsUpdate = true
  return tex
}
let sprig: Promise<T.Texture> | undefined
export function needles() {
  if (!sprig) {
    sprig = bitmap('materials/sprig.webp').then((image) => {
      const t = new T.Texture(image)
      t.flipY = false
      t.minFilter = T.LinearMipmapLinearFilter
      t.anisotropy = 2
      t.needsUpdate = true
      return t
    })
    sprig.catch(() => {
      sprig = undefined
    })
  }
  return sprig
}
export async function surfaces(small: boolean, update: (n: number) => void, background = false) {
  let num = 0
  const layer = async (normal: boolean) => {
    const dim = (small ? 512 : 1024) / (normal ? 2 : 1)
    const slices = LAYERS.length + Number(normal)
    const data = new Uint8Array(dim * dim * 4 * slices)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = dim
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    // Normal maps carry height in alpha. An ordinary source-over draw
    // would mix in the previous layer from this worker's staging canvas.
    ctx.globalCompositeOperation = 'copy'
    const list = LAYERS.map((name, i) => ({ name, i }))
    async function worker() {
      while (list.length) {
        const { name, i } = list.shift()!
        const image = await bitmap(
          'materials/' + (small ? 'compact/' : '') + name + (normal ? '-n' : '') + '.webp?finish=2',
          dim,
          background,
        )
        ctx.drawImage(image, 0, 0, dim, dim)
        image.close()
        data.set(ctx.getImageData(0, 0, dim, dim).data, i * dim * dim * 4)
        update(++num / (2 * LAYERS.length))
      }
    }
    await Promise.all([worker(), worker(), worker(), normal ? finishLayer(data, dim) : null])
    const tex = new T.DataArrayTexture(data, dim, dim, slices)
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.generateMipmaps = true
    tex.minFilter = T.LinearMipmapLinearFilter
    tex.magFilter = T.LinearFilter
    tex.anisotropy = small ? 2 : 4
    tex.needsUpdate = true
    // Immutable arrays are only uploaded once. The context-loss path reloads
    // these files, so the 20 / 80 MiB staging buffer can be collected.
    tex.onUpdate = () => {
      tex.image.data = new Uint8Array(0)
      tex.onUpdate = null
    }
    return tex
  }
  const [albedo, normal] = await Promise.all([layer(false), layer(true)])
  return { albedo, normal }
}

// Each grayscale image is a stack of time slices. Keep slopes and ray
// density in separate bands until after WebP decoding (no chroma blur).
const poolFields = new Map<boolean, Promise<T.Data3DTexture>>()
export function waterField(small: boolean) {
  let promise = poolFields.get(small)
  if (promise) return promise
  promise = loadField(small ? 'water/small.webp' : 'water/field.webp')
  poolFields.set(small, promise)
  promise.catch(() => poolFields.delete(small))
  return promise
}
export async function loadField(file: string) {
  const image = await bitmap(file)
  const canvas = document.createElement('canvas')
  const w = (canvas.width = image.width),
    h = (canvas.height = image.height)
  const size = w / 3,
    frames = h / size
  if (!Number.isInteger(frames) || !Number.isInteger(size)) throw Error('Invalid 3D texture ' + file)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(image, 0, 0)
  image.close()
  const source = ctx.getImageData(0, 0, w, h).data
  const data = new Uint8Array(size * h * 4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < size; x++) {
      const start = 4 * (w * y + x),
        k = 4 * (size * y + x)
      data[k] = source[start]
      data[k + 1] = source[start + size * 4]
      data[k + 2] = source[start + size * 8]
      data[k + 3] = 255
    }
  const t = new T.Data3DTexture(data, size, size, frames)
  t.wrapR = t.wrapS = t.wrapT = T.RepeatWrapping
  t.magFilter = t.minFilter = T.LinearFilter
  t.generateMipmaps = false
  t.needsUpdate = true
  return t
}
