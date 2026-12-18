import {Room,place,normal} from './room'
import {Q,TAU,rot,add,mul,len,unit,type V} from './math'
import {paint,steel,material,light,timber,concrete,steelPipe,black,dark,plaster,STYLE,stone,brass,wood,recolor,type Finish} from './surfaces'

export function droppedPanel(r:Room,x:number,z:number,h=r.h){
  const a=r.r.range(-.2,.2)
  r.box(x,h-.014,z,1.19,.037,.593,black)
  r.box(x,h-.034,z+.295,1.26,.045,.035,steelPipe)
  for(let i=0;i<3;i++)r.wire([x+r.r.range(-.44,.5),h-.043,z-.209],[x+r.r.range(-.53,.52),h-r.r.range(.1,.71),z+.13],r.r.range(.2,.85),.0085)
  r.box(x+.23,.019,z-.21,1.16,.036,.57,recolor(r.spec.top,0xb6ae90),a)
  r.scatter(x,z,1.96,220)
}
export function sockets(r:Room){
  const ivory=paint(0xc2bca3)
  for(const f of r.rects.slice()){
    if(!f.map||f.m!==r.spec.wall||f.p[1]-len(f.v)/2>.02||Math.abs(f.v[1])<2.2||len(f.u)<1.5||r.r()<.56)continue
    const n=normal(f)
    const a=Math.atan2(n[0],n[2]),p=add(f.p,mul(f.u,r.r.range(-.37,.37)))
    if(Math.abs(p[0])>11.87||Math.abs(p[2])>11.87)continue
    p[1]=.334
    r.box(...add(p,mul(n,.009)),.081,.129,.017,ivory,a)
    for(const dy of [-.029,.029]){
      for(const dx of [-.009,.009]){
        const k=add(add(p,mul(n,.019)),rot([dx,dy,.001],a))
        r.box(...k,.004,.017,.003,dark,a)
      }
      r.box(...add(add(p,mul(n,.019)),[0,dy-.018,0]),.008,.006,.003,dark,a)
    }
    if(r.r()<.15)r.wire(add(p,mul(n,.023)),add([p[0],.04,p[2]],rot([r.r.range(-.33,.35),0,.28],a)),.096,.007)
  }
}
export function vent(r:Room,x:number,z:number,h=r.h){
  r.box(x,h-.024,z,.605,.045,.609,steel(0x928e7b))
  for(let j=0;j<5;j++){
    const s=.54-j*.086
    r.box(x,h-.049-j*.009,z,s,.013,s,j%2?steel(0x968e7c):dark)
  }
}
export function fluorescents(r:Room,spacing=4.8,color=0xffefc0,power=19,variance=.23,off=.16,exclude?:(x:number,z:number)=>boolean){
  for(let x=-9.6;x<11;x+=spacing){
    for(let z=-9.3;z<11;z+=spacing){
      if(exclude?.(x,z))continue
      if(r.solids.some(s=>Math.abs(x-s.x)<s.sx+.57&&Math.abs(z-s.z)<s.sz+.26&&s.top>=r.h-.1&&!s.a))continue
      if(r.r()<off){
        if(r.r()<.24)vent(r,x,z)
        else if(r.r()<.38)r.lamp(x,z,.039,0xbab9ad)
        continue
      }
      r.lamp(x,z,power*r.r.range(1-variance,1+variance),r.r()<.12?0xe8f2e6:color)
    }
  }
}
export function chairStack(r:Room,x:number,z:number,amount=14,high=r.h){
  const n=Math.max(1,amount-1)
  for(let i=0;i<amount;i++){
    const f=i/n,y=high*f*.95
    const angle=i*2.38
    const pitch=i===0?0:r.r.pick([0,Math.PI,Q,-Q]) + r.r.range(-.43,.43)
    const reach=i===0?0:.14+r.r()*.276
    const roll=i===0?0:r.r.range(-.81,.81)
    r.model('chair',x+Math.cos(angle)*reach,Math.max(i===0?0:.14,y-.08)+.43*(1-Math.cos(pitch)),z+Math.sin(angle)*reach,angle,i%8,[1,1,1],pitch,roll)
    if(i%3===0)r.box(x,y+.43,z,.39,.077,.4,wood,angle,false,true)
  }
  r.shade(x,z,1.43,1.15,.88)
  r.shade(x,z,.63,.6,.73,.012)
  r.block(x,z,1.03,1.04,0,high)
  r.scatter(x,z,1.83,183,1)
  r.perches.push(place(x+.72,z,high*.66))
}
export const dims:Record<string,[number,number,number]>={
  tractor:[1.793,1.681,3.343],
  case:[.62,.476,.236],cycle:[1.693,1.06,.39],skiff:[1.723,.715,3.816],
  chair:[.48,.89,.49],officechair:[.61,1.04,.61],carton:[.54,.39,.45],file:[.53,1.43,.62],locker:[.56,1.94,.54],
  sofa:[1.88,.91,.84],desk:[1.49,.77,.76],table:[1.22,.74,.84],bed:[1.84,1.16,2.12],shelf:[1.71,1.96,.67],bookcase:[1.2,1.88,.44],
  lamp:[.46,1.69,.46],plant:[.47,1.25,.47],bench:[1.91,.84,.55],vendor:[.94,1.93,.89],rack:[.71,1.41,.71],bin:[.4,.63,.4],
  cart:[1.04,1.12,.61],fan:[.49,1.54,.49],barrel:[.64,.94,.64],boiler:[1.02,2.11,1.02],pallet:[1.3,.16,1.07],
  dolly:[.66,1.21,.59],washer:[.75,1.02,.77],tvstand:[1.2,.56,.57],stool:[.37,.67,.37],cone:[.45,.73,.45],pram:[1.07,1.07,.65],
  piano:[1.57,1.39,.69],gurney:[1.89,.97,.73],cabinet:[1.41,.96,.54],arcade:[.82,1.81,.86],hydrant:[.45,.91,.45],car:[1.83,1.54,4.48],
}
export function prop(r:Room,kind:string,x:number,z:number,a=0,y=0,variant=r.r.int(64),s=1,collide=true){
  const [w,h,d]=dims[kind]??[.48,.6,.41]
  r.model(kind,x,y,z,a,variant,[s,s,s])
  if(collide)r.block(x,z,w*s*.96,d*s*.96,y,y+h*s,a,h*s<.19)
  r.shade(x,z,w*s*.83,d*s*.86,.63,y+.006,a)
  if(w>.67&&h>.47){
    const fy=kind==='table'||kind==='desk'?.066:h*.7
    r.box(x,y+(h-fy*.5)*s*.92,z,w*s*.92,fy*s,d*s*.92,recolor(r.spec.wall,0x75614a),a,false,true)
    r.rects.slice(-6).forEach(f=>f.back=true)
  }
  return y+h*s
}
export function tapeTable(r:Room,x:number,z:number,a=0){
  prop(r,'tvstand',x,z,a)
  const t=(dx:number,dy:number,dz:number)=>add([x,.56,z],rot([dx,dy,dz],a))
  r.model('crt',...t(-.214,0,-.027),a,1,[.86,.86,.86])
  r.model('vcr',...t(.311,0,0),a,3,[.83,.83,.83])
  r.wire(t(-.11,.06,-.19),t(.34,-.46,-.4),.12,.012)
  const [tx,ty,tz]=t(.3,.115,.054)
  r.tapes.push(place(tx,tz,ty,a))
  r.area(t(.02,.38,.23),rot([.62,0,0],a),[0,.37,0],0x92e7fd,3.4,false)
}
export function landing(r:Room,x:number,z:number,a=0){
  const t=(dx:number,y:number,dz:number)=>add([x,0,z],rot([dx,y,dz],a))
  const casing=steel(0x736d60,.55)
  r.mass(x,1.32,z,2.46,2.64,.44,casing,a)
  for(const s of [-1,1]){
    r.box(...t(s*.458,1.149,.243),.904,2.298,.058,steel(0xaba495,.41),a)
    r.box(...t(s*.92,1.174,.283),.053,2.348,.062,dark,a)
  }
  r.box(...t(0,2.33,.28),1.87,.068,.052,dark,a)
  r.sign('lift',...t(0,2.495,.248),.54,.171,a,1.01)
  r.box(...t(1.082,1.39,.229),.139,.32,.043,dark,a)
  r.box(...t(1.082,1.39,.256),.064,.034,.015,light(0xff6533,2.3),a)
  const [dx,,dz]=t(0,0,.42)
  r.lifts.push(place(dx,dz,1.35,a))
}
export function payphone(r:Room,x:number,z:number,a=0){
  const t=(dx:number,y:number,dz:number)=>add([x,0,z],rot([dx,y,dz],a))
  r.mass(x,1.05,z,.71,2.1,.32,paint(0x16495c),a)
  r.box(...t(0,1.31,.23),.45,.72,.16,steel(0x878580),a)
  r.sign('phone',...t(0,1.9,.176),.605,.175,a,.69)
  r.box(...t(-.129,1.4,.335),.067,.25,.065,dark,a)
  for(const s of [-1,1])r.box(...t(-.129,1.4+s*.14,.358),.102,.083,.106,dark,a)
  for(let i=0;i<12;i++)r.box(...t(.023+(i%3)*.048,1.39-Math.floor(i/3)*.044,.316),.032,.029,.025,steelPipe,a)
  r.wire(t(-.13,1.21,.36),t(.17,1.03,.239),.57,.012,steelPipe)
  const [dx,,dz]=t(0,0,.461)
  r.phones.push(place(dx,dz,1.4,a))
}
export function stairs(r:Room,x:number,z:number,w:number,n:number,d:number,dy:number,a=0,m=r.spec.floor,y=0){
  for(let i=0;i<n;i++){
    const [px,,pz]=add([x,0,z],rot([0,0,-(i+.5)*d],a))
    r.mass(px,y+(i+1)*dy/2,pz,w,(i+1)*dy,d,m,a,17,true)
    r.box(px,y+(i+1)*dy+.001,pz,w,.009,d*.08,steelPipe,a)
  }
}
export function drain(r:Room,x:number,z:number,scale=1,y=.004){
  r.box(x,y,z,.36*scale,.01,.36*scale,dark)
  for(let j=-4;j<=4;j++)r.box(x+.04*j*scale,y+.006,z,.017*scale,.01,.35*scale,steelPipe)
}
