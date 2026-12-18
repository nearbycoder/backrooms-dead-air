import type {Room} from '../room'
import {Q,TAU,add,rot,mul,type V} from '../math'
import {beam,local} from '../architecture'
import {brass,concrete,cloth,wood,steel,steelPipe,stone,recolor,material,light,paint,dark,timber,tarnish,black,STYLE} from '../surfaces'
import {prop} from '../details'
import {terrain,cabin,card,pine,fence,boundary,clump,woodgrain,boulder,grass,gable,white,ochre,windowPane,charcoal,scarlet} from './common'
import {firePit} from './landmarks'

const lamp=light(0xffae49,4.811,0),bark=timber(0x432f21)
function lantern(r:Room,x:number,y:number,z:number){
  r.tube([x,y,z],[x,y+.073,z],.103,scarlet,9)
  r.tube([x,y+.071,z],[x,y+.283,z],.087,lamp,10,.074)
  r.tube([x,y+.272,z],[x,y+.361,z],.135,black,10,.051)
  for(const side of [-1,1]){
    r.tube([x+side*.094,y,z],[x+side*.088,y+.32,z],.011,black,6)
    r.tube([x+side*.109,y+.257,z],[x,y+.451,z],.009,steelPipe,6)
  }
  r.area([x,y+.416,z],[.445,0,0],[0,0,.437],0xffa354,16.37,false)
}
function tent(r:Room,x:number,z:number,a:number,b:number){
  const t=local(x,z,a)
  const m=material(b,'fabric',.531,.943,.473)
  const w=2.428,h=2.734,d=2.601
  const end=material(b,'fabric',.713,.867,.261,0,0,0,.14)
  r.box(x,.039,z,w*2,.075,d*2,cloth(0x635c45),a,true,true)
  for(const s of [-1,1]){
    const roof=t(s*w*.5,h*.5,0)
    r.rect(roof,rot([-w*s,h,0],a),rot([0,0,2*d*s],a),m,true,true)
    const [px,,pz]=t(s*1.771,0,0)
    r.block(px,pz,1.326,d*2.01,0,h*.503,a)
    for(const side of [-1,1]){
      r.tube(t(0,h,d*side),t(s*w,0,d*side),.044,bark,6)
      const v=d*side,wid=side>0?.311:w/4
      for(let j=0;j<4;j++){
        const u=side>0?.993+wid*(j+.5):wid*(j+.5)
        const rise=h*(1.-u/w)
        r.box(...t(s*u,rise/2,v),wid+.047,rise,.051,end,a,false,true)
      }
      r.tube(t(0,h,v),t(s*3.228,.045,v+side*1.233),.012,white,5)
      r.tube(t(s*3.228,.003,v+side*1.233),t(s*3.228,.214,v+side*1.226),.036,steelPipe,7)
    }
    r.tube(t(s*1.094,0,d),t(s*.732,1.688,d),.081,m)
    const [u,,v]=t(s*.703,0,-.844)
    r.box(u,.131,v,.729,.109,2.81,cloth(s<0?0x647147:0x6b2c27),a)
    r.box(...t(s*.703,.256,-1.919),.656,.167,.419,cloth(0xa79b7a),a)
  }
  const [u,,v]=t(0,0,-d)
  r.block(u,v,4.832,.129,0,h,a)
  r.tube(t(0,h,-d-.13),t(0,h,d+.129),.053,bark)
  r.lamp(x,z,3.817,0xff9945,2.331,a,.179,.22)
  r.shade(x,z,w*1.531,d*1.43,.634,.026,a)
  lantern(r,...t(-1.35,.017,d+.54))
  const [cx,,cz]=t(1.13,0,d+.611)
  prop(r,'case',cx,cz,a+.13)
}
function fire(r:Room){
  const [x,y,z]=firePit
  r.tube([x,0,z],[x,.069,z],1.166,black,24,.773)
  r.shade(x,z,1.797,1.775,.782,.036)
  for(let j=0;j<16;j++){
    const t=local(x,z,TAU*j/16)
    r.model('rock',...t(0,.06,1.031),TAU*j/16,r.r.int(64),[.267,.335,.224],0,0,0x5a5041)
    if(j%2===0){
      r.tube(t(0,.102,.732),t(.021,.392,-.276),.112,bark,8)
      r.tube(t(.004,.236,.491),t(.081,.351,.166),.072,light(0xfe5d0a,1.147),6)
    }
  }
  r.block(x,z,1.899,1.899,0,.682)
  r.area([x,1.227,z],[1.315,0,0],[0,0,1.197],0xff8e38,11.494,false)
  for(let j=0;j<4;j++){
    const a=Q*j
    r.area(local(x,z,a)(0,.72,.36),rot([1.055,0,0],a),[0,.901,0],0xff7328,5.726,false)
  }
  for(let i=1;i<6;i++){
    const a=TAU*i/6+.214,t=local(x,z,a)
    const [cx,,cz]=t(0,0,2.927)
    if(i%2===0)prop(r,'chair',cx,cz,a+Math.PI)
    else{
      r.tube(t(-1.014,.251,2.927),t(1.029,.253,2.927),.249,bark,11)
      for(const s of [-1,1])r.tube(t(s*1.026,.25,2.927),t(s*1.038,.256,2.927),.202,wood,11,.014)
      r.block(cx,cz,2.067,.438,0,.47,a)
    }
  }
}
function ranger(r:Room){
  const x=3.925,z=-13.49
  const t=cabin(r,x,z,11.643,8.349,3.089,0,woodgrain,bark,2.191)
  gable(r,x,z,11.643,8.349,3.089,2.271,0,bark)
  terrain(r,x,z,11.463,8.063,woodgrain,.018)
  for(const s of [-1,1]){
    for(let k=0;k<13;k++){
      const y=.119+k*.238
      r.tube(t(s*5.823,y,-4.494),t(s*5.823,y,4.513),.164,bark)
      r.tube(t(s*1.104,y,4.132),t(s*6.226,y,4.132),.164,bark)
      r.tube(t(0,y,-4.147),t(s*6.202,y,-4.147),.166,bark)
    }
    windowPane(r,...t(3.481*s,1.731,4.329),2.472,1.411,0,ochre,true)
    windowPane(r,...t(5.982*s,1.733,-.558),2.213,1.413,s*Q,ochre,true)
    r.area(t(3.461*s,1.371,4.556),[2.361,0,0],[0,1.247,.371],0xff9544,2.857,false)
    prop(r,'bench',x+3.467*s,z+4.874)
    prop(r,'bookcase',x+4.60*s,z-3.51)
  }
  r.box(...t(0,2.916,4.411),7.223,.641,.347,bark)
  r.sign('COPPERWOOD    /    RANGER',...t(0,2.916,4.607),6.82,.461,0,.224)
  r.box(...t(0,2.516,5.073),6.816,.107,1.633,wood)
  r.lamp(x,z+5.148,4.85,0xffb972,2.311)
  r.box(...t(3.588,3.011,-2.257),.619,5.993,.549,concrete)
  prop(r,'sofa',x+4.413,z+1.02,-Q)
  prop(r,'barrel',x-5.113,z+1.17)
  prop(r,'desk',x-1.682,z-3.396)
  r.model('phone',...t(-1.381,.787,-3.416),.494)
  r.model('crt',...t(-2.122,.81,-3.419),-.223)
  r.model('clock',...t(0,2.381,-3.981))
  prop(r,'cabinet',x+1.386,z-3.486)
  prop(r,'stool',x-2.611,z-1.774)
  prop(r,'chair',x-2.233,z+.626,.318)
  prop(r,'lamp',x+5.142,z+3.471)
  prop(r,'rack',x-4.873,z+3.456,Math.PI)
  card(r,x+1.488,z-.294,.137)
}
function trailer(r:Room,x:number,z:number,a:number){
  const t=local(x,z,a)
  const ivory=paint(0xc4beb1)
  r.mass(...t(0,1.592,0),2.677,2.456,6.176,ivory,a)
  r.box(...t(0,2.828,.05),2.531,.169,5.921,white,a)
  r.box(...t(0,2.999,.962),1.334,.292,1.013,steelPipe,a)
  r.box(...t(0,1.192,0),2.721,.294,6.211,scarlet,a)
  r.box(...t(0,.936,0),2.724,.067,6.235,ochre,a)
  for(const s of [-1,1]){
    windowPane(r,...t(0,1.997,s*3.141),1.871,.818,s===1?a:a+Math.PI,metalTrim,true)
    r.tube(t(s*1.031,.371,-.836),t(s*1.446,.371,-.836),.382,black,16)
    r.tube(t(s*1.446,.371,-.836),t(s*1.484,.371,-.836),.21,steelPipe,13,.172)
    windowPane(r,...t(1.368*s,1.98,-1.062),2.208,.861,a+s*Q,metalTrim,true)
    r.box(...t(s*1.362,1.496,1.242),.083,2.016,.962,wood,a)
    r.box(...t(s*1.409,1.496,1.242),.031,1.964,.891,charcoal,a)
    r.tube(t(s*1.024,.413,2.894),t(0,.511,4.443),.079,metalTrim)
    r.tube(t(s*.81,.036,2.421),t(s*.81,.494,2.421),.048,steelPipe)
  }
  r.shade(x,z,2.721,5.117,.749,.015,a)
  const [u,,v]=t(-1.309,0,1.676)
  r.area([u,2.483,v],rot([.714,0,0],a),rot([0,0,.677],a),0xffad51,7.32,false)
}
const metalTrim=steel(0x838787,.393)
export function camp(r:Room){
  const earth=material(0x594932,'grit',3.491,.872,.452,STYLE.trail)
  r.ground(0,0,72,72,recolor(grass,0x293a23))
  r.ground(0,0,224,224,grass,-.056,false,false,false)
  terrain(r,0,20.018,3.67,29.737,earth)
  terrain(r,0,4.773,18.696,12.687,earth,.013)
  terrain(r,3.816,-6.271,3.218,12.867,earth)
  terrain(r,-9.184,10,12.118,3.526,earth)
  boundary(r,wood)
  for(let i=0;i<217;i++){
    const a=i*TAU/217,d=r.r.range(39.927,73)
    pine(r,Math.sin(a)*d,Math.cos(a)*d,r.r.range(1.441,3.932),false,false)
  }
  // Keep a clear approach to the free-standing threshold and the ranger's desk.
  for(let i=0;i<154;i++){
    const x=r.r.range(-35.773,35.743),z=r.r.range(-35.611,35.394)
    const edge=Math.max(Math.abs(x),Math.abs(z))
    if(edge<20.263||z>14&&Math.abs(x)<3.912||x< -15&&z>11&&z<24&&x> -25)continue
    pine(r,x,z,r.r.range(1.336,3.612))
    if(i%4===0)clump(r,x,z,1.79,5,1.423)
    if(i%8===0)boulder(r,x,-.106,z,.883,.65,1.036,0x464332,true)
  }
  for(let j=0;j<43;j++){
    const x=(j%2?1:-1)*r.r.range(2.537,11.417)
    clump(r,x,12.433+j*.497,r.r.range(.612,1.341),4,1.27)
    if(j%5===0&&Math.abs(x)>4.934)pine(r,x,12.534+j*.454,r.r.range(1.172,2.141))
  }
  ranger(r)
  trailer(r,-14.722,1.16,.491)
  prop(r,'car',-12.657,7.132,.387)
  prop(r,'car',15.473,-3.323,-.212)
  prop(r,'cycle',13.951,-2.448,Q)
  tent(r,10.98,10.33,-2.046,0xc8792e)
  tent(r,10.612,1.247,-1.012,0x487365)
  tent(r,-6.543,-1.053,.733,0xd79d43)
  tent(r,-8.611,12.478,2.287,0x788347)
  fire(r)
  for(let i=0;i<8;i++){
    const v=i*2.813-7.431
    r.tube([-18.311,.346,v],[-15.431,.391,v],.227,bark,9)
    r.block(-16.871,v,2.813,.389,0,.567)
    if(i%2)prop(r,'barrel',-17.824,v+.694)
  }
  for(const a of [-1,1])for(let j=0;j<3;j++){
    const x=a*2.851,z=27.46-j*6.014
    r.tube([x,0,z],[x,1.263,z],.094,wood)
    r.block(x,z,.219,.221,0,1.41)
    lantern(r,x,1.24,z)
  }
  r.box(-2.952,1.64,20.462,2.975,.841,.217,wood)
  r.sign('QUIET  HOURS',-2.952,1.649,20.59,2.649,.592,0,.196)
  r.tube([-3.432,0,20.471],[-3.432,1.592,20.471],.097,wood)
  r.block(-3.432,20.471,.161,.168,0,1.623)
}
