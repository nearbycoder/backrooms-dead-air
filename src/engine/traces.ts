import * as T from 'three'
import type { Player } from '../game/player'
import { originStride } from './origin'
import { clamp } from '../world/math'

// Uniforms are newest first so a low-cost device can read just three waves.
export const sleepingWaves = () => Array.from({ length: 6 }, () => new T.Vector4(0, 0, -100, 0))
const count = 40

export class Traces {
  waves = sleepingWaves()
  lastWet = -100
  next = 0
  last = -100
  matrix = new T.Matrix4()
  tread = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage)
  ink = new T.ShaderMaterial({
    glslVersion: T.GLSL3,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      in vec3 tread;
      uniform float time;
      out vec2 p;
      out vec2 impression;
      void main(){
        float snow=max(0.,sign(tread.z));
        float age=(time-tread.x)/mix(16.,68.,snow);
        impression=vec2(abs(tread.z)*(1.-smoothstep(.17,1.,age)),snow);
        p=(uv-.5)*vec2(tread.y*2.4,2.2);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      in vec2 p;
      in vec2 impression;
      out vec4 color;
      void main(){
        vec2 q=p;
        q.x+=.15*q.y-.07;
        float wide=1.-.19*smoothstep(.0,.34,abs(q.y+.24));
        wide-=.25*max(0.,-q.x)*exp(-pow(abs(q.y+.18)*5.,2.));
        float sole=length(vec2(q.x/wide,max(0.,abs(q.y)-.567)*2.42));
        float screen=max(.02,fwidth(sole));
        float mask=1.-smoothstep(.996-screen,1.036+screen,sole);
        float ribs=abs(fract(q.y*6.3+.244*abs(q.x))-.5);
        float contact=.12+.8*smoothstep(.03,.212,ribs);
        contact*=.23+.77*smoothstep(.024,.078,abs(abs(q.x)-.59));
        contact*=.08+.92*smoothstep(.044,.092,abs(q.y+.294));
        float snow=impression.y;
        float strength=mix(.21+.48*contact,.39+.13*contact,snow);
        strength+=snow*.18*smoothstep(.75,.912,sole)*sign(q.x+.11);
        color=vec4(mix(vec3(.004,.007,.009),vec3(.053,.08,.121),snow),mask*strength*impression.x);
      }`,
  })
  prints = new T.InstancedMesh(new T.PlaneGeometry(0.153, 0.332).rotateX(-Math.PI / 2), this.ink, count)
  constructor() {
    this.prints.geometry.setAttribute('tread', this.tread)
    this.prints.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.prints.frustumCulled = false
    this.prints.layers.set(1)
    this.prints.renderOrder = 2
    this.clear()
  }
  clear() {
    this.prints.count = this.next = 0
    this.prints.visible = false
    this.last = this.lastWet = -100
    for (const w of this.waves) w.set(0, 0, -100, 0)
  }
  wake(x: number, z: number, time: number, strength: number) {
    const wave = this.waves.pop()!
    this.waves.unshift(wave.set(x, z, time, strength))
  }
  step(
    p: Pick<Player, 'x' | 'z' | 'y' | 'yaw' | 'vx' | 'vz' | 'running' | 'crouch'>,
    time: number,
    side: number,
    wet: boolean,
    location?: string,
  ) {
    const s = Math.sin(p.yaw),
      c = Math.cos(p.yaw),
      reach = 0.214 / Math.max(0.1, Math.hypot(p.vx, p.vz))
    const x = p.x + 0.102 * c * side + p.vx * reach,
      z = p.z - 0.102 * s * side + p.vz * reach
    if (wet) {
      this.lastWet = time
      this.wake(x, z, time, p.running ? 1.35 : p.crouch ? 0.51 : 0.89)
      return
    }
    const snow = location === 'last-train' && x < -6.58
    if (!snow && (time - this.lastWet > 8 || Math.abs(p.y) > 0.001)) return
    if (snow && Math.abs(p.y) > 0.001) return
    this.last = time
    // Instance translations are floats. Keep old and new prints together
    // in the same small coordinate frame, even on a long straight walk.
    const anchor = this.prints.position
    const ox = Math.round(x / originStride) * originStride
    const oz = Math.round(z / originStride) * originStride
    if (anchor.x !== ox || anchor.z !== oz) {
      const data = this.prints.instanceMatrix.array
      for (let i = 0; i < this.prints.count; i++) {
        data[16 * i + 12] += anchor.x - ox
        data[16 * i + 14] += anchor.z - oz
      }
      anchor.set(ox, 0, oz)
    }
    this.matrix.makeRotationY(p.yaw - side * 0.112).setPosition(x - ox, p.y + 0.001, z - oz)
    this.prints.setMatrixAt(this.next, this.matrix)
    this.tread.setXYZ(this.next, time, side, snow ? 1 : -clamp(1 - (time - this.lastWet) / 8))
    this.tread.needsUpdate = this.prints.instanceMatrix.needsUpdate = true
    this.prints.count = Math.min(count, this.prints.count + 1)
    this.next = (this.next + 1) % count
  }
  update(time: number, exterior?: string) {
    this.ink.uniforms.time.value = time
    this.prints.visible = this.prints.count > 0 && time - this.last < (exterior === 'last-train' ? 68 : 16)
  }
  dispose() {
    this.prints.dispose()
    this.prints.geometry.dispose()
    this.ink.dispose()
  }
}
