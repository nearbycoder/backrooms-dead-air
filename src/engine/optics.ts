import * as T from 'three'
import full from './shaders/full.vert?raw'
import image from './shaders/optics.frag?raw'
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
const extract = `
in vec2 vUv;out vec4 outColor;uniform sampler2D source;
void main(){
    vec2 px=1./vec2(textureSize(source,0));
    vec3 l=vec3(0);
    for(int i=0;i<4;i++){
        vec3 t=texture(source,vUv+vec2((i%2)*2-1,(i/2)*2-1)*px*1.2).rgb;
        float bright=max(t.x,max(t.y,t.z));
        l+=t*max(0.,bright-.73)/max(.021,bright);
    }
    outColor=vec4(min(l*.25,vec3(9)),1.);
}`
const blur = `
in vec2 vUv;out vec4 outColor;uniform sampler2D source;uniform vec2 direction;
void main(){
    vec3 x=texture(source,vUv).rgb*.203;
    x+=(texture(source,vUv+direction*1.3846).rgb+texture(source,vUv-direction*1.3846).rgb)*.304;
    x+=(texture(source,vUv+direction*3.231).rgb+texture(source,vUv-direction*3.231).rgb)*.0945;
    outColor=vec4(x,1.);
}`
const adapt = `
out vec4 outColor;uniform sampler2D source;uniform sampler2D previous;
uniform float delta;uniform float hold;uniform float base;
void main(){
    float sum=0.;
    for(int i=0;i<64;i++){
        vec2 uv=(vec2(i%8,i/8)+.5)/8.;
        vec3 c=texture(source,uv).rgb;
        sum+=log(.028+dot(c,vec3(.2126,.7152,.0722)));
    }
    float lum=exp(sum/64.);
    float value=base*clamp(.155/max(lum,.001),.36,2.28);
    float last=texture(previous,vec2(.5)).r;
    float t=1.-exp(-clamp(delta,0.,1.)*(value<last?5.:1.45));
    float target=last<.001?value:mix(last,value,t*(1.-hold));
    outColor=vec4(target,0.,0.,1.);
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
  adaptation: T.WebGLRenderTarget[]
  down = new FullPass(extract, { source: null })
  blur = new FullPass(blur, { source: null, direction: new T.Vector2() })
  adapt = new FullPass(adapt, { source: null, previous: null, delta: 0.016, hold: 0, base: 1 })
  final = new FullPass(image, {
    uScene: null,
    uDepth: null,
    uBloom: null,
    uFineLight: null,
    uAdapt: null,
    uTorchMap: null,
    uSunMap: null,
    uSunVP: new T.Matrix4(),
    uTorchVP: new T.Matrix4(),
    uInvVP: new T.Matrix4(),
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
    uScene: null,
    uDepth: null,
    uInvVP: new T.Matrix4(),
    uInvP: new T.Matrix4(),
    uCamera: null,
    uSunMap: null,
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
  private lighting = new FullPass('#define LIGHT_PASS\n' + image, {})
  private reconstruct = new FullPass('#define RECONSTRUCT\n' + image, {})
  inverse = new T.Matrix4()
  constructor(public hdr: boolean) {
    this.scene = target(4, 4, hdr, true)
    this.indirect = target(1, 1, hdr)
    this.lighting.mat.uniforms = this.reconstruct.mat.uniforms = this.final.mat.uniforms
    this.bloom = target(4, 4, hdr)
    this.temp = target(4, 4, hdr)
    this.adaptation = [target(1, 1, hdr), target(1, 1, hdr)]
  }
  resize(w: number, h: number) {
    this.scene.setSize(w, h)
    // Small displays use the single-pass shader. Large displays share the
    // expensive occlusion and shaft integrals among adjacent pixels.
    if (w * h > 1_400_000 && w % 2 === 0 && h % 2 === 0) this.indirect.setSize(w / 2, h / 2)
    else this.indirect.setSize(1, 1)
    this.bloom.setSize(Math.ceil(w / 4), Math.ceil(h / 4))
    this.temp.setSize(this.bloom.width, this.bloom.height)
    this.final.set({ uPixel: new T.Vector2(1 / w, 1 / h) })
  }
  render(
    gl: T.WebGLRenderer,
    camera: T.PerspectiveCamera,
    fx: FrameFX,
    settings: Record<string, unknown>,
    destination: T.WebGLRenderTarget | null = null,
  ) {
    const { bloom, temp, scene } = this
    this.down.set({ source: scene.texture })
    this.down.draw(gl, bloom)
    this.blur.set({ source: bloom.texture, direction: new T.Vector2(1.45 / bloom.width, 0) })
    this.blur.draw(gl, temp)
    this.blur.set({ source: temp.texture, direction: new T.Vector2(0, 1.45 / bloom.height) })
    this.blur.draw(gl, bloom)
    this.adapt.set({
      source: scene.texture,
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
      uAdapt: this.adaptation[0].texture,
      uInvVP: this.inverse,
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
      this.lighting,
      this.reconstruct,
    ])
      pass.dispose()
    for (const rt of [this.scene, this.bloom, this.temp, this.indirect, ...this.adaptation]) rt.dispose()
  }
}
