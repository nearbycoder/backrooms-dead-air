import * as T from 'three'
import { radiance } from './radiance'
import exposure from './shaders/exposure.glsl?raw'
import full from './shaders/full.vert?raw'
import post from './shaders/optics.frag?raw'
import { emptyBeam } from './exit-light'
import exitBeam from './shaders/exit-beam.glsl?raw'
import skylight from './shaders/skylight.glsl?raw'
import edges from './shaders/edges.glsl?raw'
import contact from './shaders/contact.glsl?raw'
import stock from './shaders/stock.glsl?raw'
import extract from './shaders/glare.frag?raw'
import adapt from './shaders/meter.frag?raw'
const image =
  radiance +
  post
    .replace('#include <skylight>', skylight)
    .replace('#include <exitBeam>', exitBeam)
    .replace('#include <stock>', stock)
    .replace('#include <contact>', contact)
    .replace('#include <edges>', edges)
export const uniforms = <T extends Record<string, unknown>>(values: T) => {
  return Object.fromEntries(Object.entries(values).map(([k, v]) => [k, { value: v }])) as {
    [K in keyof T]: { value: T[K] }
  }
}
export function target(w: number, h: number, hdr: boolean, depth = false) {
  const rt = new T.WebGLRenderTarget(w, h, {
    depthBuffer: depth,
    stencilBuffer: false,
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    generateMipmaps: false,
  })
  if (depth) {
    rt.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType)
    rt.depthTexture.minFilter = rt.depthTexture.magFilter = T.NearestFilter
  }
  return rt
}
// Use the GPU's sRGB conversion for fine shadow detail in byte color
// buffers. Depth, normal, lookup, mask and adaptation data stay linear.
export function colorTarget(w: number, h: number, hdr: boolean, depth = false) {
  const rt = target(w, h, hdr, depth)
  if (!hdr) rt.texture.colorSpace = T.SRGBColorSpace
  return rt
}
export class FullPass {
  scene = new T.Scene()
  cam = new T.Camera()
  mat: T.ShaderMaterial
  mesh: T.Mesh
  constructor(fragmentShader: string, values: Record<string, unknown>) {
    this.mat = new T.ShaderMaterial({
      glslVersion: T.GLSL3,
      fragmentShader,
      vertexShader: full,
      depthTest: false,
      depthWrite: false,
      uniforms: uniforms(values),
    })
    this.mesh = new T.Mesh(new T.PlaneGeometry(2, 2), this.mat)
    this.mesh.frustumCulled = false
    this.scene.add(this.mesh)
  }
  set(values: Record<string, unknown>) {
    for (const [key, value] of Object.entries(values)) this.mat.uniforms[key].value = value
  }
  draw(gl: T.WebGLRenderer, to: T.WebGLRenderTarget | null) {
    gl.setRenderTarget(to)
    gl.render(this.scene, this.cam)
  }
  dispose() {
    this.mat.dispose()
    this.mesh.geometry.dispose()
  }
}
const blur = `
in vec2 vUv;out vec4 outColor;uniform sampler2D source;uniform vec2 direction;
void main(){
    vec4 x=texture(source,vUv)*.203;
    x+=(texture(source,vUv+direction*1.3846)+texture(source,vUv-direction*1.3846))*.304;
    x+=(texture(source,vUv+direction*3.231)+texture(source,vUv-direction*3.231))*.0945;
    outColor=x;
}`
export type FrameFX = {
  time: number
  dt: number
  glitch: number
  fade: number
  film: number
  pressure: number
  brightness: number
  exposureLock: boolean
}
export class Optics {
  scene: T.WebGLRenderTarget
  bloom: T.WebGLRenderTarget
  temp: T.WebGLRenderTarget
  veil: T.WebGLRenderTarget
  farTemp: T.WebGLRenderTarget
  adaptation: T.WebGLRenderTarget[]
  down = new FullPass(radiance + extract, { source: null, scale: 1 })
  blur = new FullPass(blur, { source: null, direction: new T.Vector2() })
  adapt = new FullPass(radiance + exposure + adapt, {
    source: null,
    meter: null,
    previous: null,
    delta: 0.016,
    hold: 0,
    base: 1,
  })
  final = new FullPass(image, {
    uScene: null,
    uDepth: null,
    uBloom: null,
    uVeil: null,
    uFineLight: null,
    uScattered: null,
    uAdapt: null,
    uTorchMap: null,
    uSunMap: null,
    ...emptyBeam,
    uAir: null,
    uHasAir: false,
    uAirFlicker: 1,
    uBlackout: new T.Vector4(),
    uVolumeCenter: new T.Vector2(),
    uPane: new T.Matrix4().multiplyScalar(0),
    uPane2: new T.Matrix4().multiplyScalar(0),
    uSunVP: new T.Matrix4(),
    uTorchVP: new T.Matrix4(),
    uInvVP: new T.Matrix4(),
    uInvP: new T.Matrix4(),
    uCamera: new T.Vector3(),
    uSun: new T.Vector3(),
    uSunPower: new T.Vector3(),
    uSunCenter: new T.Vector3(),
    uSunReach: 12,
    uHasSun2: false,
    uSunMap2: null,
    uSunVP2: new T.Matrix4(),
    uSun2: new T.Vector3(),
    uSunPower2: new T.Vector3(),
    uSunCenter2: new T.Vector3(),
    uNear: 0.04,
    uFar: 60,
    uTime: 0,
    uGlitch: 0,
    uBlack: 0,
    uFilm: 0,
    uFilter: true,
    uFlash: 0,
    uPressure: 0,
    uEV: 1,
    uAO: 6,
    uSteps: 6,
    uHDR: false,
    uHasSun: false,
    uPixel: new T.Vector2(),
  })
  passage = new FullPass('#define DOOR_PASS\n' + image, {
    uScattered: null,
    uFineLight: null,
    uScene: null,
    uDepth: null,
    uInvVP: new T.Matrix4(),
    uInvP: new T.Matrix4(),
    uFar: 196,
    uCamera: null,
    uSunMap: null,
    ...emptyBeam,
    uAir: null,
    uHasAir: false,
    uAirFlicker: 1,
    uBlackout: new T.Vector4(),
    uVolumeCenter: new T.Vector2(),
    uPane: new T.Matrix4().multiplyScalar(0),
    uPane2: new T.Matrix4().multiplyScalar(0),
    uSunVP: null,
    uSun: null,
    uSunPower: null,
    uSunCenter: null,
    uSunReach: 12,
    uHasSun: false,
    uHasSun2: false,
    uSunMap2: null,
    uSunVP2: new T.Matrix4(),
    uSun2: new T.Vector3(),
    uSunPower2: new T.Vector3(),
    uSunCenter2: new T.Vector3(),
    uTorchMap: null,
    uTorchVP: null,
    uFlash: 0,
    uTime: 0,
    uPixel: new T.Vector2(),
    uAO: 0,
    uSteps: 0,
  })
  indirect: T.WebGLRenderTarget
  scattered: T.WebGLRenderTarget
  private volume = new FullPass('#define VOLUME_PASS\n' + image, {})
  private lighting = new FullPass('#define LIGHT_PASS\n' + image, {})
  private reconstruct = new FullPass('#define RECONSTRUCT\n' + image, {})
  inverse = new T.Matrix4()
  constructor(public hdr: boolean) {
    if (!hdr)
      for (const pass of [this.down, this.adapt, this.final, this.reconstruct, this.passage])
        pass.mat.defines.BYTE_LIGHT = 1
    this.scene = colorTarget(4, 4, hdr, true)
    this.indirect = colorTarget(1, 1, hdr)
    this.scattered = colorTarget(1, 1, hdr)
    this.volume.mat.uniforms =
      this.lighting.mat.uniforms =
      this.reconstruct.mat.uniforms =
        this.final.mat.uniforms
    this.bloom = colorTarget(4, 4, hdr)
    this.temp = colorTarget(4, 4, hdr)
    this.veil = colorTarget(4, 4, hdr)
    this.farTemp = colorTarget(4, 4, hdr)
    // Decode once per fullscreen vertex. No per-fragment history fetches.
    for (const pass of [this.final, this.reconstruct])
      pass.mat.vertexShader = '#define EXPOSURE\n' + exposure + full
    this.adaptation = [target(2, 1, false), target(2, 1, false)]
  }
  private projected?: [FullPass, FullPass, FullPass]
  private projectedShaders(): [FullPass, FullPass, FullPass] {
    const make = (stage: string) => {
      const pass = new FullPass('#define DOOR_PASS\n#define ' + stage + '\n' + image, {})
      pass.mat.uniforms = this.passage.mat.uniforms
      if (!this.hdr) pass.mat.defines.BYTE_LIGHT = 1
      return pass
    }
    return [make('VOLUME_PASS'), make('LIGHT_PASS'), make('RECONSTRUCT')]
  }
  // Use the same two temporary images as the main camera. The doorway
  // runs first. Its oblique depth projection needs different shaders.
  drawPassage(gl: T.WebGLRenderer, to: T.WebGLRenderTarget) {
    const { width: w, height: h } = to
    if (
      w * h <= 1_400_000 ||
      this.indirect.width < Math.ceil(w / 2) ||
      this.indirect.height < Math.ceil(h / 2)
    )
      return this.passage.draw(gl, to)
    const [volume, lighting, resolve] = (this.projected ??= this.projectedShaders())
    const partial = (pass: FullPass, dest: T.WebGLRenderTarget, scale: number) => {
      dest.viewport.set(0, 0, Math.ceil(w / scale), Math.ceil(h / scale))
      if (to.scissorTest) {
        const box = to.scissor
        const x = Math.max(0, Math.floor((box.x - 8) / scale)),
          y = Math.max(0, Math.floor((box.y - 8) / scale))
        const r = Math.min(dest.viewport.z, Math.ceil((box.x + box.z + 8) / scale)),
          t = Math.min(dest.viewport.w, Math.ceil((box.y + box.w + 8) / scale))
        dest.scissor.set(x, y, r - x, t - y)
      } else dest.scissor.copy(dest.viewport)
      dest.scissorTest = true
      try {
        pass.draw(gl, dest)
      } finally {
        dest.viewport.set(0, 0, dest.width, dest.height)
        dest.scissor.copy(dest.viewport)
        dest.scissorTest = false
      }
    }
    partial(volume, this.scattered, 4)
    this.passage.set({ uScattered: this.scattered.texture })
    partial(lighting, this.indirect, 2)
    this.passage.set({ uFineLight: this.indirect.texture })
    resolve.draw(gl, to)
  }
  private spread(gl: T.WebGLRenderer, source: T.WebGLRenderTarget, temp: T.WebGLRenderTarget, size: number) {
    this.blur.set({ source: source.texture, direction: new T.Vector2(size / source.width, 0) })
    this.blur.draw(gl, temp)
    this.blur.set({ source: temp.texture, direction: new T.Vector2(0, size / source.height) })
    this.blur.draw(gl, source)
  }
  resize(w: number, h: number, samples = 0) {
    // Switching presets does not always change the dimensions. Retire
    // the previous renderbuffers even when just the sample count changes.
    if (samples !== this.scene.samples) {
      this.scene.dispose()
      this.scene.samples = samples
    }
    this.scene.setSize(w, h)
    // Small displays use the single-pass shader. Large displays share the
    // expensive occlusion and shaft integrals among adjacent pixels.
    if (w * h > 1_400_000 && w % 2 === 0 && h % 2 === 0) this.indirect.setSize(w / 2, h / 2)
    else this.indirect.setSize(1, 1)
    this.scattered.setSize(Math.ceil(this.indirect.width / 2), Math.ceil(this.indirect.height / 2))
    this.bloom.setSize(Math.ceil(w / 4), Math.ceil(h / 4))
    this.temp.setSize(this.bloom.width, this.bloom.height)
    this.veil.setSize(Math.ceil(w / 16), Math.ceil(h / 16))
    this.farTemp.setSize(this.veil.width, this.veil.height)
    this.final.set({ uPixel: new T.Vector2(1 / w, 1 / h) })
  }
  render(
    gl: T.WebGLRenderer,
    camera: T.PerspectiveCamera,
    fx: FrameFX,
    settings: Record<string, unknown>,
    destination: T.WebGLRenderTarget | null = null,
  ) {
    const { bloom, temp, scene, veil, farTemp } = this
    this.down.set({ source: scene.texture, scale: 1 })
    this.down.draw(gl, bloom)
    this.down.set({ source: bloom.texture, scale: 4 })
    this.down.draw(gl, veil)
    this.spread(gl, bloom, temp, Math.max(0.66, bloom.height * 0.0046))
    this.spread(gl, veil, farTemp, Math.max(0.86, veil.height * 0.018))
    this.adapt.set({
      source: scene.texture,
      meter: veil.texture,
      previous: this.adaptation[0].texture,
      delta: fx.dt,
      hold: Number(fx.exposureLock),
      base: 0.94,
    })
    this.adapt.draw(gl, this.adaptation[1])
    this.adaptation.reverse()
    this.inverse.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
    this.final.set({
      uScene: scene.texture,
      uDepth: scene.depthTexture,
      uBloom: bloom.texture,
      uVeil: veil.texture,
      uAdapt: this.adaptation[0].texture,
      uInvVP: this.inverse,
      uInvP: camera.projectionMatrixInverse,
      uCamera: camera.position,
      uNear: camera.near,
      uFar: camera.far,
      uTime: fx.time,
      uBlack: fx.fade,
      uGlitch: fx.glitch,
      uFilm: fx.film,
      uPressure: fx.pressure,
      uEV: fx.brightness,
      ...settings,
    })
    if (this.indirect.width > 1) {
      this.volume.draw(gl, this.scattered)
      this.final.set({ uScattered: this.scattered.texture })
      this.lighting.draw(gl, this.indirect)
      this.final.set({ uFineLight: this.indirect.texture })
      this.reconstruct.draw(gl, destination)
    } else this.final.draw(gl, destination)
  }
  dispose() {
    for (const pass of [
      this.down,
      this.blur,
      this.adapt,
      this.final,
      this.passage,
      ...(this.projected ?? []),
      this.volume,
      this.lighting,
      this.reconstruct,
    ])
      pass.dispose()
    for (const rt of [
      this.scene,
      this.bloom,
      this.temp,
      this.veil,
      this.farTemp,
      this.indirect,
      this.scattered,
      ...this.adaptation,
    ])
      rt.dispose()
  }
}
