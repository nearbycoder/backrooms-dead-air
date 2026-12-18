import {Room,place,aperture} from './room'
import {profiles} from './profiles'
import {Q,TAU,rot,add,type V} from './math'
import {paint,steel,material,light,timber,concrete,steelPipe,black,dark,plaster,STYLE,stone,brass,wood,recolor,ivory,marble,tarnish,wet,cloth,leather,type Finish} from './surfaces'
import {prop,landing,payphone,tapeTable,drain,chairStack,sockets,vent,droppedPanel,fluorescents} from './details'
import {arch,colonnade,skylight,local,rail,windowBank,stepsWithRails,beam,fixture} from './architecture'
export const arcadeIDs=['concourse','quarters','foodcourt','lockin','vacant','palm','latefee','atrium','clearance','fountain','pastel','matinee','concierge','closing','wash','midway']
export const nightIDs=['avenue','orchard','stop','heights','surplus','lantern','blacktop','row','asleep','bus','roadwork','signal','repeater','kitchen','porch','exit']
const teal=paint(0x326769),salmon=paint(0xcc675c),cream=paint(0xd1c7a5),offblack=paint(0x171a22)
export const shops=['PENNY ARCADE','FOTO  1 HOUR','WEST COURT','SALON   44','REWIND','SUN PALMS','CINEMA   III','ICE CREAM','SHOES','VACANCY','AFTER HOURS','RECORDS','WASH   &   DRY','MOTEL','OPEN   24 H','LUGGAGE']
function shutter(r:Room,x:number,z:number,w:number,a:number,id:number,kind=0){
  const t=local(x,z,a)
  const hue=[0xfe9e8d,0x94efe9,0xffce88,0xff98c2][id%4]
  const neon=light(hue,2.66,0)
  const wall=kind===1?offblack:r.spec.wall
  r.wall(x,z,w,.257,wall,a)
  for(const s of [-1,1]){
    r.mass(...t(s*(w*.5-.146),1.737,.128),.307,3.482,.636,recolor(marble,0x9da49a),a)
    r.box(...t(s*(w*.5-.142),1.68,.46),.028,2.653,.068,neon,a)
  }
  r.box(...t(0,2.976,.249),w-.19,.719,.478,kind===1?teal:offblack,a,false,true)
  r.sign(shops[id%shops.length],...t(0,2.97,.508),w*.76,.439,a,1.25,hue)
  r.box(...t(0,2.626,.498),w-.252,.036,.073,neon,a)
  r.area(t(0,2.526,.444),rot([w-.37,0,0],a),rot([0,0,.238],a),hue,7.63,false)
  if(kind!==2){
    r.box(...t(0,1.29,.155),w-.48,2.554,.062,steel(0x53535d,.537),a)
    for(let j=0;j<28;j++)r.box(...t(0,.088+.09*j,.202),w-.492,.028,.062,steel(0x8e8c88,.455),a)
    r.box(...t(0,.084,.22),.129,.152,.08,brass,a)
  }
  if(kind===2)for(let j=-1;j<=1;j++){
    const [px,,pz]=t(j*1.046,0,.791)
    prop(r,'arcade',px,pz,a)
  }
}
function machineBank(r:Room,n:number){
  const hue=n===1?0xd6589b:n===14?0x90d9ff:0x8885ff
  r.spec.tint=hue;r.spec.h=3.95
  r.spec.top=paint(0x19182a);r.spec.wall=paint(0x2d2638)
  r.spec.floor=n===14?wet(ivory,.7):material(0x55436b,'carpet',2.89,.86,.52,STYLE.music)
  r.slab();r.rim()
  for(const side of [-1,1]){
    const x=side*5.973
    for(let i=-1;i<=1;i++){
      const z=i*6.542
      shutter(r,x,z,4.87,-side*Q,n===14?12:0,n===14?0:2)
      if(n===14)for(let j=-2;j<=2;j++){
        prop(r,'washer',x-side*.976,z+j*.824,-side*Q)
        r.model('washer',x-side*.976,1.019,z+j*.824,-side*Q)
      }
      prop(r,i===0?'bin':'bench',side*2.59,z+.018,-side*Q)
      if(n===14)prop(r,'cart',side*8.472,z+1.76,1.583)
    }
    r.box(x*.59,r.h-.092,0,.117,.145,19,light(hue,4.1,0))
    r.area([x*.59,r.h-.19,0],[.205,0,0],[0,0,18.94],hue,7.94,false)
    for(let j=-1;j<=1;j++)r.lamp(8.97*side,j*7.41,17,0x73c5ec)
  }
  if(n===14)tapeTable(r,0,-4.436)
  else if(n===15)chairStack(r,0,-1.03,22,r.h)
  else payphone(r,0,-6.058)
}
function escalator(r:Room){
  r.mass(0,1.321,-6.08,5.91,2.642,3.735,marble,0,31,true)
  for(const s of [-1,1]){
    const x=s*1.116,z=1.821
    stepsWithRails(r,x,z,1.826,17,2.642,6.034,steel(0x515158),0,0,false)
    for(const off of [-.925,.925]){
      const from:V=[x+off,.453,z+.02],to:V=[x+off,3.088,z-6.03]
      beam(r,from,to,.932,.1,steel(0x38595d,.277))
      beam(r,add(from,[0,.516,0]),add(to,[0,.516,0]),.093,.143,dark)
      beam(r,add(from,[0,-.19,0]),add(to,[0,-.19,0]),.037,.124,light(0x83fefa,1.54,0))
      r.block(x+off,z-3.017,.126,6.053,0,3.63)
    }
  }
  // There is one high landing, a mirror pair of flights and a door that faces a wall.
  const t=local(0,-7.48,0)
  landing(r,0,-7.463,0)
  const last=r.lifts.at(-1)!
  last.y+=2.642
  for(const f of r.rects)if(Math.abs(f.p[2]+7.463)<.3&&Math.abs(f.p[0])<1.35&&f.p[1]<=2.641)f.p[1]+=2.642
  const b=r.solids.at(-1)!;b.bottom+=2.642;b.top+=2.642
  for(const s of [-1,1])rail(r,[s*2.851,2.642,-4.351],[s*2.851,2.642,-7.881],.917,4)
}
function fountain(r:Room,n:number){
  const m=recolor(ivory,n%2?0x739890:0xbe8d8a)
  r.mass(0,.145,0,5.428,.29,5.428,m)
  r.ground(0,0,5.282,5.282,material(0x477d89,'tile',1,.059,.02,STYLE.water),.39,false,true,false)
  r.spec.water=.39
  for(let i=0;i<4;i++){
    const a=i*Q,t=local(0,0,a)
    r.box(...t(0,.34,2.612),5.524,.468,.317,m,a)
    r.box(...t(0,.578,2.612),5.58,.089,.416,marble,a)
    r.box(...t(0,.51,2.771),5.49,.031,.028,light(0xb8ffff,1.69,0),a)
    for(let j=-1;j<=1;j++){
      const [x,,z]=t(j*1.31,0,1.834)
      r.leaks.push(place(x,z,2.43))
    }
  }
  if(n===9){
    for(let j=0;j<4;j++)r.model('sofa',0,.41+j*.693,0,j*Q)
  }else{
    r.tube([0,.21,0],[0,3.57,0],.294,marble,18)
    for(let j=0;j<3;j++)r.tube([0,1.243+j,0],[0,1.53+j,0],.844-j*.176,marble,21,1.32-j*.189)
  }
}
export function mall(id:string){
  const n=arcadeIDs.indexOf(id),r=new Room(id,{...profiles.arcade}),a=r.r
  if([1,14,15].includes(n)){machineBank(r,n);return r}
  if(n%3!==0||n===0){
    r.spec.h=7.547;r.spec.sun=[.472,.77,.357]
    r.spec.daylight=n%4===0?[4.84,2.871,1.691]:[2.47,2.81,3.17]
    r.ground(0,0,24,24)
    skylight(r,0,0,7.287,16.41,recolor(plaster,0xb98374),teal,2.17)
  }else{
    r.slab();r.spec.sky=[.055,.042,.08]
    for(let j=-2;j<=2;j++)r.lamp(0,j*4.18,28,0xfce8cc)
  }
  r.rim(3,2.955)
  for(const s of [-1,1]){
    const x=7.664*s
    for(let i=-1;i<=1;i++){
      const z=i*6.918
      shutter(r,x,z,5.11,-s*Q,(n+i+6+(s===1?4:0))%16,n===8?1:0)
      if(n===11)r.sign('poster'+(i+2),x-.242*s,1.426,z,1.227,1.844,-s*Q,.243)
      if(n===5||n===10||i!==0)prop(r,'plant',s*5.274,z-1.62,.7,0,i+4,1.614)
      if(n===6&&s===-1)prop(r,'rack',s*4.98,z+.221,-s*Q)
      r.area([9.672*s,3.07,z],[.754,0,0],[0,0,2.122],0x9fccf1,5.226,false)
    }
    for(const z of [-9.897,-3.461,3.461,9.897]){
      r.wall(s*4.414,z,.742,.742,recolor(marble,n%3===0?0xb09186:0x819b92))
      for(const y of [.12,.317,3.061,3.21])r.box(s*4.414,y,z,.802,.084,.802,teal)
      r.box(s*4.414,3.126,z,.82,.051,.821,light(0xffc294,1.626,0))
    }
    r.box(s*4.512,3.64,0,1.176,.794,24,salmon,0,true,true)
    r.box(s*4.014,3.416,0,.291,.073,24,light(n%2?0x9bffe7:0xffb0d4,2.116,0))
    r.box(s*3.106,.009,0,.341,.016,23.991,recolor(marble,0x627c77))
    r.box(s*2.79,.009,0,.111,.016,23.991,recolor(marble,0xc18078))
  }
  if(n===0||n===7||n===12){
    escalator(r)
    prop(r,'bench',-1.61,5.68,.03)
    prop(r,'bin',-2.924,5.61)
    tapeTable(r,1.716,5.766,-.435)
  }else if(n===3||n===9||n===5){
    fountain(r,n)
    for(const s of [-1,1])prop(r,'bench',.07,5.744*s,s>0?Math.PI:0)
  }else if(n===2||n===4||n===8){
    for(const s of [-1,1])for(let i=-2;i<=2;i++){
      const x=s*1.62,z=i*3.867
      prop(r,'table',x,z,0,0,i*4+12)
      prop(r,'chair',x,z+.834,Math.PI)
      prop(r,'chair',x,z-.831)
      if(n===2)r.model('mug',x+.14,.744,z,-.63)
      if(n===8)r.model('register',x,.743,z,s>0?-Q:Q,i+3)
    }
  }else if(n===11||n===6) {
    for(let i=-2;i<=2;i++)prop(r,'rack',.04,i*3.883,i*.31)
    tapeTable(r,2.348,-4.467)
  }else payphone(r,.431,-.376,.316)
  r.scatter(3.41,2.05,1.6,109,1)
  return r
}
export function streetlamp(r:Room,x:number,z:number,a=0,on=true){
  const t=local(x,z,a)
  r.tube(t(0,0,0),t(0,4.87,0),.097,steelPipe,10,.056)
  r.tube(t(0,0,0),t(0,.58,0),.176,dark,8,.123)
  r.tube(t(0,4.63,0),t(0,5.114,.83),.052,steelPipe)
  r.tube(t(0,5.114,.83),t(0,5.121,1.314),.05,steelPipe)
  r.box(...t(0,5.11,1.44),.52,.132,.91,steel(0x62656a),a)
  if(on)r.lamp(t(0,0,1.44)[0],t(0,0,1.44)[2],89,0xffb258,5.012,a+Q,.816,.427)
  r.block(x,z,.217,.217)
}
export function house(r:Room,x:number,z:number,a:number,num:number,inside=false){
  const t=local(x,z,a),rng=r.r
  const hue=rng.pick([0x748081,0x706565,0x575e69,0x7e8476])
  const siding=material(hue,'wood',2.147,.668,.42,STYLE.plank)
  const roof=material(0x2e2832,'road',2.61,.76,.59)
  if(!inside)r.mass(...t(0,1.523,-1.513),5.89,3.046,3.026,siding,a)
  else{
    for(const s of [-1,1]){
      r.mass(...t(s*1.766,1.5,0),2.362,3,.14,siding,a)
      r.mass(...t(s*2.823,1.5,-1.572),.19,3,3.12,siding,a)
    }
    r.mass(...t(0,1.514,-3.045),5.76,3.028,.126,cream,a)
    r.box(...t(0,2.997,-1.508),5.72,.157,3.14,cream,a,false,true)
    const [tx,,tz]=t(.391,0,-2.34)
    tapeTable(r,tx,tz,a)
    const [px,,pz]=t(-1.45,0,-1.59)
    prop(r,'chair',px,pz,.832+a)
    r.area(t(0,2.731,-1.461),rot([.61,0,0],a),rot([0,0,.5],a),0xffe2ac,27)
  }
  for(const s of [-1,1]){
    const u=rot([3.21,-s*1.3,0],a)
    r.rect(t(s*1.605,3.574,-1.453),u,rot([0,0,-3.814],a),roof)
    for(const z of [.016,-3.041]){
      const gable=r.rect(t(s*1.468,3.292,z),rot([-2.94,0,0],a),[0,-.632,0],siding,false,false)
      gable.slope=1.219*s
    }
    const x=s*1.729
    const lit=rng()>.4
    r.box(...t(x,1.58,.046),1.495,1.3,.148,cream,a)
    r.box(...t(x,1.58,.124),1.331,1.166,.039,lit?light(0xffc676,1.79,0):steel(0x273452,.28),a)
    r.box(...t(x,1.58,.151),.059,1.152,.05,cream,a)
    r.box(...t(x,1.58,.151),1.379,.051,.052,cream,a)
    if(lit){
      r.area(t(x,1.58,.182),rot([1.284,0,0],a),[0,1.104,0],0xffbb7b,1.692,false)
      for(let j=0;j<5;j++)r.box(...t(x,2.12-j*.061,.161),1.362,.031,.027,cream,a)
    }
  }
  if(!inside){
    r.box(...t(0,1.098,.071),1.08,2.196,.171,cream,a)
    r.box(...t(0,1.057,.175),.968,2.114,.057,paint(0x602b25),a)
    r.box(...t(-.359,.997,.252),.073,.081,.061,brass,a)
  }
  r.sign(String(1100+num),...t(.723,1.517,.094),.298,.149,a,.28)
  r.box(...t(0,.073,.741),1.879,.146,1.514,concrete,a)
  const [px,,pz]=t(0,.073,.741)
  r.block(px,pz,1.879,1.514,0,.146,a,true)
  r.box(...t(0,2.544,.437),2.04,.081,1.013,offblack,a)
  r.area(t(0,2.47,.478),rot([.203,0,0],a),rot([0,0,.202],a),0xffc790,21.351)
}
export function night(id:string){
  const n=nightIDs.indexOf(id),r=new Room(id,{...profiles.night}),a=r.r
  r.slab();r.rim(3,2.653)
  const road=paint(0xf3c857)
  for(const s of [-1,1]){
    r.mass(s*5.18,.073,0,2.294,.146,24,stone,0,31,true)
    r.box(s*4.104,.136,0,.184,.063,24,concrete)
    r.box(s*3.654,.006,0,.136,.008,24,cream)
    for(const z of [-8.233,0,8.233])streetlamp(r,s*4.592,z,-s*Q,a()>.117)
    for(let j=-2;j<=2;j++){
      const z=j*4.752
      r.box(s*.119,.003,z,.076,.006,2.18,road)
      if(j%2){
        r.model('tree',s*6.124,0,z,a()*TAU)
        r.block(s*6.124,z,.428,.449)
        r.shade(s*6.124,z,1.455,1.356,.7,.155)
      }
    }
    if([0,3,4,5,7,8,12,13,14].includes(n)){
      for(let j=-1;j<=1;j++){
        const z=j*7.14
        house(r,7.711*s,z,-s*Q,n===12?0:(n*6+3*j+s),j===0&&(s===1||n===13)&&n%2===0)
      }
    }else{
      for(let j=-2;j<=2;j++){
        const z=j*4.24
        if(n===2||n===9){
          prop(r,'bench',s*5.39,z,-s*Q,.151)
          r.box(s*5.39,2.76,z,1.817,.197,2.634,teal,0,false,true)
          for(const t of [-1,1])r.tube([s*5.92,.146,z+t*1.08],[s*5.92,2.737,z+t*1.08],.051,steelPipe)
        }else if(n===1||n===15){
          prop(r,'plant',s*7.618,z,a()*TAU,0,a.int(64),2.94)
          r.model('tree',s*9.382,0,z,a()*TAU)
        }else if(n!==10){
          prop(r,'car',s*8.649,z,s*Q+a.range(-.046,.046))
        }
      }
    }
    for(const dx of [-.384,0,.31]){
      r.wire([5.51*s+dx,6.092,-11.91],[5.51*s+dx,6.067,-.28],.92,.011)
      r.wire([5.51*s+dx,6.067,-.28],[5.51*s+dx,6.083,11.91],.76,.013)
    }
    r.tube([s*5.51,.142,-.28],[s*5.51,6.34,-.28],.123,wood,10,.072)
    r.box(s*5.51,6.06,-.28,1.208,.121,.13,wood)
    r.block(s*5.51,-.28,.231,.231)
    prop(r,'hydrant',s*4.71,5.42,-Q,.147)
    r.area([s*7.71,7.3,0],[3.5,0,0],[0,0,20.45],0x7296ff,.729,false)
  }
  if(n===6||n===2)tapeTable(r,-2.842,-1.804,Q)
  if(n===9||n===15||n===11)payphone(r,-2.871,-.832,Q)
  if(n===5||n===7)landing(r,.06,-3.83,0)
  if(n===10){
    for(let i=-3;i<=3;i++){
      prop(r,'cone',i*1.061,-3.71+.377*i,.291)
      prop(r,'cone',i*1.061,4.64+.347*i,.611)
    }
    pipeTrench(r)
  }else if(n===12||n===13){
    for(let i=-2;i<=2;i++){
      prop(r,'table',1.425,i*3.45,0)
      prop(r,'chair',2.68,i*3.45,-Q)
      prop(r,'chair',.17,i*3.45,Q)
      r.model('phone',1.47,.749,i*3.45,0)
    }
  }else if(n===3||n===14||n===4||n===1)prop(r,'car',1.92,2.722,Math.PI+.092)
  else if(n===8)prop(r,'bed',.624,1.714,.42)
  for(let i=0;i<5;i++)r.scatter(a.range(-4.4,4.4),a.range(-9,9),1.79,144)
  return r
}
function pipeTrench(r:Room){
  for(let i=0;i<5;i++){
    const [x,z]=[i*.364,0]
    r.tube([x,.189,z-2.24],[x,.189,z+2.28],.184,tarnish,14)
  }
  r.block(.74,0,1.872,4.54,0,.384)
}
