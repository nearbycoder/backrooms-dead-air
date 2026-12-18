import {type Room,place} from '../room'
import {Q,rot,TAU,type V} from '../math'
import {steel,steelPipe,dark,timber,light,paint,stone,black,material,STYLE,recolor,concrete,wet,plaster,brass,wood,tarnish} from '../surfaces'
import {local,beam} from '../architecture'
import {prop} from '../details'
import {asphalt,terrain,stripe,cabin,boundary,ridge,card,fence,white,scarlet,navy,ochre,charcoal,woodgrain,limestone} from './common'
const enamel=paint(0xd6cdb2),rose=paint(0xa52a18),rubber=paint(0x18191a)
function gasPump(r:Room,x:number,z:number,idx:number){
  const chrome=steel(0xbbbdba,.244)
  r.mass(x,.082,z,1.616,.164,1.851,concrete,0,31,true)
  r.mass(x,.584,z,1.016,.871,.726,rose)
  r.mass(x,1.41,z,1.093,.926,.735,enamel)
  r.box(x,1.915,z,1.114,.11,.764,chrome)
  r.box(x,1.966,z,1.06,.062,.737,rose)
  r.shade(x,z,1.191,1.322,.622,.173)
  for(const s of [-1,1]){
    const yaw=s>0?0:Math.PI,t=local(x,z,yaw)
    r.box(...t(0,1.587,.377),.921,.329,.047,navy,yaw)
    r.sign('UNLEADED',...t(-.199,1.596,.409),.361,.096,yaw,.231)
    r.box(...t(.184,1.587,.413),.266,.168,.034,black,yaw)
    for(let j=0;j<5;j++)r.box(...t(.092+.047*j,1.587,.436),.026,.083,.016,light(0x95c384,.94,0),yaw)
    r.sign('PAY   INSIDE',...t(0,.711,.381),.733,.173,yaw,.084)
    for(const k of [-1,0,1])r.box(...t(.279*k,1.192,.384),.186,.101,.046,k===0?white:k===1?scarlet:ochre,yaw)
    const d=r.r.range(.273,.521)
    r.wire(t(.539,1.711,.2),t(.682,.541,.146),d+.362,.029,rubber,17)
    r.wire(t(.682,.541,.146),t(.608,1.288,.082),.145,.029,rubber,10)
    r.tube(t(.594,1.064,.133),t(.638,1.362,.031),.054,dark,8)
    r.tube(t(.638,1.362,.031),t(.5,1.477,.023),.028,chrome)
    const cx=x+1.211*s
    r.tube([cx,0,z],[cx,.86,z],.084,ochre)
    r.tube([cx,.724,z],[cx,.798,z],.089,black)
    r.block(cx,z,.169,.169,0,.875)
  }
  const u=x+.79
  r.wall(u,z-.77,.281,.266,white,0,4.73)
  r.box(u,2.98,z-.77,.563,.52,.314,rose)
  r.sign(String(idx),u,2.98,z-.59,.417,.355)
  r.scatter(x+.371,z+.63,2.316,184)
}
function roadside(r:Room){
  terrain(r,-22.41,0,12.472,72,asphalt)
  terrain(r,-22.41,-78,12.472,84,asphalt)
  terrain(r,-22.41,78,12.472,84,asphalt)
  for(const s of [-1,1]){
    stripe(r,-22.41+s*5.487,0,.167,175,white)
    for(let j=-14;j<=14;j++)stripe(r,-22.41+s*.155,j*5.54,.103,3.121,ochre)
  }
  fence(r,[-29.41,0,-34.71],[-29.41,0,34.71],steelPipe,.788)
  for(let z=-66;z<80;z+=18.5){
    const x=-32.423
    r.tube([x,-.12,z],[x,8.681,z],.144,timber(0x644433),10,.091)
    r.block(x,z,.34,.34,0,8.68)
    r.box(x,8.316,z,3.232,.135,.174,wood)
    for(const offset of [-1.45,-.66,.66,1.45]){
      r.tube([x+offset,8.41,z],[x+offset,8.542,z],.071,navy,7)
      r.wire([x+offset,8.58,z],[x+offset,8.58,z+18.5],1.317,.019,dark)
    }
  }
  r.mass(-16.015,3.987,-4.839,.386,7.974,.463,rose)
  r.mass(-16.015,6.78,-4.839,3.124,2.114,.46,white)
  r.sign('RED MILE',-16.015,7.123,-4.596,2.942,.781,0,.477)
  r.sign('1.19⁹',-16.015,6.203,-4.596,2.749,.743,0,.16)
  r.box(-16.015,5.533,-4.839,3.241,.227,.486,rose)
  for(let i=0;i<3;i++)prop(r,'cone',-16.115+i*.526,-3.619)
  prop(r,'car',-24.427,-21.344,.099)
  prop(r,'car',-19.423,-28.41,Math.PI+.014)
  for(let k=0;k<4;k++)prop(r,'cone',-23.638+k*1.19,-17.518+k*1.26)
}
function station(r:Room){
  const shop=cabin(r,5.413,-15.31,18.476,9.227,3.507,0,limestone,scarlet,2.913)
  terrain(r,5.413,-15.31,18.22,9.18,material(0xc8c3ad,'tile',2.103,.41,.234,STYLE.tile),.026)
  const x=5.413,z=-10.697
  r.box(x,3.634,z+.24,19.337,.826,.693,white)
  r.box(x,3.11,z+.26,19.374,.16,.69,scarlet)
  r.sign('RED MILE   /   MARKET',x,3.647,z+.619,9.81,.643,0,.193)
  for(const s of [-1,1]){
    const cx=x+s*5.165
    r.box(cx,1.744,z+.149,6.04,1.723,.079,navy)
    r.box(cx,1.746,z+.206,5.916,1.612,.039,steel(0x5d8694,.116))
    r.box(cx,2.301,z+.229,5.727,.074,.038,light(0xffe9b5,.83,0))
    for(let j=-2;j<=2;j++)r.box(cx+j*1.156,1.734,z+.246,.057,1.664,.058,steelPipe)
    r.box(cx,.852,z+.254,6.286,.127,.412,concrete)
    r.sign(s<0?'ICE CREAM':'OPEN   24 H',cx-.391,1.581,z+.317,1.876,.542,0,.95)
  }
  for(const dx of [-7.525,-4.822,4.982,7.522])for(const dz of [-3.376,-1.368])prop(r,'shelf',x+dx,z+dz,0)
  for(let k=-3;k<=3;k++)prop(r,k===0?'vendor':'shelf',x+k*2.069,z-8.327)
  prop(r,'desk',x+2.318,z-3.941)
  r.model('register',x+2.187,.787,z-3.953,Math.PI)
  prop(r,'stool',x+2.471,z-4.922)
  r.model('clock',x,2.702,z-9.011,0)
  r.scatter(x+.021,z-3.6,1.784,295,1)
  card(r,x-2.011,z-5.014,.212)
  prop(r,'vendor',x-7.221,z+.88)
  prop(r,'vendor',x-6.171,z+.854)
  prop(r,'washer',x+7.219,z+.753)
  prop(r,'bin',x+6.27,z+1.031)
  prop(r,'bench',x+4.51,z+.821)
  for(let j=0;j<6;j++)prop(r,'carton',16.262+r.r(),z-r.r()*4,r.r())
  r.sign('staff',x,1.521,z-9.367,1.861,.418,Math.PI)
  r.box(x,1.159,z-9.304,1.071,2.316,.132,steelPipe)
}
export function gas(r:Room){
  const sand=material(0xc89d6c,'grit',4.192,.86,.641)
  r.ground(0,0,72,72,sand)
  r.ground(0,0,264,264,sand,-.048,false,false,false)
  ridge(r,6,14,0x986348)
  const a=r.r
  for(let i=0;i<59;i++){
    const ang=TAU*i/59,rad=a.range(39.96,76.5)
    const x=rad*Math.sin(ang),z=rad*Math.cos(ang),h=a.range(2.017,9.25)
    if(x>-30&&x< -13)continue
    const m=recolor(sand,a.pick([0xa65f3b,0xb77b4b,0xca774e]))
    const width=a.range(4.712,10.546),shelf=a.range(1.731,3.936)
    r.model('mesa',x,-.75,z,ang,i,[width,h+.81,width*.798],0,0,m.color)
    if(i%2===0)r.model('mesa',x,h*.46,z,ang+.43,(i+13)%64,[shelf*1.36,h*.64,shelf*1.22],0,0,m.color)
    for(let j=1;j<=3;j++)r.model('rock',x+.611*j*Math.cos(ang),-.41,z-.82*j*Math.sin(ang),ang+i,(i*3+j)%64,[width*.85,h*.34,width*.728],0,0,m.color)
  }
  boundary(r,tarnish)
  terrain(r,3.854,2.668,38.39,30.32,wet(recolor(concrete,0x888177),.27))
  terrain(r,4.12,-21.12,37.83,17.331,asphalt)
  for(let i=-3;i<=3;i++)stripe(r,6+i*3.414,-6.436,.103,4.427,white)
  stripe(r,6,-8.631,20.61,.104,white)
  roadside(r)
  station(r)
  r.mass(0,4.819,6.15,23.434,.386,9.719,enamel)
  r.box(0,5.046,6.15,23.699,.532,9.873,rose)
  r.box(0,5.186,6.15,23.717,.119,9.902,ochre)
  r.sign('RED MILE',-6.95,5.019,11.121,4.271,.37,0,.388)
  let idx=0
  for(let i=-1;i<=1;i++)for(const z of [3.513,8.81]){
    const x=i*7.587
    gasPump(r,x,z,++idx)
    r.lamp(x,z,9.7,0xfef3da,4.581,0,1.378,.373)
  }
  prop(r,'car',-5.391,6.055,.08)
  prop(r,'car',9.94,8.23,-.119)
  prop(r,'car',1.126,-6.113,3.114)
  for(let i=0;i<4;i++)prop(r,i%2?'pallet':'barrel',12.733+i*.8,13.627,a())
  for(let i=0;i<106;i++){
    const x=a.range(-15.471,34),z=a.range(-33.728,34)
    if(Math.abs(x)<4.383||x<23&&z<18.48)continue
    const scale=a.range(.236,.697)
    r.model('plant',x,-.263*scale,z,a()*TAU,a.int(64),[scale,scale,scale],0,0,0x7e7338)
    r.shade(x,z,scale*.73,scale*.48,.32)
    if(i%2)r.scatter(x,z,.924,48)
  }
  for(const s of [-1,1]){
    r.wall(28.64,11.2*s,1.446,.362,concrete,0,.616)
    for(let j=0;j<6;j++)prop(r,'barrel',26.263+2.43*a(),11.2*s+s*a.range(1.35,3.621),a())
  }
}
