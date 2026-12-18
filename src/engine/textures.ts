import { asset } from './transfer'
import * as T from 'three'
import { LAYERS } from '../world/surfaces'
import { root } from './models'
async function bitmap(file: string, size?: number) {
  const blob = await asset(root + file)
  const opts: ImageBitmapOptions = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }
  if (size) Object.assign(opts, { resizeWidth: size, resizeHeight: size, resizeQuality: 'high' })
  return await createImageBitmap(blob, opts)
}
export async function lightMap(id: string) {
  // Keep the production atlas layout and its lighting in the same release.
  const version = import.meta.env.PROD ? '?bake=' + import.meta.env.LIGHT_VERSION : ''
  const pixels = await bitmap('light/' + id + '.webp' + version)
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
export async function surfaces(small: boolean, update: (n: number) => void) {
  let num = 0
  const layer = async (normal: boolean) => {
    const dim = (small ? 512 : 1024) / (normal ? 2 : 1)
    const data = new Uint8Array(dim * dim * 4 * LAYERS.length)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = dim
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    const list = LAYERS.map((name, i) => ({ name, i }))
    async function worker() {
      while (list.length) {
        const { name, i } = list.shift()!
        const image = await bitmap(
          'materials/' + (small ? 'compact/' : '') + name + (normal ? '-n' : '') + '.webp',
          dim,
        )
        ctx.drawImage(image, 0, 0, dim, dim)
        image.close()
        data.set(ctx.getImageData(0, 0, dim, dim).data, i * dim * dim * 4)
        update(++num / (2 * LAYERS.length))
      }
    }
    await Promise.all([worker(), worker(), worker()])
    const tex = new T.DataArrayTexture(data, dim, dim, LAYERS.length)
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
