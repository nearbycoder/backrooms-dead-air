import * as T from 'three'
import {Room,type Spot} from '../world/room'
import {profiles} from '../world/profiles'
import {material,light,paint,steel,dark,steelPipe,black,type Finish} from '../world/surfaces'
import {Batch} from './geometry'
import {type Plate} from './plate'
import {type Signs} from './signs'
import {type V,add,mul,random,sub,cross,unit,TAU,Q} from '../world/math'
export function parts(make:(r:Room)=>void,signs?:Signs){
  const r=new Room('item',profiles.yellow)
  make(r)
  const batch=new Batch()
  for(const f of r.rects)batch.rect(f,signs!,1)
  for(const t of r.tubes)batch.tube(t)
  return batch.finish()
}
export function mobileMaterial(p:Plate){
  // Share the transport uniforms. Only the coordinate source changes for a
  // moving object. Cloning the shader would duplicate the room's texture maps.
  return new T.ShaderMaterial({glslVersion:T.GLSL3,side:T.DoubleSide,vertexShader:p.shader.vertexShader,fragmentShader:p.shader.fragmentShader,
    uniforms:{...p.shader.uniforms,uMobileProp:{value:true}}})
}
export function torus(b:Batch,R:number,r:number,palette:Finish[],n=32,m=12){
  for(let j=0;j<n;j++){
    const finish=palette[Math.floor(j*palette.length/n)]
    for(let k=0;k<m;k++){
      const start=b.count
      for(let i=0;i<4;i++){
        const a=(j+(i===2||i===3?1:0))*TAU/n,t=(k+(i===1||i===2?1:0))*TAU/m
        const c=Math.cos(a),s=Math.sin(a)
        const nx=c*Math.cos(t),ny=Math.sin(t),nz=s*Math.cos(t)
        b.write(R*c+nx*r,ny*r,R*s+nz*r,nx,ny,nz,a,t,-1,0,finish)
      }
      b.quad(start)
    }
  }
}
export const floatGeometry=(n:number)=>{
  const b=new Batch()
  const red=material(0xdc3921,'tile',.92,.24,.04),ivory=material(0xf3edce,'tile',.83,.23,.02)
  torus(b,.358,.104,n%2?[red,ivory,red,ivory,red,ivory,red,ivory]:[material(0xffb943,'tile',.93,.214,.018)],48,16)
  return b.finish()
}
export function cassette(){
  const bright=material(0xf4b927,'tile',1,.4,.14,0,0,0,.36),pale=paint(0xf1e7c9),strip=paint(0x171919)
  return parts(r=>{
    r.box(0,.021,0,.246,.041,.143,dark)
    r.box(0,.022,.068,.246,.038,.023,bright)
    r.box(0,.044,-.006,.116,.006,.069,pale)
    for(const s of [-1,1]){
      r.box(.088*s,.042,-.005,.052,.003,.064,steel(0x70675a))
      r.tube([s*.087,.043,-.004],[s*.087,.046,-.004],.018,pale,16)
      r.tube([s*.087,.046,-.004],[s*.087,.047,-.004],.009,strip,12)
    }
    for(let i=0;i<3;i++)r.box(-.008,.048,-.014+i*.011,.074-.013*i,.002,.004,strip)
    r.box(-.034,.021,.081,.094,.021,.002,pale)
    r.box(.093,.024,.081,.016,.012,.003,light(0xff3621,2.74,0))
  })
}
export function masterReel(){
  const b=new Batch(),nickel=steel(0xb0a179,.32),ring=material(0xff8e15,'iron',.26,.24,.28,0,.12,0,2.576)
  torus(b,.291,.027,[nickel])
  torus(b,.254,.016,[ring])
  torus(b,.088,.043,[nickel])
  const r=new Room('spool',profiles.yellow)
  r.tube([0,-.04,0],[0,.041,0],.051,steelPipe,18)
  for(let i=0;i<5;i++){
    const a=TAU*i/5
    r.box(Math.sin(a)*.192,.013,Math.cos(a)*.192,.063,.052,.197,nickel,a)
  }
  for(const rect of r.rects)b.rect(rect,undefined!,1)
  for(const tube of r.tubes)b.tube(tube)
  return b.finish()
}
export function marker(seed:number){
  const r=random(seed),chalk=material(0xf9edc6,'wall',.451,.94,.66,0,0,0,.074)
  return parts(m=>{
    for(const s of [-1,1])for(let i=0;i<4;i++){
      const n=r.range(-.026,.026)
      const a:V=[-.167,n+s*.184,.0035]
      const b:V=[.159,r.range(-.013,.012)-s*.163,.004]
      const diff=sub(b,a),side=mul(unit(cross([0,0,1],diff)),r.range(.007,.022))
      m.rect(mul(add(a,b),.5),diff,side,chalk,false)
    }
  })
}
function haloMaterial(){
  return new T.ShaderMaterial({
    glslVersion:T.GLSL3,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    uniforms:{time:{value:0}},
    vertexShader:`out vec2 q;
      void main(){q=uv-.5;vec4 p=modelViewMatrix*vec4(0,0,0,1);p.xy+=position.xy;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`in vec2 q;out vec4 color;uniform float time;
      void main(){float k=length(q);float f=(.62+.38*sin(time*3.45));color=vec4(1.,.58,.106,f*(.23*exp(-k*k*32.)+1.89*exp(-k*k*641.)));}`,
  })
}
const mistShader={
  vertexShader:`uniform float uTime;
  uniform float uBase;
  uniform float uTop;
  out float intensity;
  void main(){
    float f=fract(position.y+uTime*(.98+position.x*.6));
    vec3 p=vec3(position.x*(1.+f),mix(uTop,uBase,f*f),position.z*(1.+f));
    vec4 wp=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*wp;
    gl_PointSize=clamp(11./max(1.,-wp.z),1.,6.);
    intensity=.32*(1.-f*f);
  }`,
  fragmentShader:`in float intensity;out vec4 color;
  void main(){vec2 p=gl_PointCoord-.5;float a=1.-smoothstep(.02,.5,length(p*vec2(2.2,1.)));color=vec4(.753,.912,1.,a*intensity);}`
}
export class Decorations {
  mobile:T.ShaderMaterial
  group=new T.Group()
  objects:{mesh:T.Object3D,spot:Spot}[]=[]
  beacons:T.Mesh[]=[]
  reels:T.Mesh[]=[]
  halo=haloMaterial()
  sprays:T.Points[]=[]
  private own:T.BufferGeometry[]=[]
  constructor(public plate:Plate,have:ReadonlySet<string>,masters:ReadonlySet<string>=new Set()){
    const {room}=plate
    this.mobile=mobileMaterial(plate)
    plate.scene.add(this.group)
    const rng=random(plate.place.seed)
    const mesh=(g:T.BufferGeometry,p:Spot,mat=this.mobile,layer=2)=>{
      const m=new T.Mesh(g,mat);this.own.push(g)
      m.position.set(p.x,p.y,p.z);m.rotation.y=p.a;m.layers.set(layer)
      this.group.add(m);return m
    }
    if(!have.has(room.spec.zone))for(const spot of room.tapes){
      const tape=mesh(cassette(),spot)
      tape.rotation.y+=.129
      const glow=mesh(new T.PlaneGeometry(.44,.44),spot,this.halo,1);glow.position.y+=.087
      this.beacons.push(tape,glow)
    }
    if(!masters.has(room.spec.zone))for(const spot of room.reels){
      const reel=mesh(masterReel(),spot)
      const glow=mesh(new T.PlaneGeometry(1.1,1.1),spot,this.halo,1)
      glow.position.y+=.15
      this.reels.push(reel,glow)
    }
    room.floats.forEach((spot,i)=>{
      this.objects.push({mesh:mesh(floatGeometry(i),spot),spot})
    })
    if(room.leaks.length){
      const g=new T.BufferGeometry(),p=[]
      for(let i=0;i<149;i++)p.push(rng.range(-.054,.054),rng(),rng.range(-.054,.054))
      g.setAttribute('position',new T.Float32BufferAttribute(p,3))
      this.own.push(g)
      for(const spot of room.leaks){
        const mat=new T.ShaderMaterial({glslVersion:T.GLSL3,...mistShader,transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{uTime:{value:0},uBase:{value:room.spec.water??0},uTop:{value:spot.y}}})
        const pts=new T.Points(g,mat)
        pts.layers.set(1);pts.position.set(spot.x,0,spot.z);pts.frustumCulled=false
        this.group.add(pts);this.sprays.push(pts)
      }
    }
  }
  update(time:number,collected:boolean,simple:boolean,master=false){
    this.halo.uniforms.time.value=time
    for(const object of this.reels)object.visible=!master
    if(this.reels[0]){
      this.reels[0].rotation.y=.42*time
      this.reels[0].position.y=1.132+.054*Math.cos(time*1.35)
    }
    for(const object of this.beacons)object.visible=!collected
    for(const {mesh,spot} of this.objects){
      const t=time*.76+spot.x
      mesh.position.set(spot.x+.256*Math.sin(t*.53),spot.y+.027*Math.cos(t*2.19),spot.z+.24*Math.cos(t*.6))
      mesh.rotation.set(.055*Math.sin(t*2.05),spot.a+.201*Math.sin(t),.08*Math.cos(t*.99))
    }
    for(let i=0;i<this.sprays.length;i++){
      const pts=this.sprays[i];pts.visible=!simple||i<3
      ;(pts.material as T.ShaderMaterial).uniforms.uTime.value=time*i*.016+time
    }
  }
  dispose(){
    this.group.removeFromParent()
    for(const g of this.own)g.dispose()
    for(const pts of this.sprays)(pts.material as T.Material).dispose()
    this.mobile.dispose();this.halo.dispose()
  }
}
