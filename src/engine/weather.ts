import * as T from 'three'
import { emission } from './radiance'
import { mobileMaterial, parts } from './objects'
import type { Plate } from './plate'
import { type V, TAU, random } from '../world/math'
import { paint, steel, steelPipe } from '../world/surfaces'
import fireShader from './shaders/fire.frag?raw'
import { firePit, mill, lantern } from '../world/outside/landmarks'
import { uniforms } from './optics'

function rotor(plate: Plate) {
  const zinc = steel(0xb1aaa1, 0.483)
  const tip = paint(0x99361f)
  const geometry = parts((r) => {
    const p = (angle: number, dist: number, h: number): V => [
      Math.cos(angle) * dist,
      Math.sin(angle) * dist,
      h,
    ]
    r.tube([0, 0, -0.139], [0, 0, 0.178], 0.428, tip, 20, 0.26)
    r.tube([0, 0, 0.174], [0, 0, 0.287], 0.277, steelPipe, 20, 0.01)
    for (let j = 0; j < 19; j++) {
      const a = (TAU * j) / 19
      const tangent = (w: number, pitch: number): V => [-Math.sin(a) * w, Math.cos(a) * w, pitch]
      const radial = (L: number): V => p(a, L, 0)
      r.tube(p(a, 0.32, 0), p(a, 1.232, 0), 0.031, zinc, 6)
      r.rect(p(a, 1.455, 0), radial(0.789), tangent(0.376, 0.117), zinc, false)
      r.rect(p(a, 2.393, 0), radial(1.113), tangent(0.527, 0.164), zinc, false)
      r.rect(p(a, 3.078, 0), radial(0.268), tangent(0.613, 0.181), tip, false)
      for (const d of [1.263, 2.786]) r.tube(p(a, d, -0.103), p(a + TAU / 19, d, -0.103), 0.026, zinc, 5)
    }
  })
  const mesh = new T.Mesh(geometry, mobileMaterial(plate))
  mesh.position.set(mill[0], mill[1], mill[2] + 0.793)
  mesh.layers.set(2)
  return mesh
}
// Expand a cone in the plane perpendicular to the projected lamp axis.
// Its integrated intensity falls off with distance from the source.
function beam() {
  const mat = new T.ShaderMaterial({
    glslVersion: T.GLSL3,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
    blending: T.AdditiveBlending,
    uniforms: uniforms({ time: 0 }),
    vertexShader: `
      out vec2 q;out float incidence;uniform float time;
      void main(){
        float a=time*.5712-.92;
        vec3 axis=normalize(vec3(cos(a),-.086,sin(a)));
        vec3 origin=modelMatrix[3].xyz;
        vec3 V=normalize(cameraPosition-origin);
        vec3 side=normalize(cross(axis,V));
        incidence=max(0.,dot(V,axis));
        q=uv*vec2(1.,2.)-vec2(0.,1.);
        float d=1.942+uv.x*75.;
        vec3 p=origin+axis*d+side*q.y*(1.03+.072*d);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      in vec2 q;in float incidence;out vec4 color;
      void main(){
        float core=exp(-q.y*q.y*5.61);
        float extent=exp(-q.x*2.364)*(1.-smoothstep(.59,1.,q.x));
        float brightness=(.224+2.6*pow(incidence,21.))*core*extent;
        color=emission(vec3(1.,.805,.526)*brightness,1.);
      }`,
  })
  const m = new T.Mesh(new T.PlaneGeometry(1, 1), mat)
  m.position.set(...lantern)
  m.frustumCulled = false
  m.layers.set(1)
  m.renderOrder = 6
  return m
}
function gulls() {
  const g = new T.BufferGeometry(),
    points: number[] = [],
    seeds: number[] = []
  const rng = random(682)
  for (let i = 0; i < 11; i++) {
    const seed = rng()
    for (const s of [-1, 1]) {
      const a = [0.018, 0.036, 0.131],
        b = [0.423 * s, 0.127, 0.089],
        c = [0.428 * s, 0.102, -0.073],
        d = [0.039 * s, 0.024, -0.121],
        e = [0.826 * s, 0.042, -0.161]
      points.push(...a, ...b, ...c, ...c, ...d, ...a, ...c, ...b, ...e)
      for (let j = 0; j < 9; j++) seeds.push(seed)
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('seed', new T.Float32BufferAttribute(seeds, 1))
  const mat = new T.ShaderMaterial({
    glslVersion: T.GLSL3,
    side: T.DoubleSide,
    uniforms: uniforms({ time: 0 }),
    vertexShader: `
      in float seed;uniform float time;out float tint;
      void main(){
        float a=seed*14.7+time*(.086+seed*.071);
        float flap=sin(11.*time+seed*83.)*smoothstep(-.16,.83,cos(1.4*time+seed*91.));
        vec3 p=position;
        p.y+=flap*.327*abs(p.x)+p.x*sin(a)*.396;
        p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;
        p+=vec3(9.+cos(a)*(18.+seed*17.),8.65+seed*8.+1.4*sin(2.61*a),-4.-sin(a)*(21.+seed*7.));
        tint=.073+smoothstep(0.,69.,length(p-cameraPosition))*.337;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: 'in float tint;out vec4 color;void main(){color=vec4(vec3(tint),1.);}',
  })
  const m = new T.Mesh(g, mat)
  m.frustumCulled = false
  m.layers.set(1)
  return m
}
function fire() {
  const material = new T.ShaderMaterial({
    glslVersion: T.GLSL3,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: uniforms({ time: 0, count: 19, source: new T.Vector3(...firePit) }),
    vertexShader: `out vec3 at;
    void main(){
      at=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
    }`,
    fragmentShader: fireShader,
  })
  const mesh = new T.Mesh(new T.BoxGeometry(2.08, 1.89, 2.08), material)
  mesh.position.set(firePit[0], firePit[1] + 0.945, firePit[2])
  mesh.renderOrder = 5
  mesh.layers.set(1)
  return mesh
}
function embers() {
  const g = new T.BufferGeometry(),
    points: number[] = [],
    rng = random(3929)
  for (let i = 0; i < 167; i++) {
    const seed = rng()
    points.push(-0.004, 0, seed, 0.005, 0, seed, 0, 0.035, seed)
  }
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  const m = new T.ShaderMaterial({
    glslVersion: T.GLSL3,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
    blending: T.AdditiveBlending,
    uniforms: uniforms({ time: 0 }),
    vertexShader: `
      out float strength;
      uniform float time;
      void main(){
        float id=position.z;
        float t=fract(id*61.+time*(.263+.16*id));
        float u=position.z*28.7+t*3.;
        float y=t*(3.8+3.1*id);
        vec3 offset=vec3(.47*sin(u)+y*.132,y,.523*cos(u)+.227*sin(4.7*y+u));
        vec4 p=viewMatrix*modelMatrix*vec4(offset,1.);
        p.xy+=position.xy*max(1.,-p.z*.13);
        strength=(1.-t)*(.73+.26*sin(t*45.));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:
      'in float strength;out vec4 color;void main(){color=emission(vec3(3.781,.78,.148)*strength,1.);}',
  })
  const mesh = new T.Mesh(g, m)
  mesh.frustumCulled = false
  mesh.position.set(...firePit)
  mesh.layers.set(1)
  mesh.renderOrder = 6
  return mesh
}
export class Weather {
  objects: T.Mesh<T.BufferGeometry, T.ShaderMaterial>[] = []
  mill?: T.Mesh
  constructor(plate: Plate) {
    if (plate.room.id === 'camp') this.objects.push(fire(), embers())
    if (plate.room.id === 'farrow') this.objects.push((this.mill = rotor(plate)))
    if (plate.room.id === 'hollow-point') this.objects.push(beam(), gulls())
    for (const m of this.objects) {
      if (m.material.blending === T.AdditiveBlending) emission(m.material, plate.byteLighting)
      plate.scene.add(m)
    }
  }
  quality(level: number) {
    for (const m of this.objects)
      if (m.material.uniforms.count) m.material.uniforms.count.value = [9, 12, 16, 20, 24, 30][level]
  }
  tick(time: number) {
    if (this.mill) this.mill.rotation.z = -time * 0.634 + 0.182 * Math.cos(time * 0.719)
    for (const m of this.objects) if (m.material.uniforms.time) m.material.uniforms.time.value = time
  }
  dispose() {
    for (const m of this.objects) {
      m.geometry.dispose()
      m.material.dispose()
    }
  }
}
