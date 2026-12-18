import * as T from 'three'
import {Batch} from './geometry'
import {shadowMaterial} from './plate'
import {type Finish,material,cloth,light,steel} from '../world/surfaces'
import {type V,unit,cross,sub,mix,clamp,TAU} from '../world/math'

export type Species='listener'|'attendant'|'spool'
export type Pose={
  time:number,phase:number,speed:number,perch:number,alert:number,attack:number,
  recoil:number,watch:number
}
type Ring=[number,number,number,number,number?]
const skin=material(0x28211d,'hide',.28,.37,.77),dry=material(0x4b3625,'peel',.34,.62,.67)
const shell=material(0x191612,'iron',.56,.24,.38,0,.27)
const coat=cloth(0x5a1414),velvet=cloth(0x241715)
const dark=material(0x060302,'hide',.46,.54,.32)
const mask=material(0xbca278,'peel',.4,.46,.58),bone=material(0x917b55,'hide',.53,.42,.17)
const slit=light(0xffde89,.97,0),brass=steel(0xc99959)
const wire=material(0x100a09,'hide',.33,.38,.3)
const X:V=[1,0,0]
const sides=[-1,1]
const {sin,cos}=Math

// A continuous swept cross section follows each animated chain. Only positions
// and normals change. The body, fingers, jaw, teeth and loose fibers cost one draw.
class Skin {
  batch=new Batch(8192)
  offset=0
  live?:T.InterleavedBuffer
  sweep(f:Finish,n:number,...rings:Ring[]){
    const b=this.batch,buf=this.live?.array
    let across:V= X
    for(let j=0;j<rings.length;j++){
      const [x,y,z,w,h=w]=rings[j]
      const a=rings[Math.max(0,j-1)],c=rings[Math.min(j+1,rings.length-1)]
      const d:V=[c[0]-a[0],c[1]-a[1],c[2]-a[2]]
      const l=Math.max(.0001,Math.hypot(...d)),axis=unit(d)
      const slope=(a[3]-c[3])/l
      if(Math.abs(across[0]*axis[0]+across[1]*axis[1]+across[2]*axis[2])>.999)across=[0,1,0]
      const up=unit(cross(axis,across));across=cross(up,axis)
      const start=this.offset
      for(let k=0;k<n;k++){
        const u=cos(TAU*k/n),v=sin(TAU*k/n)
        const rx=u*w,ry=v*h
        const vx=x+rx*across[0]+ry*up[0],vy=y+rx*across[1]+ry*up[1],vz=z+rx*across[2]+ry*up[2]
        const ax=u*h,ay=v*w,az=slope*h
        const fac=1/Math.max(.00001,Math.hypot(ax,ay,az))
        const nx=(across[0]*ax+up[0]*ay+axis[0]*az)*fac,ny=(across[1]*ax+up[1]*ay+axis[1]*az)*fac,nz=(across[2]*ax+up[2]*ay+axis[2]*az)*fac
        if(buf){
          let p=this.offset*21
          buf[p++]=vx;buf[p++]=vy;buf[p++]=vz;buf[p++]=nx;buf[p++]=ny;buf[p]=nz
        }else{
          b.write(vx,vy,vz,nx,ny,nz,k/n,j/rings.length,-1,0,f)
          if(j){
            const k2=(k+1)%n
            b.reserve(6)
            const i=start+k,o=start+k2
            b.ids.set([i-n,o-n,i,o-n,o,i],b.at);b.at+=6
          }
        }
        this.offset++
      }
    }
  }
  capsule(f:Finish,x:number,y:number,z:number,width:number,height=width,depth=width,n=9){
    this.sweep(f,n,[x,y-height,z,.0008],[x,y-.66*height,z,width*.74,depth*.74],
      [x,y,z,width,depth],[x,y+height*.69,z,width*.724,depth*.724],[x,y+height,z,.0008])
  }
  finish(){
    const geo=this.batch.finish()
    this.live=(geo.getAttribute('position') as T.InterleavedBufferAttribute).data
    this.live.setUsage(T.DynamicDrawUsage)
    geo.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),2.37)
    return geo
  }
}
function shadow(){
  const g=new T.PlaneGeometry(2,1.44)
  g.rotateX(-Math.PI/2)
  g.setAttribute('uvAlpha',new T.Float32BufferAttribute([-1,-1,.87,1,-1,.87,-1,1,.87,1,1,.87],3))
  const m=new T.Mesh(g,shadowMaterial)
  m.layers.set(1);m.renderOrder=2
  return m
}
export const idle:Pose={time:0,phase:0,speed:0,perch:0,alert:0,attack:0,recoil:0,watch:0}
export class Creature{
  body: T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  skin=new Skin()
  shade=shadow()
  head=new T.Vector3()
  constructor(public species:Species,shader:T.ShaderMaterial){
    this.pose(idle)
    this.body=new T.Mesh(this.skin.finish(),shader)
    this.body.layers.set(2)
  }
  attach(scene:T.Scene){
    scene.add(this.body,this.shade)
  }
  place(x:number,y:number,z:number,yaw:number,lift:number){
    this.body.position.set(x,y+lift,z)
    this.body.rotation.y=yaw
    this.shade.position.set(x,y+.014,z);this.shade.rotation.y=yaw
    this.shade.scale.setScalar(clamp(1-lift*.32,.21,1))
  }
  dispose(){
    this.body.removeFromParent();this.shade.removeFromParent()
    this.body.geometry.dispose();this.shade.geometry.dispose()
  }
  pose(pose:Pose){
    const s=this.skin
    s.offset=0
    if(this.species==='spool')this.spool(pose)
    else this.upright(pose)
    if(s.live)s.live.needsUpdate=true
  }
  upright(p:Pose){
    const usher=this.species==='attendant',s=this.skin
    const {time:t,perch:k,phase:q,alert:rage,attack,watch}=p
    const walking=clamp(p.speed*.65)
    const stretch=sin(t*2.21+q*.14)*.017
    const h=(usher?1.22:1.14)+Math.abs(sin(q))*.083*walking+stretch*.32-k*.79-.174*attack
    const sway=.038*cos(q)*walking+.053*sin(t*.95)
    const tilt=.27*walking+.51*attack-.17*watch
    const spine=h+(usher?.742:.653)+stretch-k*.38-tilt*.225
    const cx=sway*.76+.041*sin(t*.71),cz=.044+tilt-.095*k
    const spineMat=usher?coat:skin
    s.sweep(spineMat,17,
      [0,h-.122,0,.044,.054],[0,h-.041,0,.127,.112],[sway*.51,h+.07,-.024,.119,.085],
      [sway*.81,h+.192,-.038,.078,.079],[cx,spine-.282,cz-.107,.143,.129],
      [cx,spine-.087,cz-.077,.221,.158],[cx,spine+.01,cz,.25,.131],
      [cx,spine+.088,cz+.019,.12,.106],[cx,spine+.11,cz+.027,.073,.068])
    if(!usher){
      for(let i=0;i<7;i++){
        const w=.205-i*.013,ry=spine-.058-i*.043
        s.sweep(i%3===0?dry:skin,6,
          [-w+cx,ry+.031,cz-.067,.009],[-w*.814+cx,ry,cz+.034,.018],
          [cx,ry-.087,cz+.074-i*.007,.009],[cx+w*.784,ry,cz+.037,.017],[cx+w,ry+.023,cz-.071,.011])
      }
      for(let i=0;i<24;i++){
        const a=i*2.398
        const x=cos(a)*.19+cx,dy=.32+.49*sin(i*3.02)**2,offset=.075*sin(t*1.93+i)
        s.sweep(wire,4,[x,spine-.08,cz-.092,.012],[x+offset,spine-dy*.57,cz-.117,.008],
        [x+.08*sin(t*2.1-.8+i),spine-dy,cz-.214+.089*cos(a),.002])
      }
    }else{
      // The coat opens as it walks. Ragged strips swing independently.
      for(let i=0;i<33;i++){
        const a=i*TAU/33,x=sin(a),z=cos(a),offset=sin(i*3.07+t*1.4)*.057
        const bow=walking*cos(q+Math.sign(x)*1.55)*.214
        s.sweep(i%8===0?velvet:coat,6,
          [cx+x*.149,spine-.242,cz+z*.144,.063],[x*.184,h+.115,z*.137,.051],
          [x*.247,h-.276,z*.216+bow*.32,.064],[x*(.356+offset),h-.71+.133*sin(i*2.97),z*.241+bow+offset,.023])
      }
      for(let i=0;i<4;i++)s.capsule(brass,cx,spine-i*.063,cz+.106-i*.011,.017)
    }
    const tiltHead=.08*sin(t*1.3)+.186*watch+.04*sin(t*19.)*rage
    const hx=cx+tiltHead,hy=spine+.235+stretch+.039*sin(t*2)-.194*attack,hz=cz+.141+.12*rage+.082*attack
    this.head.set(hx,hy,hz)
    s.sweep(skin,11,[cx,spine,cz,.09],[cx+.024,spine+.136,cz+.034,.053],
      [hx,hy-.098,hz-.039,.055],[hx,hy,hz,.061])
    this.face(p,hx,hy,hz)
    for(const side of sides){
      if(!usher){
        const hookY=mix(spine-.39,1.163,k)
        const hookX=side*mix(.243,.657,k)
        s.sweep(skin,8,[cx+side*.156,spine-.072,cz-.07,.056],
          [cx+side*(.246+.262*k),mix(spine+.082,.943,k),cz-.29,.036],
          [hookX,hookY-.053,cz-.079,.021],[hookX,hookY,cz+.011,.044])
        for(let i=-1;i<=1;i++)s.sweep(shell,6,[hookX,hookY-.042,cz+.026,.016],
          [hookX+side*.07,hookY,cz+.081+i*.077,.014],
          [hookX+side*.18,hookY-.01,cz+.104+i*.118,.001])
      }
      const cycle=q+(side>0?Math.PI:0)
      const foot=sin(cycle)*walking
      const lift=Math.max(0,-cos(cycle))*.293*walking
      const toeX=side*(.192+.114*k+.026*cos(cycle)),toeZ=foot*.57+.201*k-.26*attack
      const kneeX=side*(.183+.231*k),kneeY=h*.51+.188*k+lift*.54
      const kneeZ=.181+toeZ*.53+.279*k+.191*lift
      s.sweep(usher?velvet:skin,10,[side*.082,h+.041,0,.068],[side*.124,h*.91,0,.097],
        [kneeX,kneeY+.056,kneeZ,.045],[kneeX,kneeY,kneeZ,.058],
        [kneeX,kneeY-.052,kneeZ-.017,.043],[toeX,.233+lift,toeZ-.13,.028],
        [toeX,.082+lift,toeZ-.038,.039],[toeX,.038+lift,toeZ+.032,.042],[toeX,.016+lift,toeZ+.155,.014])
      for(let j=-1;j<=1;j++)s.sweep(shell,6,[toeX,.062+lift,toeZ,.026],[toeX+j*.03,.026+lift,toeZ+.14,.022],[toeX+j*.061,.017+lift,toeZ+.203-.032*j,.002])
      const a=side*(.303+k*.213)+cx,elbow=side*(.48+.175*k+.22*attack)+cx
      const ey=spine-.451+.282*k+.194*attack,ez=cz-.205-foot*.44-.096*rage
      const wx=a+side*(.073+.089*cos(t+.71)-.158*attack)
      const wy=spine-1.124+.521*k+attack*.95+.089*cos(cycle)*walking+.042*sin(t*1.69)
      const wz=cz+.221-.497*foot+.276*k+attack*.584
      const upper=usher?coat:skin
      s.sweep(upper,9,[cx+side*.174,spine,cz,.082],[a,spine-.024,cz-.049,usher?.113:.071],
        [elbow,ey+.058,ez,.041],[elbow,ey,ez,.057],[elbow,ey-.042,ez+.013,.043],
        [mix(elbow,wx,.36),mix(ey,wy,.36),mix(ez,wz,.36),usher?.077:.046],
        [wx,wy,wz,usher?.083:.025])
      s.sweep(usher?mask:dry,7,[wx,wy+.042,wz,.027],[wx,wy-.048,wz+.031,.046,.027],[wx,wy-.131,wz+.071,.053,.02])
      for(let i=-2;i<=2;i++){
        const h1=wy-.26+.017*i,claw=.107-.023*Math.abs(i)+rage*.071
        const curl=.053*sin(t*3.52+i*.43+side)
        s.sweep(usher?bone:skin,6,[wx+.021*i,wy-.105,wz+.072,.013],[wx+.034*i,h1+.021,wz+.11,.014],
          [wx+.043*i+curl,h1-claw*.71,wz+.111+claw,.008],
          [wx+.029*i+curl,h1-claw,wz+claw*.5,.001])
      }
    }
  }
  face(p:Pose,x:number,y:number,z:number){
    const s=this.skin,t=p.time
    if(this.species==='attendant'){
      s.capsule(velvet,x,y,z-.045,.189,.232,.153,14)
      s.sweep(mask,18,[x,y-.196,z+.112,.035],[x,y-.121,z+.124,.083,.038],[x,y+.027,z+.112,.115,.061],
        [x,y+.101,z+.084,.106,.063],[x,y+.135,z+.088,.011])
      for(const i of sides){
        s.capsule(dark,x+i*.052,y+.022,z+.165,.026,.007,.006)
        s.sweep(dark,5,[x+i*.047,y+.033,z+.167,.006],[x+i*.044,y-.053,z+.165,.004],[x+i*.06,y-.116,z+.154,.001])
      }
      s.capsule(dark,x,y-.097,z+.164,.032,.009+.024*p.attack,.009)
      s.sweep(velvet,18,[x,y+.102,z,.211,.191],[x,y+.143,z,.21,.189],
        [x,y+.16,z,.167,.15],[x,y+.257,z,.158,.147],[x,y+.271,z,.001])
      s.sweep(brass,18,[x,y+.165,z,.17,.154],[x,y+.174,z,.17,.154])
      for(let i=0;i<18;i++){
        const dx=cos(i*1.95)*.166
        s.sweep(velvet,5,[x+dx,y+.03,z,.023],[x+dx,y-.174,z+.047,.021],[x+dx*1.35,y-.4-.138*cos(i),z+.023+.051*cos(t*2+i),.003])
      }
    }else{
      s.sweep(skin,19,[x,y-.203,z+.098,.021],[x,y-.104,z+.062,.116,.104],[x,y+.008,z,.141,.161],
        [x,y+.098,z-.046,.127,.146],[x,y+.165,z-.051,.064,.098],[x,y+.183,z-.067,.001])
      const gape=.041+p.alert*.043+p.attack*.095+.006*sin(t*3.9)
      s.capsule(dark,x,y-.041,z+.146,.098,.131+gape,.061,14)
      for(const i of sides){
        s.sweep(dry,8,[x+i*.136,y+.023,z+.026,.056],[x+i*.122,y-.074,z+.11,.027],
          [x+i*.081,y-.126-gape,z+.165,.027],[x+i*.036,y-.127-gape,z+.203,.009])
        for(let j=0;j<8;j++){
          const a=j*.216
          const px=sin(a)*i*.087
          s.sweep(bone,5,[x+px,y+.079-.113*(1.-cos(a)),z+.178,.006],
            [x+px*.86,y+.071-.112*(1.-cos(a))-.026-.021*sin(j*2),z+.205,.001])
          s.sweep(bone,5,[x+px,y-.12-gape+.047*(1.-cos(a)),z+.184,.006],
            [x+px*.85,y-.094-gape+.047*(1.-cos(a))+.014*sin(j*2),z+.211,.001])
        }
        for(let j=0;j<4;j++){
          const dx=.048+.021*j
          s.capsule(shell,x+i*dx,y+.081-.014*j,z+.117-.009*j,.022,.031,.036)
          s.capsule(slit,x+i*dx,y+.083-.014*j,z+.152-.009*j,.008,.014-.002*j,.007)
        }
        for(let j=0;j<9;j++){
          const shift=sin(t*2.5+j)*.047
          s.sweep(wire,5,[x+i*.081,y+.093,z-.048,.015],
            [x+i*(.162+.016*j),y+.129+.023*j,z-.094,.01],
            [x+i*(.31+.018*j)+shift,y+.115-.013*j,z-.136,.006],
            [x+i*(.344+j*.021)+shift,y-.27-.19*sin(j*2.17),z-.16+.121*sin(j),.002])
        }
      }
    }
  }
  spool(p:Pose){
    const s=this.skin,t=p.time,q=p.phase,run=clamp(p.speed*.67)
    const h=.482+.078*sin(q*2)*run+.052*sin(t*3)-p.recoil*.194-p.perch*.159+p.attack*.681
    s.sweep(shell,17,[0,h+.087,-.581,.006],[0,h+.157,-.431,.161,.22],
      [0,h+.091,-.312,.252,.26],[0,h,-.125,.223,.181],[0,h,.12,.218,.173],[0,h,.31,.114,.138])
    for(let j=0;j<11;j++){
      const z=-.43+j*.057,y=h+.046-z*.21
      const r=.253+.021*sin(j*.62)
      s.sweep(j%4===0?dry:skin,16,[0,y,z,r,r*.834],[0,y,z+.019,r+.015,r*.878],[0,y,z+.04,r,r*.834])
    }
    const x=.067*sin(t*3.8),y=h+.073+.026*cos(t*5.7)-.08*p.recoil,z=.343
    this.head.set(x,y,z)
    s.capsule(skin,x,y,z,.177,.134,.117,14)
    for(const i of sides){
      for(let j=0;j<4;j++){
        s.capsule(slit,x+i*(.023+j*.027),y+.071-.012*j,z+.104,.014,.009,.014)
        const rhythm=q+(j%2)*Math.PI+(i>0?Math.PI:0)+.213*j
        const legY=h+.114+.147*cos(j)+.146*Math.max(0,sin(rhythm))*run
        const legZ=(j-1.614)*.274
        const endZ=legZ*1.74+.313*cos(rhythm)*run,legX=i*(.479+.131*sin(j*2)+.059*cos(rhythm))
        const endX=i*(.641+.156*sin(j*1.078)),endY=.014+.175*Math.max(0,sin(rhythm))*run
        s.sweep(skin,8,[i*.14,h,legZ*.69,.061],[i*.303,h+.041,legZ,.034],
          [legX,legY,legZ*1.42,.047],[legX*1.148,legY-.114,legZ*1.52,.024],
          [endX,.144+endY,endZ-.021,.027],[endX,endY,endZ,.006])
        s.capsule(shell,legX,legY,legZ*1.42,.05,.059,.054)
      }
      const jaw=i*(.173+.033*sin(t*6)+.096*p.attack)
      s.sweep(dry,9,[x+i*.13,y-.032,z+.035,.053],[x+jaw,y-.091,z+.138,.04],[x+jaw*.71,y-.152,z+.174,.026],[x+jaw*.21,y-.103,z+.141,.004])
      for(let j=0;j<6;j++)s.sweep(wire,4,[x+i*.128,y-.038,z,.013],[x+jaw*(1.36+j*.15),y-.122,z+.181,.005],[x+jaw*1.48,y-.243+.047*sin(t*7+j),z+.23+j*.042,.001])
    }
  }
}
