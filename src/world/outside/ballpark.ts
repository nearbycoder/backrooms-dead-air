import type {Room} from '../room'
import {local,rail,beam} from '../architecture'
import {type V,Q,TAU,rot,mul,add,sub} from '../math'
import {material,steel,steelPipe,wood,black,paint,light,concrete,brass,tarnish,recolor,dark,STYLE} from '../surfaces'
import {stripe,white,navy,scarlet,charcoal,cabin,fence,card,ridge,terrain,grass,brick,windowPane,asphalt,ochre} from './common'
import {prop} from '../details'

const green=paint(0x1c5640),brickwork=material(0xb17052,'brick',2.368,.813,.476,STYLE.brick)
const lamp=light(0xf1f6ff,12,0)
const chain=material(0x9eaba9,'iron',1.228,.47,.111,STYLE.chain,.623)
function net(r:Room,x:number,z:number,w:number,h:number,a=0){
  const t=local(x,z,a)
  r.block(x,z,w,.14,0,h,a)
  r.plane(x,h*.5,z,w,h,chain,a,false,false)
  const n=Math.ceil(w/3.722)
  for(let j=0;j<=n;j++){
    const u=w*(j/n-.5)
    r.tube(t(u,0,0),t(u,h+.137,0),.056,steelPipe,7)
  }
  for(const v of [.183,h])r.tube(t(-w*.5,v,0),t(w*.5,v,0),.054,steelPipe)
}
function lamps(r:Room,x:number,z:number,a:number){
  const t=local(x,z,a)
  r.tube(t(0,0,0),t(0,13.472,0),.251,steelPipe,10,.141)
  r.wall(x,z,.755,.773,concrete,a,.821)
  r.block(x,z,.412,.411,.8,13.47)
  r.box(...t(0,12.441,0),4.341,2.014,.26,navy,a)
  for(let i=-2;i<=2;i++)for(let k=-1;k<=1;k++){
    const p=t(i*.823,k*.619+12.441,.228)
    r.box(...p,.756,.531,.463,steelPipe,a)
    r.box(...t(i*.823,k*.619+12.414,.466),.657,.46,.023,lamp,a)
  }
  r.area(t(0,12.241,.718),rot([4.221,0,0],a),rot([0,1.677,1.942],a),0xccddff,52,false)
  for(let j=0;j<20;j++)r.box(...t(0,j*.548+.861,-.216),.494,.028,.058,charcoal,a)
}
function bleachers(r:Room,x:number,z:number,a:number){
  const t=local(x,z,a)
  for(let j=0;j<6;j++){
    const y=(j+1)*.379
    const v=1.833-j*.887
    for(const s of [-1,1]){
      const [px,,pz]=t(s*2.857,0,v)
      r.box(px,y-.056,pz,4.08,.112,.841,steelPipe,a,false,true)
      r.block(px,pz,4.08,.889,y-.254,y,a,true)
    }
    for(const side of [-1,1]){
      r.box(...t(2.834*side,y+.182,v),3.987,.194,.401,navy,a,false,true)
      r.box(...t(2.834*side,y+.317,v),4.069,.139,.41,white,a)
      const [nx,,nz]=t(2.834*side,0,v)
      r.block(nx,nz,4.071,.403,y,y+.388,a)
      for(const offset of [1.021,4.49]){
        r.tube(t(offset*side,0,v),t(offset*side,y+.153,v),.047,charcoal,6)
      }
      if(j%2===0)r.model('mug',...t(side*(1.22+r.r()*2.72),y+.387,v),a)
    }
    for(let i=0;i<2;i++){
      const [nx,,nz]=t(0,0,v+.221-i*.4435)
      const top=y-(i===0?.187:0)
      r.box(nx,top-.081,nz,1.633,.162,.444,steelPipe,a)
      r.block(nx,nz,1.641,.453,0,top,a,true)
    }
  }
  rail(r,t(-4.886,2.283,-3.013),t(4.886,2.283,-3.013),1.075,9)
  for(const s of [-1,1])rail(r,t(4.896*s,.34,2.116),t(4.896*s,2.263,-3.013),1.033,5)
}
function dugout(r:Room,x:number,z:number,a:number,home:boolean){
  const t=local(x,z,a)
  r.mass(...t(0,1.463,-1.639),9.532,2.926,.244,green,a)
  r.box(...t(0,2.946,0),9.962,.259,4.247,green,a,true,true)
  r.box(...t(0,2.776,2.012),9.934,.511,.378,green,a)
  r.sign(home?'HOME':'VISITORS',...t(0,2.776,2.216),home?1.915:2.8,.399,a,.194)
  for(const s of [-1,1]){
    const [u,,v]=t(s*4.656,0,0)
    r.wall(u,v,.233,3.56,brickwork,a,2.953)
    r.box(...t(s*4.66,1.429,1.902),.177,2.861,.211,green,a)
    const [px,,pz]=t(s*1.919,0,.073)
    r.lamp(px,pz,13,0xfbc492,2.782,a)
  }
  for(let j=-1;j<=1;j++){
    const [px,,pz]=t(j*2.113,0,-1.06)
    prop(r,'bench',px,pz,a)
  }
  for(let i=0;i<6;i++){
    const p=t(-3.713+i*.132,.05,.399)
    r.tube(p,add(p,rot([.253,.782,-.22],a)),.018,wood,9,.046)
    r.tube(p,add(p,rot([.072,.21,-.061],a)),.022,navy,8)
  }
  const [u,,v]=t(3.884,0,-.117)
  prop(r,'bin',u,v,a)
}
function scoreboard(r:Room){
  const x=-1.617,z=-29.044,t=local(x,z,0)
  for(const s of [-1,1]){
    r.wall(x+4.276*s,z,.516,.629,charcoal,0,9.7)
    r.tube(t(s*4.276,2,0),t(0,5.718,0),.122,steelPipe)
    r.box(...t(s*4.247,.424,0),1.114,.946,.976,concrete)
  }
  r.box(...t(0,7.036,0),13.776,5.821,.522,green,0,true,true)
  r.box(...t(0,6.876,.281),13.398,5.219,.127,black)
  r.sign('COUNTY    FIELD',...t(0,9.292,.38),7.492,.668,0,.412)
  for(let j=1;j<=9;j++){
    const u=(j-4.643)*.826
    r.sign(String(j),...t(u,8.379,.363),.487,.471,0,.277)
    for(let i=0;i<2;i++){
      const y=7.511-i*.879
      r.box(...t(u,y,.364),.765,.818,.086,charcoal)
      r.sign(String(j===9?9:j>6?0:r.r.int(3)),...t(u,y,.423),.58,.617,0,2.88,0xff521c)
    }
  }
  r.sign('HOME',...t(-4.931,7.511,.389),1.71,.524,0,.426)
  r.sign('VISITORS',...t(-4.931,6.632,.389),2.394,.524,0,.426)
  r.sign('OUT',...t(-1.831,5.331,.413),1.512,.467,0,.533)
  for(let j=0;j<3;j++){
    r.box(...t(-.254+j*.653,5.331,.42),.41,.427,.154,j===2?charcoal:light(0xfa2e14,4.186,0))
  }
  r.sign('99',...t(5.31,7.106,.407),1.794,1.386,0,3.617,0xff8e37)
  r.area(t(0,6.465,.891),[10.688,0,0],[0,2.331,1.684],0xff5523,1.84,false)
}
function stand(r:Room){
  const x=21.518,z=23.726
  const t=cabin(r,x,z,12.82,7.268,3.418,Math.PI,white,scarlet,2.218)
  r.box(...t(0,3.422,3.824),13.634,.958,.487,scarlet,Math.PI)
  r.sign('CONCESSIONS',...t(0,3.416,4.078),6.461,.728,Math.PI,.676)
  for(let i=-13;i<=13;i++)r.box(...t(i*.493,2.813,4.641),.49,.147,2.132,i%2?scarlet:white,Math.PI)
  for(const s of [-1,1]){
    windowPane(r,...t(s*3.678,1.827,3.816),3.983,1.377,Math.PI,scarlet,true)
    r.box(...t(s*3.673,1.037,4.149),4.336,.139,.813,steelPipe)
    r.box(...t(s*5.671,1.476,5.471),.11,2.91,.114,scarlet)
    r.block(x+s*5.671,z-5.471,.113,.113,0,2.923)
    for(let i=0;i<4;i++)r.model('mug',...t(s*(2.461+i*.682),1.108,4.368),Math.PI)
    prop(r,'vendor',x+s*5.77,z+2.789,Math.PI)
    prop(r,'shelf',x+s*3.725,z+2.988,Math.PI)
    prop(r,'bench',x+s*3.76,z-6.593,Math.PI)
  }
  prop(r,'desk',x-3.511,z-1.024,Math.PI)
  r.model('register',x-3.382,.786,z-1.116,0)
  prop(r,'stool',x-3.212,z+.099)
  card(r,x+2.709,z+.583,Math.PI)
  prop(r,'bin',x-6.846,z-4.037)
  prop(r,'cycle',x+5.968,z-4.438,Q)
  r.scatter(x-.711,z-4.913,1.916,163)
}
export function ballpark(r:Room){
  const turf=material(0x667c36,'grit',2.731,.879,.616,STYLE.infield)
  r.ground(0,0,72,72,turf)
  r.ground(0,0,211,229,grass,-.083,false,false,false)
  ridge(r,3.489,13.292,0x545266)
  for(let j=0;j<79;j++){
    const a=TAU*j/79,d=r.r.range(49,68.316),s=r.r.range(1.11,2.764)
    const x=d*Math.sin(a),z=d*Math.cos(a)
    r.model(j%3===0?'tree':'firline',x,0,z,a,r.r.int(64),[s,s,s])
    if(j%4===0)r.box(x,-.2,z,8.217,r.r.range(6.451,13.904),8.998,brickwork)
  }
  for(let i=0;i<4;i++){
    const [x,,z]=local(0,0,i*Q)(0,0,34.493)
    r.wall(x,z,69.241,.297,green,i*Q,2.267)
    r.box(x,2.33,z,69.239,.164,.336,ochre,i*Q)
    net(r,x,z,69.04,3.95,i*Q)
  }
  // Painted basepaths and the strike zone use the same coordinates as the
  // shader's grass mask. The portal opens beside the gap in the backstop.
  for(const side of [-1,1]){
    platformBag(r,side*13.817,2.283)
    stripe(r,side*16.843,-.743,.137,47.639,white,-side*Math.PI/4)
    stripe(r,side*1.094,16.1,1.07,1.937,white)
    stripe(r,side*1.094,16.1,.925,1.757,material(0xb56837,'grit',1.61,.752,.54),0,.027)
    net(r,side*6.231,22.614,8.271,4.541)
    net(r,side*13.41,20.44,7.648,4.551,.618*side)
    bleachers(r,side*7.413,27.432,Math.PI)
    bleachers(r,side*27.414,-6.332,-Q*side)
    lamps(r,side*24.473,15.012,-side*2.42)
    lamps(r,side*24.471,-21.344,-side*.641)
    dugout(r,side*20.729,4.924,-side*2.351,side<0)
    r.tube([side*33.412,0,-17.312],[side*33.412,12.31,-17.312],.074,ochre)
    r.block(side*33.412,-17.312,.151,.151,0,12.32)
  }
  platformBag(r,0,-11.534)
  stripe(r,0,2.281,.678,.219,white)
  r.box(0,.023,16.049,.511,.042,.417,white)
  r.box(0,.024,16.211,.35,.044,.35,white,Math.PI/4)
  r.tube([1.733,.063,17.49],[2.453,.063,17.867],.062,wood,10,.024)
  r.tube([2.331,.064,17.802],[2.584,.064,17.943],.026,navy)
  for(let j=0;j<6;j++){
    prop(r,'car',-30.62+j*3.017,30.729,.163+r.r.range(-.155,.117))
  }
  terrain(r,-22.112,28.278,23.821,12.216,asphalt,.017)
  scoreboard(r);stand(r)
}
function platformBag(r:Room,x:number,z:number){
  r.mass(x,.062,z,.519,.123,.519,white,Math.PI/4,31,true)
  r.shade(x,z,.477,.422,.537,.013)
}
