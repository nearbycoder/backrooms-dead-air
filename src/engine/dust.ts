import * as T from 'three'
import {random} from '../world/math'
import type {Engine} from './renderer'
import type {Plate} from './plate'
import {uniforms} from './optics'
const count=3808
const vertexShader=`
uniform mat4 shaftVP;
uniform mat4 beamVP;
uniform sampler2D shaftDepth;
uniform sampler2D beamDepth;
uniform vec3 solar;
uniform vec3 center;
uniform float time;
uniform float scale;
uniform bool flash;
uniform bool day;
out vec3 scatter;
void main(){
    vec3 extent=vec3(14.,8.,14.);
    float t=time*.208+position.x*12.;
    vec3 drift=vec3(.312*sin(t*.9),.105*cos(t*2.15)+.031*time,.21*cos(t+position.z));
    vec3 v=mod(position*extent+drift-cameraPosition+extent*.5,extent)-extent*.5;
    vec3 wp=v+cameraPosition;
    vec4 clip=projectionMatrix*viewMatrix*vec4(wp,1.);
    gl_Position=clip;
    gl_PointSize=clamp((.54+position.z*1.37)*scale*(1.+.42/max(.1,clip.w)),1.,5.);
    vec3 light=vec3(0);
    if(day&&max(abs(wp.x-center.x),abs(wp.z-center.z))<12.){
        vec3 q=(shaftVP*vec4(wp,1.)).xyz*.5+.5;
        if(all(greaterThan(q,vec3(0)))&&all(lessThan(q,vec3(1)))){
            light+=solar*.135*step(q.z-.0005,texture(shaftDepth,q.xy).r);
        }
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
    float fade=(1.-smoothstep(3.6,6.93,length(v)))*(1.-smoothstep(2.7,3.991,abs(v.y)));
    scatter=light*fade*smoothstep(.048,.44,clip.w)*(.062+.18*position.y)*(.81+.19*sin(t*7.));
}`
const fragmentShader=`
in vec3 scatter;out vec4 color;
void main(){
  vec2 q=gl_PointCoord-.5;
  color=vec4(scatter*exp(-dot(q,q)*11.21),1.);
}`
export class Dust{
  points:T.Points<T.BufferGeometry,T.ShaderMaterial>
  constructor(){
    const g=new T.BufferGeometry(),rng=random(1987)
    const vertices=Float32Array.from({length:count*3},()=>rng())
    g.setAttribute('position',new T.BufferAttribute(vertices,3))
    const mat=new T.ShaderMaterial({glslVersion:T.GLSL3,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:uniforms({beamVP:null,beamDepth:null,shaftDepth:null,shaftVP:null,day:false,flash:false,
        center:new T.Vector3(),time:0,scale:1,solar:new T.Vector3()}),vertexShader,fragmentShader})
    this.points=new T.Points(g,mat)
    this.points.layers.set(1);this.points.visible=false;this.points.frustumCulled=false
    this.points.renderOrder=5
  }
  illuminate(g:Engine,time:number,flash:boolean,sun?:Plate){
    if(g.level<1||!flash&&!sun)return
    const pts=this.points,u=pts.material.uniforms
    pts.geometry.setDrawRange(0,Math.round(count*[0,.21,.45,.61,.87,1][g.level]))
    u.time.value=time
    u.flash.value=flash;u.day.value=!!sun
    u.scale.value=Math.min(g.height/910,2.1)
    u.beamVP.value=g.torchVP;u.beamDepth.value=flash?g.torchRT.depthTexture:null
    u.shaftVP.value=sun?.sunMatrix??g.torchVP;u.shaftDepth.value=sun?.sunTarget?.depthTexture??null
    u.solar.value=sun?.day??g.zero
    u.center.value=sun?.scene.position??g.zero
    pts.visible=true
  }
  dispose(){
    this.points.geometry.dispose();this.points.material.dispose();this.points.removeFromParent()
  }
}
