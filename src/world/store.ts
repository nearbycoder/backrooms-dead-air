import {Room,place} from './room'
import {profiles} from './profiles'
import {Q,TAU,rot,add,type V} from './math'
import {paint,steel,material,light,timber,concrete,steelPipe,black,dark,plaster,STYLE,stone,brass,wood,recolor} from './surfaces'

const ink=paint(0x14262d), teal=paint(0x177d82), peach=paint(0xf06040),cream=paint(0xd8cdb2),melamine=timber(0xa17245)
export const STORE_START={x:.72,z:6.25,yaw:.094,pitch:-.035}
export const CROSSING={x:0,z:-7.14,w:2.44}
function shelf(r:Room,x:number,z:number,w:number,heading:string,a=0,tall=false){
  const t=(dx:number,y:number,dz:number)=>add([x,0,z],rot([dx,y,dz],a))
  const H=tall?2.05:1.39,n=tall?5:3
  r.block(x,z,w,.59,0,H,a)
  r.shade(x,z,w*.71,.68,.8,.006,a)
  r.box(x,H*.5,z,w,H,.114,ink,a,false,true)
  for(const dx of [-w/2,w/2])r.box(...t(dx,H*.5,0),.053,H+.04,.61,melamine,a,false,true)
  for(let j=0;j<=n;j++){
    const y=.18+j*.34
    r.box(...t(0,y,0),w,.036,.576,melamine,a,false,j===0||j===n)
    for(const side of [-1,1]){
      r.box(...t(0,y+.025,.284*side),w,.068,.017,j===n?peach:ink,a)
      if(j<n){
        const count=Math.floor((w-.07)/.174)
        for(let i=0;i<count;i++){
          if(r.r()<.088)continue
          const pos=t((i-(count-1)/2)*.174,y+.158,side*r.r.range(.16,.23))
          const yaw=a+(side<0?Math.PI:0)
          const k=r.r.int(48)
          r.box(...pos,.15,.25,.045,k%3===0?cream:dark,yaw,false,false,31)
          r.sign('box:'+k,...add(pos,rot([0,0,.023],yaw)),.146,.244,yaw)
        }
      }
    }
  }
  r.box(...t(0,H-.093,0),w,.2,.12,teal,a)
  for(const side of [-1,1])r.sign(heading,...t(0,H-.088,.067*side),Math.min(w-.08,1.65),.17,a+(side<0?Math.PI:0),.16)
}
function counter(r:Room){
  const x=4.24,z=1.6
  r.mass(x,.495,z,4.37,.99,.92,teal)
  r.box(x,1.04,z,4.49,.106,1.01,cream,0,true,true)
  r.box(x,.13,z,4.41,.2,.94,ink)
  for(let i=0;i<4;i++)r.box(x,.72+i*.055,z+.467,4.37,.024,.013,i%2?peach:cream)
  r.sign('return',3.22,.49,z+.47,1.42,.29)
  r.box(3.22,.32,z+.48,.78,.12,.05,ink)
  r.shade(x,z,3.23,1.24,.78)
  r.model('register',4.11,1.096,1.64,.15,0)
  r.model('crt',5.98,1.096,1.73,-.38,3)
  r.model('phone',4.86,1.096,1.78,-.17,2)
  r.model('mug',3.54,1.096,1.62,.28,13)
  for(let j=0;j<6;j++){
    const a=r.r.range(-.24,.24)
    r.box(2.55,1.12+j*.046,1.62,.32,.045,.196,j===2?peach:dark,a)
    r.box(2.55,1.121+j*.046,1.627,.245,.027,.2,cream,a)
  }
  for(let i=0;i<3;i++)r.wire([4.02+i*.19,1.19,1.21],[5.9,.91,.99],.43+i*.04,.009)
  r.wall(6.07,-1.27,3.62,.43,ink,0,1.04)
  r.box(6.07,1.071,-1.27,3.79,.074,.65,melamine)
  r.model('officechair',4.06,0,.38,Math.PI-.19,9)
  for(let i=0;i<5;i++){
    r.model('crt',4.65+i*.66,1.111,-1.23,r.r.range(-.09,.09),i)
    r.shade(4.65+i*.66,-1.23,.43,.35,.65,1.117)
  }
  r.area([5.83,1.42,-.87],[2.2,0,0],[0,.42,0],0x5cceff,2.8,false)
  r.model('bin',6.99,0,1.24,0,5)
  r.model('bookcase',7.48,0,4.68,-Q,17)
  r.block(7.48,4.68,.48,1.22,0,1.93)
  r.model('plant',2.46,0,2.88,-.04,16)
  r.shade(2.46,2.88,.46,.49,.8)
  r.block(2.46,2.88,.41,.41,0,.73)
  // Hanging aisle lightbox.
  for(const dx of [-1,1])r.tube([4.36+dx,2.64,1.65],[4.36+dx,r.h,1.65],.009,steelPipe,6)
  r.box(4.36,2.58,1.65,2.78,.47,.13,ink,0,false,true)
  r.sign('checkout',4.36,2.58,1.725,2.68,.395,0,.68)
  r.area([4.36,2.32,1.65],[2.51,0,0],[0,0,.25],0xffedc8,4.2,false)
}
function exterior(r:Room){
  const tar=material(0x565659,'road',4,.79,.85)
  const stripe=paint(0xe7cb8a)
  r.ground(-24,3,32,49,tar,-.13)
  r.ground(-9.08,.1,2.16,18,stone,-.018)
  r.box(-10.26,-.088,0,.21,.17,18,concrete)
  for(let i=-6;i<=6;i++){
    r.box(-14.3,-.121,i*3.25,6,.012,.105,stripe)
    r.box(-11.2,-.042,i*3.25+1.61,.22,.19,1.7,concrete)
  }
  for(let i=-4;i<5;i++){
    const x=-29-r.r()*5,z=i*5.3,h=r.r.range(3.1,5)
    r.box(x,h*.5,z,5,h,5.26,material(r.r.pick([0xa86850,0x88786c,0xb4aea0,0x944c38]),'brick',3.47,.8,.56),0,false,true)
    r.box(x+2.52,h-.4,z,.12,.74,5.25,teal)
    for(let j=-1;j<=1;j++){
      r.box(x+2.534,1.46,z+j*1.49,.063,1.76,1.4,paint(0x243943))
      r.box(x+2.562,2.02,z+j*1.49,.042,.029,1.36,light(0xfac896,1.3))
    }
    r.model('tree',-22.6+r.r.range(-1,1),-.1,z,r.r()*TAU,r.r.int(64),[1.1,1.22,1.1])
  }
  for(let i=-3;i<=3;i++){
    const z=i*7.6+.2
    r.tube([-20.3,0,z],[-20.3,6.1,z],.075,wood)
    r.box(-20.3,5.84,z,1.78,.11,.16,wood)
    for(const dx of [-.76,-.17,.67])r.wire([-20.3+dx,5.93,z],[-20.3+dx,5.93,z+7.6],.41,.022)
  }
  for(const [z,k] of [[-5,2],[4.85,7],[11.38,17]]){
    r.model('car',-13.98,-.12,z,Q,k)
    r.shade(-13.98,z,3.43,1.43,.95,-.115)
  }
  for(const z of [-4.1,5.35])r.tube([-9.51,0,z],[-9.51,.92,z],.079,paint(0xdcb137))
}
export function videoStore(){
  const r=new Room('store',{...profiles.store})
  const h=r.h
  r.ground(0,1.5,16,13)
  r.ground(.12,1.5,16.5,13.68,r.spec.top,h,true)
  r.wall(8.06,1.5,.14,13)
  r.wall(0,8.06,16,.14)
  for(const side of [-1,1]){
    r.wall(4.55*side,-5.06,6.9,.14)
    r.box(4.55*side,2.76,-4.974,6.9,.41,.042,teal)
    for(let i=0;i<3;i++)r.box(4.55*side,2.47-i*.056,-4.968,6.9,.029,.045,i===1?ink:peach)
    r.box(1.09*side,1.26,-5,.135,2.54,.32,ink,0,true,true)
    r.box(1.06*side,1.26,-4.83,.055,2.55,.03,steelPipe)
    r.wall(side*1.17,-7.46,.15,4.68,paint(0xb0aca1),0,2.59)
  }
  r.wall(0,-5.06,2.2,.14,r.spec.wall,0,h-2.47,2.47)
  r.box(0,2.47,-5,2.33,.113,.32,ink,0,true,true)
  r.box(0,2.86,-4.93,1.94,.41,.099,ink,0,false,true)
  r.sign('staff',0,2.86,-4.872,1.87,.35,0,.48)
  r.ground(0,-7.46,2.2,4.92,stone,.001)
  r.ground(0,-7.46,2.2,4.92,ink,2.55,true)
  r.wall(0,-9.85,2.36,.16,paint(0x8d9579),0,2.6)
  r.plane(0,1.12,-9.755,1.18,2.24,timber(0x855c39))
  r.box(.48,1.04,-9.71,.066,.19,.081,brass)
  r.lamp(0,-8.5,18,0xffdf83,2.48,Q)
  r.sign('buzz',-.03,1.72,-9.74,.44,.21,0,.08)
  for(let i=0;i<4;i++){
    r.model('carton',-.77,i*.318,-6.37,.024*i,4+i,[.83,.81,.84])
  }
  r.sign('rewind',-2.18,1.61,-4.975,.98,1.32)
  r.sign('club',2.22,1.61,-4.975,.98,1.32)
  r.sign('brand',-4.62,2.78,-4.935,4.1,.34,0,.21)
  r.sign('brand',4.62,2.78,-4.935,4.1,.34,0,.21)
  // Shopfront with transoms, stickers and a street beyond the glass.
  r.block(-8,1.5,.18,13)
  for(const z of [-5,-3.14,-1.28,.58,2.44,4.3,6.16,8]){
    r.box(-8,h/2,z,.137,h,.083,ink,0,false,true)
  }
  for(const [y,h1] of [[.18,.36],[.62,.045],[2.56,.091],[3.29,.5]])r.box(-8,y,1.5,.12,h1,13,ink,0,true,true)
  for(let i=0;i<7;i++){
    const z=-4.07+i*1.86
    r.box(-7.889,2.85,z,.025,.27,1.75,i%2?peach:teal)
    for(let j=0;j<(i===0?13:i===2?4:1);j++)r.box(-7.823,2.69-j*.068,z,.109,.022,1.804,cream,0,false,true)
  }
  r.sign('open',-7.79,1.98,4.94,1.06,.396,Q,1.26)
  r.sign('hours',-7.77,1.39,5.25,.38,.5,Q)
  r.box(-7.8,1.14,5.77,.116,.048,.58,brass)
  for(let x=-6;x<8;x+=4.2)for(let z=-3;z<8;z+=4.2){
    r.lamp(x,z,x<0?2.4:5.2,0xe3f9ff,h-.043,0,1.756,.556)
  }
  shelf(r,-4.62,-4.32,3.38,'horror',0,true)
  shelf(r,5.31,-4.32,4.02,'thriller',0,true)
  for(let i=0;i<3;i++)shelf(r,-3.86,-1.68+i*2.67,4.17,['action','drama','new'][i])
  shelf(r,-4.27,7.48,4.9,'staffpicks',Math.PI,true)
  shelf(r,3.53,7.46,4.5,'comedy',Math.PI,true)
  for(const [i,text] of ['poster1','poster2','poster3','poster4'].entries()){
    r.box(7.9,1.95,-2.22+i*2.48,.16,1.73,1.19,ink)
    r.sign(text,7.805,1.95,-2.22+i*2.48,1.09,1.63,-Q)
  }
  counter(r)
  exterior(r)
  r.model('plant',-7.45,0,-4.32,0,28,[1.26,1.24,1.26])
  r.model('bench',-7.24,0,1.11,Q,41)
  r.block(-7.24,1.11,.58,1.9,0,.82)
  r.model('rack',-1.95,0,6.69,.28,2)
  r.block(-1.95,6.69,.77,.63,0,1.42,.28)
  r.model('bin',-7.27,0,7.23,0,18)
  r.radios.push(place(4.11,1.64,1.5))
  return r
}
