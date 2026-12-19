import * as T from 'three'
import { emptyBeam } from './exit-light'
import shaft from './shaders/exit-beam.glsl?raw'
import { emission } from './radiance'
import skylight from './shaders/skylight.glsl?raw'
import { random } from '../world/math'
import type { Engine } from './renderer'
import type { Plate } from './plate'
import { uniforms } from './optics'
const count = 3808
const vertexShader = `
${skylight}
${shaft}
uniform mat4 pane;
uniform mat4 shaftVP;
uniform mat4 beamVP;
uniform sampler2D shaftDepth;
uniform sampler2D beamDepth;
uniform vec3 solar;
uniform vec3 center;
uniform vec2 phase;
uniform float time;
uniform float scale;
uniform bool flash;
uniform bool day;
uniform bool snow;
uniform float reach;
out vec3 scatter;
void main(){
    vec3 extent=snow?vec3(29.,16.,29.):vec3(14.,8.,14.);
    float t=time*.208+position.x*12.;
    vec3 drift=vec3(.312*sin(t*.9),.105*cos(t*2.15)+.031*time,.21*cos(t+position.z));
    if(snow){
        drift=vec3(.53*sin(t*2.+position.y)+time*(.16+.143*position.z),-time*(.627+position.z*.528),.363*cos(t*3.52)-time*.199);
    }
    drift.xz-=phase;
    vec3 v=mod(position*extent+drift-cameraPosition+extent*.5,extent)-extent*.5;
    vec3 wp=v+cameraPosition;
    vec4 clip=projectionMatrix*viewMatrix*vec4(wp,1.);
    gl_Position=clip;
    gl_PointSize=clamp((.54+position.z*1.37)*scale*(1.+.42/max(.1,clip.w)),1.,5.);
    vec3 light=vec3(0);
    if(day&&max(abs(wp.x-center.x),abs(wp.z-center.z))<reach){
        vec3 q=(shaftVP*vec4(wp,1.)).xyz*.5+.5;
        if(all(greaterThan(q,vec3(0)))&&all(lessThan(q,vec3(1)))){
            light+=solar*throughGlass(pane,wp)*.135*step(q.z-.0005,texture(shaftDepth,q.xy).r);
        }
    }
    if(uBeamSun.w>0.){
        vec3 q=(uBeamProject*vec4(wp,1.)).xyz;
        if(all(greaterThan(q,vec3(0.)))&&all(lessThan(q,vec3(1.,1.,uBeamSun.w))))
            light+=uBeamPower.rgb*(.135*beamMask(q));
    }
    if(flash){
        vec4 q=beamVP*vec4(wp,1.);
        vec3 ndc=q.xyz/max(.0001,q.w);
        float r=dot(ndc.xy,ndc.xy);
        if(q.w>.15&&r<1.){
            float vis=step(ndc.z*.5+.49991,texture(beamDepth,ndc.xy*.5+.5).r);
            light+=vec3(1.36,1.12,.85)*vis*exp(-3.83*r)/(1.+.1*q.w*q.w);
        }
    }
    if(snow){
        // Clip precipitation under the station shed, train and platform canopy.
        bool shed=abs(wp.x+11.311)<5.19&&abs(wp.z+6.61)<9.15&&wp.y<5.71;
        bool train=abs(wp.x-7.284)<2.06&&abs(wp.z+5.78)<18.27&&wp.y<3.369;
        bool roof=abs(wp.x+1.324)<3.857&&abs(wp.z+3.844)<17.08&&wp.y<4.342;
        if(shed||train||roof||wp.y<0.){scatter=vec3(0.);return;}
        gl_PointSize=clamp(scale*(1.+(4.3+position.z*7.)/max(.29,clip.w)),1.,12.);
        float fade=(1.-smoothstep(9.,14.,length(v)))*(1.-smoothstep(5.,7.91,abs(v.y)));
        scatter=(light+vec3(.771,.833,.897))*.71*fade*smoothstep(.07,.71,clip.w);
        return;
    }
    float fade=(1.-smoothstep(3.6,6.93,length(v)))*(1.-smoothstep(2.7,3.991,abs(v.y)));
    scatter=light*fade*smoothstep(.048,.44,clip.w)*(.062+.18*position.y)*(.81+.19*sin(t*7.));
}`
const fragmentShader = `
in vec3 scatter;out vec4 color;
void main(){
  vec2 q=gl_PointCoord-.5;
  color=emission(scatter*exp(-dot(q,q)*11.21),1.);
}`
export class Dust {
  points: T.Points<T.BufferGeometry, T.ShaderMaterial>
  constructor(hdr: boolean) {
    const g = new T.BufferGeometry(),
      rng = random(1987)
    const vertices = Float32Array.from({ length: count * 3 }, () => rng())
    g.setAttribute('position', new T.BufferAttribute(vertices, 3))
    const mat = new T.ShaderMaterial({
      glslVersion: T.GLSL3,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: uniforms({
        ...emptyBeam,
        beamVP: null,
        beamDepth: null,
        shaftDepth: null,
        shaftVP: null,
        pane: null,
        day: false,
        flash: false,
        center: new T.Vector3(),
        phase: new T.Vector2(),
        snow: false,
        reach: 12,
        time: 0,
        scale: 1,
        solar: new T.Vector3(),
      }),
      vertexShader,
      fragmentShader,
    })
    emission(mat, !hdr)
    this.points = new T.Points(g, mat)
    this.points.layers.set(1)
    this.points.visible = false
    this.points.frustumCulled = false
    this.points.renderOrder = 5
  }
  illuminate(g: Engine, time: number, flash: boolean, sun?: Plate) {
    const snow = sun?.room.spec.exterior === 'last-train'
    const beam = g.active?.exitBeam
    if ((g.level < 1 && !snow) || (!flash && !sun && !beam)) return
    const pts = this.points,
      u = pts.material.uniforms
    pts.geometry.setDrawRange(
      0,
      Math.round(count * (snow ? [0.22, 0.43, 0.64, 0.88, 1, 1] : [0, 0.21, 0.45, 0.61, 0.87, 1])[g.level]),
    )
    u.reach.value = sun?.room.spec.exterior ? 43 : 12
    const period = snow ? 29 : 14
    u.phase.value.set(g.origin.offset.x % period, g.origin.offset.z % period)
    const incoming = beam?.at(g.origin.offset) ?? emptyBeam
    for (const [key, value] of Object.entries(incoming)) u[key].value = value
    u.snow.value = snow
    u.time.value = time
    u.flash.value = flash
    u.day.value = !!sun
    u.scale.value = Math.min(g.height / 910, 2.1)
    u.beamVP.value = g.torchVP
    u.beamDepth.value = flash ? g.torchRT.depthTexture : null
    u.pane.value = sun?.sunPane ?? g.torchVP
    u.shaftVP.value = sun?.sunMatrix ?? g.torchVP
    u.shaftDepth.value = sun?.sunTarget?.depthTexture ?? null
    u.solar.value = sun?.day ?? g.zero
    u.center.value = sun?.scene.position ?? g.zero
    pts.visible = true
  }
  dispose() {
    this.points.geometry.dispose()
    this.points.material.dispose()
    this.points.removeFromParent()
  }
}
