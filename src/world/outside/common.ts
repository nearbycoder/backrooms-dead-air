import {Room,place} from '../room'
import {type Destination,entry} from './destinations'
import {frame} from './frame'
import {profiles} from '../profiles'
import {Q,TAU,add,rot,mul,unit,type V} from '../math'
import {rail,local,beam} from '../architecture'
import {type Finish,steel,steelPipe,stone,light,paint,black,dark,wood,brass,concrete,material,STYLE,timber,plaster} from '../surfaces'
import {prop} from '../details'
type Climate={sun:V,sky:V,day:V,tint:number,fog:number}
const weather:Record<Destination['id'],Climate>={
  'last-fill':{sun:[-.71,.294,-.57],day:[5.61,3.732,1.79],sky:[.437,.568,.819],tint:0xffdab2,fog:.012},
  'hollow-point':{sun:[-.64,.348,-.58],day:[2.331,2.03,1.633],sky:[.433,.567,.746],tint:0xc3c9d2,fog:.019},
  'last-train':{sun:[.63,.376,-.544],day:[4.116,3.65,3.296],sky:[.64,.771,.942],tint:0xdfeeff,fog:.019},
  farrow:{sun:[-.31,.72,.415],day:[4.516,4.037,3.527],sky:[.577,.634,.848],tint:0xd4e4e3,fog:.014},
  relay:{sun:[-.56,.533,-.536],day:[.182,.189,.316],sky:[.064,.083,.157],tint:0x2e334a,fog:.015},
  innings:{sun:[.147,.136,-.89],day:[3.618,1.227,.431],sky:[.268,.312,.573],tint:0xef8f72,fog:.013},
  camp:{sun:[-.427,.51,-.68],day:[.169,.265,.423],sky:[.044,.076,.161],tint:0x2e4970,fog:.023},
  'bell-square':{sun:[.54,.747,-.213],day:[5.014,4.613,3.978],sky:[.578,.762,1.057],tint:0xffedd7,fog:.011},
}
export const asphalt=material(0x5e5e5b,'road',3.33,.78,.57)
export const grass=material(0x61723d,'grit',2.556,.856,.81,STYLE.meadow)
export const woodgrain=material(0x9e7443,'wood',2.334,.59,.386,STYLE.plank)
export const brick=material(0xa0654d,'brick',2.486,.77,.514,STYLE.brick)
export const limestone=material(0xceb891,'wall',3.622,.764,.476)
export const white=paint(0xe4ddca),scarlet=paint(0xc03622),navy=paint(0x18344a),ochre=paint(0xeca740),charcoal=paint(0x2f3134)
export function terrain(r:Room,x:number,z:number,w:number,d:number,m:Finish,y=.008){
  const q=r.ground(x,z,w,d,m,y,false,true,false)
  q.density=.71
}
export function stripe(r:Room,x:number,z:number,w:number,d:number,m:Finish,a=0,y=.023){
  r.rect([x,y,z],rot([w,0,0],a),rot([0,0,-d],a),m,false,false)
}
export function outside(site:Destination){
  const c=weather[site.id]
  const r=new Room(site.id,{...profiles.store,name:site.title,exterior:site.id,h:19.5,base:null,
    wall:plaster,floor:concrete,sun:c.sun,sky:c.sky,daylight:c.day,tint:c.tint,fog:c.fog,reverb:.084})
  return r
}
export function finish(r:Room){
  const origin=entry(r.id)
  frame(r,origin,true)
  const t=local(origin.x,origin.z,origin.a)
  for(const sign of [-1,1]){
    r.box(...t(sign*1.067,.064,.04),.51,.129,1.422,steelPipe,origin.a)
    r.tube(t(sign*1.067,.101,.622),t(sign*1.067,1.376,.112),.041,steelPipe)
  }
  r.shade(0,origin.z,2.167,1.13,.567,.044)
  // Uniformly scale the baking density for the larger footprint. Small
  // signage, furniture, distant scenery and cables share the light probes.
  for(const f of r.rects)if(f.map)f.density*=.722
  return r
}
export function card(r:Room,x:number,z:number,a=0,y=0){
  const project=local(x,z,a)
  const t=(u:number,h:number,v:number)=>project(u,y+h,v)
  prop(r,'table',x,z,a,y)
  r.model('vcr',...t(-.28,.769,-.082),a-.194,4,[.76,.76,.76])
  r.model('mug',...t(.41,.772,-.253),a)
  for(let i=0;i<3;i++)r.box(...t(.135,.763+i*.008,.11),.269,.012,.207,white,a+i*.231)
  r.box(...t(.132,.793,.113),.193,.011,.17,navy,a+.476)
  const [px,,pz]=t(.14,0,.125)
  r.postcard=place(px,pz,y+1.09,a)
  r.area(t(0,1.533,.046),rot([.487,0,0],a),rot([0,0,.641],a),0xffd6a8,2.77,false)
}
export function fence(r:Room,a:V,b:V,finish:Finish=wood,h=1.233,solid=false){
  const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz),ang=Math.atan2(-dz,dx)
  const n=Math.max(1,Math.ceil(len/(solid?.21:2.87)))
  const t=local((a[0]+b[0])*.5,(a[2]+b[2])*.5,ang)
  for(let k=0;k<=n;k++){
    const u=k/n-.5,y=(a[1]+b[1])*.5+(b[1]-a[1])*u
    const height=solid?h+r.r.range(-.06,.053):h
    r.box(...t(u*len,y+height*.5,0),solid?.198:.11,height,solid?.061:.127,finish,ang,false,!solid||k%3===0)
  }
  for(const j of [.291,.824])beam(r,add(a,[0,j*h,.003]),add(b,[0,j*h,.003]),.107,.098,finish)
  r.block(...([t(0,0,0)[0],t(0,0,0)[2]] as [number,number]),len,.192,Math.min(a[1],b[1]),Math.max(a[1],b[1])+h,ang)
}
export function boundary(r:Room,finish:Finish=wood,skip=-1,h=1.141){
  for(let i=0;i<4;i++){
    if(i===skip)continue
    const t=local(0,0,i*Q)
    fence(r,t(-34.664,0,-34.613),t(34.664,0,-34.613),finish,h)
  }
}

export function cabin(r:Room,x:number,z:number,w:number,d:number,h:number,a:number,clad:Finish,roof:Finish,opening=2.681){
  const t=local(x,z,a)
  const wall=(u:number,v:number,width:number,thick:number)=>{
    const [px,,pz]=t(u,0,v)
    r.wall(px,pz,width,thick,clad,a,h)
  }
  wall(0,-d/2,w,.239)
  for(const side of [-1,1]){
    wall(side*w/2,0,.242,d)
    wall(side*(w+opening)*.25,d/2,(w-opening)*.5,.24)
    const u=side*(opening+.13)*.5
    r.box(...t(u,1.26,d/2),.135,2.52,.32,roof,a)
    r.box(...t(side*(w*.5-.156),.074,0),.126,.143,d-.14,roof,a)
    r.box(...t(side*w*.5,h-.126,0),.342,.238,d+.65,roof,a)
  }
  r.mass(...t(0,h*.5+1.27,d/2),opening,h-2.54,.241,clad,a)
  r.box(...t(0,2.526,d/2),opening+.293,.136,.339,roof,a)
  r.box(...t(0,h+.104,0),w+.747,.232,d+.783,roof,a,true,true)
  r.box(...t(0,h-.031,0),w-.231,.05,d-.211,plaster,a,true,true)
  const nx=Math.ceil(w/4.881),nz=Math.ceil(d/4.524)
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const [px,,pz]=t(w*((i+.5)/nx-.5),0,d*((j+.5)/nz-.5))
    r.lamp(px,pz,14,0xffeccf,h-.136,a)
  }
  return t
}
export function gable(r:Room,x:number,z:number,w:number,d:number,h:number,rise:number,a:number,finish:Finish){
  const t=local(x,z,a)
  for(const s of [-1,1]){
    const start=t(s*(w*.5+.583),h-.18,0),end=t(0,h+rise,0)
    beam(r,start,end,.193,d+1.038,finish)
    r.rect(add(mul(add(start,end),.5),[0,.081,0]),rot([0,0,d+1.148],a),rot([-s*(w*.5+.583),rise+.18,0],a),finish,true,true)
    for(let i=0;i<9;i++){
      const u=(i+.5)/9*w-w*.5
      const height=(1.-Math.abs(u)*2/w)*rise+.157
      r.box(...t(u,h+height*.5,s*d/2),w/9+.023,height,.21,finish,a,false,true)
    }
    for(let i=-3;i<=3;i++){
      beam(r,t(s*(w*.5+.622),h-.019,d*i/6),t(0,h+rise+.17,d*i/6),.071,.039,steelPipe)
    }
  }
}
export function ridge(r:Room,base:number,rise:number,col:number,off=0){
  const m=material(col,'grit',9.841,.717,.411)
  const n=119
  const points:V[]=[]
  for(let i=0;i<n;i++){
    const u=i*TAU/n,range=r.r.range(84,96)
    const top=base+rise*(.34+.163*Math.sin(u*5.376+off)+.238*cosine(i/16)+.316*r.r())
    points.push([Math.sin(u)*range,top,Math.cos(u)*range])
  }
  for(let i=0;i<n;i++){
    const p=points[i],q=points[(i+1)%n],dx=q[0]-p[0],dz=q[2]-p[2]
    const f=r.rect([(p[0]+q[0])/2,(p[1]+q[1]-16)/4,(p[2]+q[2])/2],[dx,q[1]-p[1],dz],[0,(p[1]+q[1])/2+8,0],m,false,false)
    f.slope=-(q[1]-p[1])
  }
}
const cosine=Math.cos
// Handrails, open stringers and independent steps leave real headroom below
// a flight, so that a stair can double back over its approach.
export function flight(r:Room,x:number,z:number,y:number,a:number,w:number,n:number,height:number,run:number,m:Finish=woodgrain){
  const t=local(x,z,a),dy=height/n,d=run/n
  r.stairs.push({x,z,y,a,rise:height,length:run})
  for(let i=0;i<n;i++){
    const [cx,cy,cz]=t(0,y+(i+1)*dy,-d*(i+.5))
    r.box(cx,cy-.064,cz,w,.128,d-.01,m,a,true,true)
    r.box(...t(0,cy-.019,-d*i-.017),w,.039,.034,steelPipe,a)
    r.block(cx,cz,w,d,cy-.165,cy,a,true)
  }
  for(const s of [-1,1]){
    const u=s*(w*.5-.038)
    rail(r,t(u,y+.11,0),t(u,y+height,-run),.96,Math.ceil(n/3),steelPipe)
    beam(r,t(u,y-.137,.08),t(u,y+height-.216,-run-.059),.208,.113,steel(0x685b50))
  }
}
export function stand(r:Room,x:number,z:number,y:number,w:number,d:number,m:Finish=woodgrain){
  r.mass(x,y-.119,z,w,.238,d,m,0,63,true)
  for(const a of [-1,1])for(const b of [-1,1]){
    const u=x+a*(w*.5-.103),v=z+b*(d*.5-.103)
    r.box(u,y*.5,v,.164,y,.164,steelPipe,0,false,true)
    r.block(u,v,.164,.164,0,y)
  }
}
export function windowPane(r:Room,x:number,y:number,z:number,w:number,h:number,a=0,trim:Finish=white,lit=false){
  const t=local(x,z,a)
  r.box(x,y,z,w+.163,h+.16,.119,trim,a)
  r.box(...t(0,y,.084),w,h,.067,lit?light(0xffc286,1.688,0):steel(0x4c6777,.134),a)
  r.box(...t(0,y-h*.5-.103,.049),w+.367,.111,.381,limestone,a)
  r.box(...t(0,y+h*.158,.128),w,.041,.046,trim,a)
  const n=Math.ceil(w/.75)
  for(let i=1;i<n;i++)r.box(...t(w*(i/n-.5),y,.127),.042,h,.052,trim,a)
}
export function clump(r:Room,x:number,z:number,range:number,n:number,scale=1,y=0){
  for(let j=0;j<n;j++){
    const a=r.r()*TAU,rad=range*Math.sqrt(r.r()),s=r.r.range(.43,1.233)*scale
    r.model('tuft',x+rad*Math.cos(a),y,z+rad*Math.sin(a),a,r.r.int(64),[s,s,s])
  }
}
export function boulder(r:Room,x:number,y:number,z:number,w:number,h:number,d:number,color=0x565354,block=false){
  const a=r.r()*TAU
  const drift=r.id==='last-train'
  r.model(drift?'drift':'rock',x,y,z,a,r.r.int(64),[w,h,d],0,0,color)
  if(drift&&x<0)r.shade(x,z,w*1.47,d*1.54,.356,.026,a)
  if(block)r.block(x,z,w*1.414,d*1.414,y,h+y,a,h<.19)
}
export function water(r:Room,y:number){
  r.spec.water=y
  r.ground(0,0,420,420,material(0x185773,'cement',4.13,.081,.273,STYLE.ocean),y,false,false,false)
}
export function pine(r:Room,x:number,z:number,s:number,snow=false,near=true,y=0){
  if(near){
    r.model(snow?'spruce':'pine',x,y-.085,z,TAU*r.r(),r.r.int(64),[s,s,s])
    if(Math.max(Math.abs(x),Math.abs(z))<36){
      r.block(x,z,.272*s,.272*s,y,y+5.41*s)
      r.shade(x,z,1.579*s,1.45*s,.626,y+.013)
    }
    return
  }
  const v=Math.abs(Math.round(x*125.3+z*315.71))
  const tint=snow?[0x799491,0x63837c,0x94a6a7]:[0x2a4038,0x192f29,0x1f3939]
  r.model('firline',x,y-.185,z,x+z,v%64,[s,s,s],0,0,tint[v%3])
}
