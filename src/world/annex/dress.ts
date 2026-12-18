import {type Build,type Run} from './fabric'
import {place,type Room} from '../room'
import {local,skylight,fixture,windowBank} from '../architecture'
import {Q,TAU,rot,type V} from '../math'
import {tapeTable,payphone,landing,prop,dims,chairStack,sockets,vent,droppedPanel,drain} from '../details'
import {luminousWindow,hotelDoor,sconce,workstation,chandelier} from '../workplaces'
import {shops,streetlamp} from '../retail'
import {pipe,valve} from '../industrial'
import {type Finish,light,paint,timber,steel,stone,steelPipe,brass,black,plaster,cloth,dark,concrete,ivory,recolor,tarnish,material,wet,STYLE} from '../surfaces'
import type {District} from './library'
const cream=paint(0xd8d5bb)
const mahogany=timber(0x5c3222)
const chrome=steel(0x746f6a,.324)
const ruby=paint(0x952e26)
const gold=paint(0xe1a24e)
const chalk=paint(0xd5d4c7)
const ink=paint(0x23434f)

export function available(b:Build,x:number,z:number,radius:number,min=0,max=1.91){
  if(Math.abs(x)+radius>11.15||Math.abs(z)+radius>11.15)return false
  for(const s of b.r.solids){
    if(s.top<min+.075||s.bottom>=max)continue
    const u=x-s.x,v=z-s.z
    const du=Math.max(0,Math.abs(u*s.c-v*s.s)-s.sx),dv=Math.max(0,Math.abs(u*s.s+v*s.c)-s.sz)
    if(du*du+dv*dv<radius*radius)return false
  }
  if(min<.5){
    for(const p of b.r.pits)if(Math.abs(x-p.x)<p.w/2+radius&&Math.abs(z-p.z)<p.d/2+radius)return false
    for(const p of b.protected)if((x-p.x)**2+(z-p.z)**2<(p.r+radius)**2)return false
  }
  return true
}

// A predetermined share of plans gets a tape, a lift or a public phone.
// Keep the rubber feet, the open side of the table and the interaction point
// in the same unobstructed area. Navigation checks run after the furnishing pass.
function objective(b:Build){
  const {r,style:s,index}=b
  const roll=(index*73+(index>>>3)*3)%19
  if(roll>12)return
  const what=roll<7?tapeTable:roll<11?payphone:landing
  const pad=what===tapeTable?.802:what===payphone?.59:1.341
  for(let i=0;i<105;i++){
    const x=s.range(-9.2,9.2),z=s.range(-9.2,9.2),a=s.int(4)*Q
    const t=local(x,z,a),[u,,v]=t(what===tapeTable?.3:0,0,1.645)
    if(!available(b,x,z,pad)||!available(b,u,v,.873))continue
    if(what===landing&&r.h<2.65)continue
    what(r,x,z,a)
    b.protected.push({x:u,z:v,r:.759})
    return
  }
}

function pattern(b:Build,run:Run,side:number){
  const {r,style:s,district}=b,{x,z,a:ang,d,w,h}=run
  const yaw=ang+(side<0?Math.PI:0)
  const [px,,pz]=local(x,z,yaw)(0,0,d*.5+.009)
  const t=local(px,pz,yaw)
  if(w<1.3||h<2.13)return
  if(district==='yellow'){
    if(s()<.191&&w>2.513){
      const wood=timber(0x82603d)
      const dw=Math.min(w-.41,2.24)
      r.box(...t(0,1.486,.015),dw,1.074,.047,wood,yaw)
      r.box(...t(0,1.486,.045),dw-.071,.986,.024,cloth(0xaa8353),yaw)
      for(let k=0;k<3+s.int(4);k++){
        const u=s.range(-.37,.37)*dw,y=s.range(1.192,1.731),v=.057+.004*k
        r.box(...t(u,y,v),.214,.302,.005,s.pick([chalk,cream,gold,plaster]),yaw)
        for(let line=0;line<4;line++)r.box(...t(u,y+.098-line*.021,v+.003),s.range(.066,.158),.004,.002,ink,yaw)
        r.box(...t(u,y+.131,v+.011),.014,.011,.012,ruby,yaw)
      }
    }else if(s()<.216){
      const shift=s.range(-.345,.345)*w
      r.box(...t(shift,h-.368,.021),.446,.262,.047,steelPipe,yaw)
      for(let j=0;j<9;j++)r.box(...t(shift,h-.469+j*.024,.048),.398,.016,.016,dark,yaw)
    }else if(s()<.121&&w>2.318)r.tag(s.pick(['ECHO','STILL/HERE','TURN BACK','THIS/WAY','eye']),...t(0,s.range(.96,1.783),.014),Math.min(w-.143,2.324),1.054,yaw)
  }else if(district==='garage'){
    r.box(...t(0,.727,.003),w,.332,.016,b.trim,yaw)
    r.box(...t(0,.931,.005),w,.062,.021,cream,yaw)
    if(w>2.106&&s()<.334){
      r.sign('P'+(1+s.int(4))+'  /  '+(2+s.int(3)),...t(0,1.688,.019),1.177,.481,yaw,.08)
      r.box(...t(0,.221,.086),Math.min(w-.32,2.482),.16,.19,dark,yaw)
    }
    if(s()<.23)r.rust(...t(s.range(-.41,.41)*w,h*.655,.022),.612,h*.564,yaw)
  }else if(district==='pipes'){
    const y=s.range(.665,1.27)
    const hue=s.pick([b.trim,chrome,tarnish,steel(0x86442e,.42)])
    for(let j=0;j<2+s.int(2);j++){
      const radius=j===0?.126:.076
      pipe(r,t(-w*.5,y+j*.255,.174),t(w*.5,y+j*.255,.174),radius,j===0?hue:steelPipe,Math.max(1,Math.floor(w/2.93)))
    }
    for(const u of [-.363,.363])r.box(...t(w*u,y+.276,.13),.094,.937,.216,dark,yaw)
    if(s()<.287){
      const [cx,,cz]=t(s.range(-.23,.23)*w,0,.38)
      valve(r,cx,y+.225,cz,.144,yaw)
      r.rust(...t(.048,y*.5,.007),.741,y,yaw)
      if(s()<.45)r.leaks.push(place(cx,cz,y+.11))
    }
  }else if(district==='office'){
    if(w>2.71&&h>2.93&&s()<.16)luminousWindow(r,px,pz,Math.min(4.97,w-.137),yaw)
    else if(s()<.3){
      const hue=s.pick([0x91988e,0x68828d,0xa0917b,0xa3afa8])
      const n=Math.ceil(w/1.6)
      for(let i=0;i<n;i++){
        const u=w*(i+.5)/n-w/2
        r.box(...t(u,.74,.021),w/n-.02,1.294,.056,cloth(hue),yaw)
        r.box(...t(u,1.414,.043),w/n,.054,.086,chrome,yaw)
        r.box(...t(u-w/(2*n),.766,.043),.034,1.33,.074,chrome,yaw)
      }
    }else if(s()<.32)r.sign(s.pick(['RECORDS','RECEPTION','staff','buzz']),...t(0,1.727,.021),1.064,.223,yaw)
  }else if(district==='hotel'){
    const n=Math.max(1,Math.floor(w/3.81))
    for(const [y,height,finish]of [[.565,.907,mahogany],[1.031,.083,b.trim],[1.106,.057,mahogany],[h-.152,.306,mahogany],[h-.329,.041,b.trim]] as [number,number,Finish][]){
      r.box(...t(0,y,.018),w,height,.049,finish,yaw)
    }
    for(let i=0;i<n;i++){
      const u=(i+.5)*w/n-w*.5,[dx,,dz]=t(u,0,.04)
      if(s()<.53)hotelDoor(r,dx,dz,yaw,307+s.int(38),s()<.106)
      else if(s()<.715)sconce(r,dx,dz,yaw)
      else{
        const v=s.range(.797,1.132)
        r.box(...t(u,1.859,.071),v,1.079,.08,brass,yaw)
        r.sign('poster'+(s.int(4)+1),...t(u,1.86,.115),v-.086,.995,yaw)
      }
    }
  }else if(district==='pool'){
    for(const y of [.36,2.01])r.box(...t(0,y,.012),w,.153,.026,b.trim,yaw)
    if(s()<.167&&w>2.461&&h>3.73){
      windowBank(r,px,pz,w-.269,1.168,2.863,yaw,Math.ceil(w/1.846),r.worn)
    }else if(s()<.42){
      r.tube(t(-.479,1.054,.142),t(.479,1.054,.142),.034,steelPipe)
      for(const sign of [-1,1])r.tube(t(.459*sign,1.054,0),t(.459*sign,1.054,.142),.031,steelPipe)
      if(s()<.241)r.sign('1.60 M',...t(0,1.667,.045),.819,.27,yaw)
    }
  }else if(district==='arcade'){
    const tint=s.pick([0x7fe8dc,0xffb181,0xff939c,0xffd396])
    const glow=light(tint,2.83,0)
    if(w>2.534){
      const width=Math.min(6.923,w-.19)
      r.box(...t(0,1.201,.054),width,2.398,.124,steel(0x4c5253,.465),yaw)
      for(let j=0;j<21;j++)r.box(...t(0,.067+j*.112,.134),width-.17,.029,.044,chrome,yaw)
      for(const v of [-1,1]){
        r.box(...t(v*(width*.5-.089),1.369,.139),.193,2.731,.292,b.trim,yaw)
        r.box(...t(v*(width*.5-.089),1.446,.287),.031,2.114,.031,glow,yaw)
      }
      r.box(...t(0,2.729,.193),width,.728,.388,dark,yaw)
      r.sign(s.pick(shops),...t(0,2.733,.394),width*.794,.446,yaw,1.612,tint)
      r.box(...t(0,2.337,.338),width,.063,.148,glow,yaw)
      r.area(t(0,2.289,.315),rot([width,0,0],yaw),rot([0,0,.154],yaw),tint,5.164,false)
    }else for(let i=0;i<3;i++)r.box(...t(0,1.971+i*.161,.017),w,.037,.054,i===1?glow:b.trim,yaw)
  }else{
    const n=Math.max(1,Math.floor(w/2.92)),floors=Math.floor(h/2.79)
    for(let i=0;i<n;i++)for(let j=0;j<floors;j++){
      const u=(i+.5)*w/n-w/2,f=j*2.79
      if(j===0&&i===0&&s()<.32){
        r.box(...t(u,1.107,.029),1.018,2.214,.11,timber(0x48332b),yaw)
        r.box(...t(u,2.024,.095),.71,.164,.016,light(0xffd794,1.37),yaw)
        r.box(...t(u+.372,.988,.126),.084,.093,.077,brass,yaw)
        r.box(...t(u,2.362,.414),1.296,.152,.906,b.trim,yaw)
        r.area(t(u,2.256,.38),rot([.922,0,0],yaw),rot([0,0,.471],yaw),0xffcd68,8.146,false)
        continue
      }
      const y=f+1.559,on=s()<.224,warm=s()<.715,color=warm?0xffcb80:0xafccff
      r.box(...t(u,y,.024),1.155,1.449,.124,steel(0x2e2928),yaw)
      r.box(...t(u,y,.098),1.031,1.316,.035,on?light(color,1.899,0):paint(0x142232),yaw)
      r.box(...t(u,y,.139),.053,1.356,.047,b.trim,yaw)
      r.box(...t(u,y+.121,.138),1.052,.052,.048,b.trim,yaw)
      r.box(...t(u,y-.757,.118),1.27,.125,.277,stone,yaw)
      if(on&&j<2)r.area(t(u,y,.15),rot([1,0,0],yaw),[0,1.056,0],color,2.34,false)
    }
  }
}

const props:Record<District,string[][]>={
  yellow:[['chair','chair','chair','desk','phone'],['carton','carton','carton','file','shelf'],['bench','plant','plant','bin'],['officechair','vendor','bin','carton'],['gurney','fan','chair','carton'],['table','stool','stool','plant']],
  garage:[['car','cone','cone','car','bin'],['pallet','barrel','cone','dolly'],['cart','cone','cart','cone'],['washer','car','carton','cone'],['shelf','rack','locker','carton'],['car','hydrant','cone','pallet']],
  pipes:[['boiler','boiler','barrel','fan'],['carton','dolly','shelf','pallet'],['washer','washer','washer','stool'],['locker','fan','barrel'],['boiler','gurney','carton','chair'],['barrel','barrel','barrel','pallet','dolly']],
  office:[['desk','chair','plant','bin'],['bookcase','file','file','file','bin'],['sofa','table','lamp','plant'],['officechair','officechair','desk','carton'],['desk','desk','fan','plant'],['cabinet','bookcase','file','carton']],
  hotel:[['bed','lamp','cabinet','bookcase'],['piano','stool','chair','lamp'],['sofa','lamp','plant','plant'],['gurney','carton','bed','pram'],['chair','table','plant'],['bench','bookcase','sofa','vendor']],
  pool:[['bench','locker','locker'],['chair','chair','table'],['bench','bin','plant'],['fan','washer','stool'],['plant','plant','bench'],['pram','chair','chair']],
  arcade:[['arcade','arcade','arcade','vendor'],['bench','vendor','bin','plant'],['cart','cart','cart','cone'],['rack','shelf','carton','pram'],['stool','table','chair','bin'],['sofa','bench','plant','arcade']],
  night:[['car','cone','hydrant','bin'],['bench','plant','bin'],['pallet','barrel','carton','dolly'],['pram','car','chair','hydrant'],['car','car','bin','hydrant'],['cart','vendor','bench','cone']],
}
function findPosition(b:Build,radius:number,tries=22){
  const {style:s}=b
  for(let j=0;j<tries;j++){
    const x=s.range(-9.3,9.3),z=s.range(-9.3,9.3)
    if(Math.max(Math.abs(x),Math.abs(z))+radius<10.222&&available(b,x,z,radius))return {x,z}
  }
}
function furnished(b:Build){
  const {r,style:s,district}=b
  const collection=s.pick(props[district])
  // Pools retain long empty sightlines. More densely used sections have
  // clusters around an aisle plus independent abandoned objects.
  const count=district==='pool'?s.int(4):district==='yellow'?s.int(8):district==='office'?10+s.int(11):6+s.int(10)
  const spacing=s.range(.092,.439)
  for(let i=0;i<count;i++){
    let kind=s.pick(collection)
    if(kind==='phone')kind='desk'
    const [w,h,d]=dims[kind],work=kind==='desk'
    const reach=work?1.617:Math.hypot(w,d)*.5+spacing
    const found=findPosition(b,reach)
    if(!found)continue
    const {x,z}=found,yaw=s.int(4)*Q+(s()<.47?s.range(-.131,.131):0)
    if(work){workstation(r,x,z,yaw);continue}
    prop(r,kind,x,z,yaw)
    const t=local(x,z,yaw)
    if(kind==='table'){
      if(s()<.6)r.model('crt',...t(-.17,h,.018),yaw+s.range(-.26,.26))
      if(s()<.58)r.model('phone',...t(.362,h,-.074),yaw)
      r.model('mug',...t(.266,h,.212),s()*TAU)
    }
    if(kind==='pallet')for(let k=0;k<2;k++)prop(r,'carton',t(.29*(k?1:-1),0,.08)[0],t(.29*(k?1:-1),0,.08)[2],yaw,h)
    if(kind==='carton'&&s()<.36)prop(r,'carton',x,z,yaw+.11,h)
    if(kind==='lamp')r.area([x,1.22,z],[.371,0,0],[0,0,.344],0xffc280,16.11,false)
    if(kind==='arcade'||kind==='vendor')r.area(t(0,1.44,d*.5+.09),rot([w*.62,0,0],yaw),[0,.386,0],0x6fc8dc,3.37,false)
  }
  if(district==='pool'&&r.spec.water&&r.spec.water>0){
    for(let j=0;j<1+s.int(5);j++){
      const p=findPosition(b,.926)
      if(p){r.floats.push(place(p.x,p.z,r.spec.water+.058,s()*TAU));b.protected.push({...p,r:.87})}
    }
  }
}

// Infrequent impossible arrangements. Keep enough space that the player can
// walk around the entire object and inspect how it was assembled.
function installation(b:Build){
  const {style:s,r}=b
  const n=(b.index+Math.floor(b.index/32))%17
  if(n>6)return
  const p=findPosition(b,n>=3?2.633:1.681,60)
  if(!p)return
  const {x,z}=p
  b.protected.push({x,z,r:n>=3?2.47:1.41})
  if(n===0){
    chairStack(r,x,z,Math.min(26,Math.ceil(r.h*3.62)),r.h)
  }else if(n===1){
    const kind=s.pick(['television','telephone','cartons'])
    if(kind==='cartons'){
      for(let j=0;j<Math.floor(r.h/.392);j++)prop(r,'carton',x+.183*Math.cos(j),z+.183*Math.sin(j),j*.391,j*.392)
    }else{
      const shape=kind==='television'?'crt':'phone',h=shape==='crt'?.466:.161
      const amount=Math.floor((r.h-.29)/h)
      for(let j=0;j<amount;j++){
        const angle=j*1.149
        r.model(shape,x+.162*Math.sin(angle),j*h,z+.162*Math.cos(angle),angle)
      }
      r.block(x,z,.761,.761)
      r.shade(x,z,.953,.871,.78)
      r.wire([x,r.h-.05,z],[x-.783,.043,z+.38],.45,.014)
    }
  }else if(n===2){
    const kind=s.pick(['chair','pram','officechair','piano','bed'])
    const [,height]=dims[kind]
    const y=r.h-.12
    r.model(kind,x,y,z,s()*TAU,13,[1,1,1],Math.PI)
    r.shade(x,z,1.51,1.441,.197)
    for(const i of [-1,1])r.wire([x+i*.303,y-.08,z],[x+i*.392,y-height+.18,z-.238],.28)
    if(y-height<1.86)r.block(x,z,1.42,1.261,y-height,r.h)
  }else{
    const kind=['chair','officechair','cone','stool'][n-3]
    const total=s.pick([6,8,9,12]),dist=s.range(1.42,2.02)
    for(let j=0;j<total;j++){
      const angle=(j+.5)*TAU/total
      if(!j||j===1&&total>8)continue
      prop(r,kind,x+dist*Math.sin(angle),z+dist*Math.cos(angle),angle+Math.PI)
    }
    if(s()<.52){r.model('phone',x,.012,z,s()*TAU);r.radios.push(place(x,z,.092))}
    else prop(r,s.pick(['plant','pram','bin','lamp']),x,z)
  }
}

function services(b:Build){
  const {district,r,style:s}=b
  if(district==='pipes'||district==='garage'){
    const n=district==='pipes'?s.pick([3,4,5]):s.pick([1,2])
    const yaw=s.pick([0,Q])
    for(let i=0;i<n;i++){
      const z=(i+.5)*18/n-9+s.range(-.86,.86)
      const t=local(0,0,yaw),y=Math.max(2.387,r.h-s.range(.4,1.14))
      if(district==='garage')r.box(...t(0,r.h-.27,z),23.641,.532,.672,concrete,yaw,true,true)
      const m=s.pick([steelPipe,b.trim,tarnish])
      for(let j=0;j<1+s.int(3);j++){
        const offset=z+j*.341
        pipe(r,t(-11.81,y,offset),t(11.81,y,offset),j===0?.132:.079,j===0?m:chrome,6)
      }
      for(let j=-2;j<=2;j++){
        r.box(...t(j*4.95,(r.h+y)*.5,z+.289),.061,r.h-y+.36,.046,dark,yaw)
        r.box(...t(j*4.95,y-.174,z+.274),.091,.047,1.098,dark,yaw)
      }
      if(s()<.291){
        const [x,,zz]=t(s.range(-8.9,8.9),0,z)
        r.leaks.push(place(x,zz,y-.123))
      }
      if(district==='garage'&&!b.skipFloor){
        for(let j=-2;j<=2;j++)r.box(...t(j*4.68,.003,z+.087),.103,.006,4.74,s()<.66?cream:gold,yaw)
        for(const side of [-1,1])r.box(...t(0,.0031,z+side*2.31),23.69,.0061,.072,cream,yaw)
      }
    }
  }else if(district==='night'){
    for(let i=0;i<5+s.int(3);i++){
      const p=findPosition(b,.493)
      if(!p)continue
      const {x,z}=p
      if(r.h>6.8&&s()<.47&&available(b,x,z,1.21,1,6.5)){
        r.model('tree',x,0,z,s()*TAU,s.int(64),[.63,.75,.63])
        r.block(x,z,.48,.48)
        r.shade(x,z,1.45,1.481,.628)
        r.scatter(x,z,1.26,128)
      }else streetlamp(r,x,z,s.int(4)*Q,s()<.94)
    }
    for(let j=0;j<4;j++){
      const x=s.range(-8.19,8.19),z=s.range(-9.32,9.32)
      for(let i=0;i<3;i++)r.wire([x+i*.216,6.132,-11.81],[z+i*.216,5.361,11.81],1.387,.013)
    }
  }else if(district==='arcade'||district==='hotel'){
    if(!b.skipFloor){
      for(const s of [-1,1]){
        r.box(s*10.817,.003,0,.103,.006,23.72,b.trim)
        r.box(0,.003,10.817*s,21.63,.006,.103,b.trim)
      }
    }
  }
}

function lighting(b:Build){
  const {r,style:s,district}=b
  const outside=district==='night'
  const roof=district==='pool'&&s()<.817||district==='arcade'&&s()<.476||district==='office'&&s()<.095||district==='garage'&&s()<.114||district==='hotel'&&s()<.153
  if(roof){
    if(!r.spec.sun){
      r.spec.sun=[s.range(-.712,.62),s.range(.62,.99),s.range(-.62,.554)]
      r.spec.sky=[.645,.773,.921];r.spec.daylight=[4.417,3.698,2.683]
    }
    const mosaic=(district==='hotel'||district==='pool')&&s()<.183
    const w=s.range(4.373,11.276),d=mosaic?w:s.range(5.11,15.415)
    skylight(r,s.range(-3.183,3.183),s.range(-2.57,2.57),w,d,r.spec.top,mosaic?brass:steelPipe,s.range(1.25,2.27),mosaic)
  }else if(outside){
    r.ground(0,0,24,24,light(0x48526e,.447,STYLE.sky),r.h,true,false,false)
    return
  }else{
    r.ground(0,0,24,24,r.spec.top,r.h,true)
    if(district==='pool'){
      r.spec.sky=[.07,.116,.16]
      r.spec.sun=undefined;r.spec.daylight=undefined
    }
  }
  const palette:Record<District,number[]>={
    yellow:[0xfff4c7,0xffecc0,0xfff1c2,0xfffce1,0xfff9cd],
    office:[0xc7e6f6,0xdffcf0,0xe8f9fd,0xeaffea],garage:[0xffbd7f,0xe5fbf2,0x91c9ff],
    hotel:[0xffc68c,0xffb96c,0xffdc9f],pool:[0xa6f9ff,0x9cd3f8,0xe6faf6,0xb8f3f9],
    pipes:[0xd1eeff,0xffb668,0xfc8362,0x93e4e2],arcade:[0xffd79a,0xe5f9ff,0xd3f1ec,0xffa9af],night:[0xffab52],
  }
  const hue=s.pick(palette[district]),angle=s.int(2)*Q
  const density=district==='yellow'||district==='office'?s.pick([4,5,6]):s.pick([4,4,5])
  const cut=s.pick([.04,.081,.12,.189,.263,.393])
  const spacing=24/density
  const y=r.h-.056
  const suspended=district==='garage'||district==='pipes'||district==='pool'&&!roof
  const moody=s()<.144
  for(let i=0;i<density;i++)for(let j=0;j<density;j++){
    const x=(i+.5)*spacing-12,z=(j+.5)*spacing-12
    if(!available(b,x,z,.613,r.h-.21,r.h))continue
    if(roof&&Math.max(Math.abs(x),Math.abs(z))<8.5)continue
    if(s()<cut||moody&&i>density/2&&s()<.54){
      if(district==='yellow'||district==='office'){
        if(s()<.31)vent(r,x,z)
        else r.lamp(x,z,.021,0xbeae97)
      }
      continue
    }
    const power=s.range(.79,1.22)*(spacing/4.8)**2*(moody?.73:1)
    if(district==='hotel'&&r.h>3.641&&s()<.36)chandelier(r,x,z,r.h-s.range(.78,1.29),s.range(.65,1.36))
    else if(suspended){
      const yy=Math.max(2.42,r.h-s.range(.573,1.834))
      fixture(r,x,z,yy,hue,power*(district==='garage'?41:35.6),angle)
    }else if(district==='hotel'){
      r.lamp(x,z,power*26,hue,y-.127,angle,.621,.621)
      r.box(x,y-.048,z,.713,.137,.713,b.trim,angle)
    }else r.lamp(x,z,power*(district==='yellow'?18.8:16.21),s()<.1?0xd9eeed:hue,y,angle)
  }
}

export function dress(b:Build){
  const {r,district,style:s}=b
  r.rim(3,Math.min(r.h,s.pick([2.264,2.431,2.538,2.659,2.8])))
  if(!b.skipFloor)r.ground(0,0,24,24)
  if(district==='pool'&&r.spec.water!==undefined){
    const pit=r.pits[0]
    const x=pit?.x??0,z=pit?.z??0,w=pit?.w??23.994,d=pit?.d??23.994
    r.ground(x,z,w,d,material(0x699ea5,'tile',1,.079,.085,STYLE.water),r.spec.water,false,true,false)
    if(s()<.193)r.worn=true
  }
  objective(b)
  const facades=b.runs.slice()
  // Also furnish the fixed jambs of the perimeter. Keep door approaches clear.
  for(let side=0;side<4;side++)for(const v of [-3.946,3.946]){
    const [x,,z]=local(0,0,side*Q)(v,0,-11.87)
    if(s()<.536)facades.push({x,z,a:side*Q,w:3.338,d:.259,h:r.h})
  }
  for(const face of facades){
    const chance=district==='yellow'?.519:district==='night'?.9:.752
    if(s()<chance)pattern(b,face,1)
    if(Math.max(Math.abs(face.x),Math.abs(face.z))<10.61&&s()<chance*.761)pattern(b,face,-1)
  }
  services(b)
  lighting(b)
  installation(b)
  furnished(b)
  if(district==='yellow'||district==='office'){
    sockets(r)
    if(s()<.52){
      const clear=findPosition(b,.92)
      if(clear)droppedPanel(r,clear.x,clear.z)
    }
  }
  if(district==='pool'||district==='garage'||district==='pipes')for(let i=0;i<4;i++){
    const p=findPosition(b,.31)
    if(p)drain(r,p.x,p.z,s.range(.467,.932))
  }
  for(let i=0;i<2+s.int(5);i++){
    const p=findPosition(b,.03)
    if(p)r.scatter(p.x,p.z,s.range(.69,2.582),s.int(168)+39,s()<.4?1:0)
  }
  return r
}
