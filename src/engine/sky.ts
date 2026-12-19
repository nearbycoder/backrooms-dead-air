import * as T from 'three'
import overcast from './shaders/overcast.frag?raw'
import { FullPass, target, uniforms } from './optics'
import { radiance } from './radiance'
import fragmentShader from './shaders/sky.frag?raw'
import type { Destination } from '../world/outside/destinations'
import { loadField } from './textures'
import { grades } from '../world/outside/climate'
export function sky(id: string, sun: T.Vector3, daylight: T.Vector3) {
  const [top, rim, clouds, opacity, value, night] = grades[id as Destination['id']]
  const rgb = (n: number) => new T.Color(n).multiplyScalar(value)
  const drift = new T.Vector2(0.00157 * (night ? -1 : 1), -0.00053)
  const interval = 2.5
  const mat = new T.ShaderMaterial({
    glslVersion: T.GLSL3,
    side: T.BackSide,
    depthWrite: false,
    uniforms: uniforms({
      zenith: rgb(top),
      horizon: rgb(rim),
      overcast: rgb(clouds),
      sun,
      sunColor: daylight,
      opacity,
      night,
      previousSky: null,
      nextSky: null,
      interval,
      blend: 0,
      fill: 0,
      drift,
      time: 0,
      level: 2,
    }),
    vertexShader: `out vec3 vDirection;
    void main(){
      vDirection=position;
      vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position=clip.xyww;
    }`,
    fragmentShader: radiance + fragmentShader,
  })
  const mesh = new T.Mesh(new T.BoxGeometry(2, 2, 2), mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 90
  mesh.layers.set(1)
  let disposed = false,
    request = 0
  let field: T.Data3DTexture | undefined
  const offset = new T.Vector2()
  const integrate = new FullPass(overcast, { offset, bank: null, budget: 0 })
  const frames = [0, 1].map(() => ({ stamp: -Infinity, target: target(1, 1, false) }))
  let fallback = false,
    arrive: number | undefined
  const prepare = (gl: T.WebGLRenderer, time: number, level: number) => {
    if (!field) {
      fallback = true
      return
    }
    const u = mat.uniforms
    const stamp = Math.floor(time / interval)
    const size = [256, 320, 448, 640, 832, 1024][level]
    // A normal walking frame only needs two filtered texture reads.
    // When the clock rolls forward, reuse the slot that just expired.
    const frame = (index: number) => {
      const entry = frames[index & 1]
      if (entry.stamp !== index || entry.target.width !== size) {
        entry.target.setSize(size, size)
        offset.copy(drift).multiplyScalar(index * interval)
        integrate.set({ bank: field, budget: level / 5 })
        integrate.draw(gl, entry.target)
        entry.stamp = index
      }
      return entry.target.texture
    }
    u.previousSky.value = frame(stamp)
    u.nextSky.value = frame(stamp + 1)
    u.blend.value = time / interval - stamp
    if (arrive === undefined) arrive = time
    u.fill.value = fallback ? T.MathUtils.smoothstep(time - arrive, 0, 0.53) : 1
  }
  const stream = async (compact: boolean) => {
    const ticket = ++request
    try {
      const texture = await loadField('sky/' + id + (compact ? '-small' : '') + '.webp')
      if (disposed || request !== ticket) {
        texture.dispose()
        return
      }
      texture.wrapR = T.ClampToEdgeWrapping
      texture.generateMipmaps = true
      texture.minFilter = T.LinearMipmapLinearFilter
      const old = field
      field = texture
      for (const entry of frames) entry.stamp = -Infinity
      old?.dispose()
    } catch {
      // Keep the analytical sky when the optional volume isn't available.
    }
  }
  return Object.assign(mesh, {
    stream,
    prepare,
    release() {
      disposed = true
      field?.dispose()
      integrate.dispose()
      for (const entry of frames) entry.target.dispose()
      mat.dispose()
      mesh.geometry.dispose()
    },
  })
}
