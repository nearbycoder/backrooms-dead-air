import * as T from 'three'
import { FullPass, target } from './optics'
import { radiance } from './radiance'
const record =
  radiance +
  `
in vec2 vUv;out vec4 color;uniform sampler2D source;
void main(){
  vec2 size=vec2(textureSize(source,0));
  float k=(size.x/size.y)*(9./16.);
  vec2 uv=.5+(vUv-.5)*min(vec2(1),vec2(1./k,k));
  vec3 c=readLight(texture(source,uv).rgb);
  color=vec4(c/(.27+c),1.);
}`

// Keep a few seconds of low-resolution frames on the GPU. This is a visual
// effect in one auditorium. No video is read back, stored or transmitted.
export class Projector {
  private frames: T.WebGLRenderTarget[] = []
  private copy = new FullPass(record, { source: null })
  private next = 0
  private position = 0
  constructor(hdr: boolean) {
    if (!hdr) this.copy.mat.defines.BYTE_LIGHT = 1
  }
  get texture() {
    return this.frames[this.position]?.texture ?? this.frames[0]?.texture ?? null
  }
  advance(gl: T.WebGLRenderer, scene: T.WebGLRenderTarget, time: number, small: boolean) {
    if (time < this.next) return
    this.next = time + (small ? 0.238 : 0.117)
    const count = small ? 11 : 22
    const width = small ? 192 : 416
    if (!this.frames[this.position]) this.frames.push(target(width, (width * 9) / 16, false))
    this.copy.set({ source: scene.texture })
    this.copy.draw(gl, this.frames[this.position])
    this.position = (this.position + 1) % count
  }
  clear() {
    for (const frame of this.frames) frame.dispose()
    this.frames = []
    this.position = this.next = 0
  }
  dispose() {
    this.copy.dispose()
    this.clear()
  }
}
