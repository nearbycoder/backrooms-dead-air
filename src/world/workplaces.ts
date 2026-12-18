import {Room,place,aperture} from './room'
import {profiles} from './profiles'
import {Q,TAU,rot,add,type V} from './math'
import {paint,steel,material,light,timber,concrete,steelPipe,black,dark,plaster,STYLE,stone,brass,wood,recolor,ivory,marble,tarnish,wet,cloth,leather,type Finish} from './surfaces'
import {prop,landing,payphone,tapeTable,drain,chairStack,sockets,vent,droppedPanel,fluorescents} from './details'
import {arch,colonnade,skylight,local,rail,windowBank,stepsWithRails,beam,fixture} from './architecture'
export const officeIDs=['overtime','minutes','sales','copyroom','hold','conference','mail','blind','clerks','board','partitions','cubicles','answer','waiting','breakroom','collate']
export const hotelIDs=['meridian','reception','mezzanine','guest','keys','wake','velvet','carriages','linen','ballroom','parlour','suites','twins','checkin','rest','mirrors']
const ink=paint(0x24262c),fabric=cloth(0x718383),grey=paint(0x9b9d92),cream=paint(0xd6d2b9)
const walnut=timber(0x502d1c),mahogany=timber(0x67351e),gilt=steel(0xb88741,.24),red=cloth(0x7e3532)
function partition(r:Room,x:number,z:number,w:number,h:number,a:number,m:Finish){
  const t=local(x,z,a)
  r.mass(x,h*.5,z,w,h,.082,m,a,31)
  for(const s of [-1,1])r.box(...t(s*w*.489,h*.5,0),.04,h,.098,grey,a)
  r.box(x,h+.016,z,w+.031,.044,.103,grey,a)
  r.box(x,.058,z,w,.109,.088,grey,a)
}
export function workstation(r:Room,x:number,z:number,a=0){
  const rng=r.r,t=local(x,z,a)
  prop(r,'desk',x,z,a)
  if(rng()>.21){
    const yaw=a+rng.range(-.13,.13)
    r.model('crt',...t(-.17,.772,-.091),yaw,rng.pick([6,13,20,34,7,18,27,1]),[.91,.91,.91])
    r.shade(x,z,.46,.31,.61,.778,a)
    r.box(...t(-.131,.791,.234),.396,.037,.139,grey,yaw)
    for(let j=0;j<5;j++)r.box(...t(-.131,.811,.19+j*.021),.365,.012,.015,cream,a)
    r.box(...t(.194,.785,.244),.054,.034,.091,grey,a-.14)
    r.box(...t(-.493,.31,-.047),.214,.622,.422,ink,a)
  }else{
    r.model('vcr',...t(.011,.777,-.138),a)
    for(let j=0;j<5;j++)r.box(...t(-.183,.777+j*.005,.13),.234,.004,.28,cream,a+rng.range(-.19,.19))
  }
  if(rng()<.67)r.model('phone',...t(.48,.773,-.03),a-.15)
  if(rng()<.69)r.model('mug',...t(.339,.775,.163),a+rng()*1.61)
  const [cx,,cz]=t(rng.range(-.17,.16),0,.898)
  if(rng()>.27)prop(r,'officechair',cx,cz,Math.PI+a+rng.range(-.66,.66))
  if(rng()>.56)r.scatter(cx,cz,1.252,54,1)
}
export function luminousWindow(r:Room,x:number,z:number,w:number,a=0){
  const t=local(x,z,a)
  windowBank(r,x,z,w,1.91,1.746,a,Math.ceil(w/1.5))
  for(let i=0;i<r.r.int(10)+7;i++)r.box(...t(0,2.655-i*.057,.172),w,.034,.083,cream,a,false,i%3===0)
  r.wire(t(w*.5-.152,2.716,.26),t(w*.5-.106,1.56,.227),.09,.005,cream)
}
function conference(r:Room,n:number){
  const t=r.r.pick([wood,walnut,timber(0xae895d)])
  r.mass(0,.778,0,2.47,.115,11.23,t)
  r.block(0,0,2.47,11.2,0,.717)
  for(let i=-3;i<=3;i++){
    const z=i*1.497
    r.box(0,.355,z,.32,.71,.42,ink)
    r.shade(0,z,1.42,.92,.37)
    for(const side of [-1,1]){
      const a=-side*Q
      prop(r,n===1?'chair':'officechair',side*r.r.range(1.57,1.93),z,a+r.r.range(-.23,.23),0,r.r.int(9))
      if(n===9)r.model('phone',.78*side,.84,z,a)
      else if(n===1)r.model('mug',.57*side,.846,z,a)
      else r.model('crt',.47*side,.839,z,-a,i+8,[1.05,1.05,1.05])
      r.box(side*.924,.838,z+.239,.27,.004,.211,cream,a+.031)
    }
  }
  for(const side of [-1,1]){
    r.wall(0,8.636*side,10.974,.29)
    if(side===-1)luminousWindow(r,0,-8.478,9.89)
    else tapeTable(r,0,8.12,Math.PI)
    for(let j=-1;j<=1;j++){
      const x=side*4.537,z=j*5.06
      r.wall(x,z,.454,2.924)
      r.model('clock',x-side*.253,2.14,z,-Q*side)
      r.box(x,1.044,z,.49,.075,2.976,ink)
    }
  }
  for(let j=-2;j<=2;j++)fixture(r,0,j*2.16,r.h-.388,0xe1f3ed,19)
}
export function office(id:string){
  const n=officeIDs.indexOf(id),r=new Room(id,{...profiles.office}),a=r.r
  if(n===6||n===15)r.spec.h=4.428
  if(n===7||n===12)r.spec.floor=recolor(r.spec.floor,0x566565)
  if(n===9||n===1){
    r.spec.daylight=[2.49,2.94,3.026];r.spec.sky=[.6,.65,.81];r.spec.sun=[.37,.85,-.27]
    r.ground(0,0,24,24);skylight(r,.127,-2.194,3.59,7.21,r.spec.top,cream,1.25)
  }else r.slab()
  r.rim(3,2.694)
  if([1,5,9].includes(n))conference(r,n)
  else if([3,4,6,15].includes(n)){
    for(let i=-2;i<=2;i++){
      const x=i*4.13
      for(const s of [-1,1]){
        const z=5.2*s
        r.wall(x,z,.36,6.31)
        for(let j=-3;j<=3;j++){
          const kind=n===6?'shelf':n===3?'file':n===15?'locker':'bookcase'
          if(n===6&&j%2!==0)continue
          if(n===4&&(j===-3||j===3||j%2!==0))continue
          const dx=n===4?.47:.514
          prop(r,kind,x+dx,z+j*(n===6?.868:n===4?.687:.701),Q,0,a.int(64))
          if(n===15&&j%2===0)r.model('locker',x+dx,1.951,z+j*.701,Q)
        }
      }
    }
    if(n===3||n===4)tapeTable(r,-1.39,-.468,.03)
    if(n===6)r.model('clock',-.12,1.79,-1.951,0)
    if(n===15)landing(r,-1,-.47)
    conduitCopy(r)
  }else if(n===7||n===13||n===14){
    for(let j=-1;j<=1;j++){
      const z=6.41*j
      r.wall(-4.736,z,.416,4.631)
      luminousWindow(r,-4.516,z,4.151,Q)
      r.wall(5.14,z,.618,4.14)
      if(n===13){
        prop(r,'sofa',-3.392,z,Q)
        prop(r,'table',-1.691,z,Q)
        prop(r,'lamp',-3.533,z-1.59,.673)
        prop(r,'chair',3.008,z,-Q)
        r.model('clock',4.759,2.124,z,-Q)
      }else{
        for(let i=-1;i<=1;i++){
          if(n===7)prop(r,'fan',-3.361+i*.884,z-.47*i,a()*TAU)
          else prop(r,'vendor',4.24,z+i*1.16,-Q)
        }
        if(n===14){prop(r,'table',.33,z);prop(r,'chair',.33,z+1.12,Math.PI)}
      }
      prop(r,j===1?'plant':'bin',6.98,z,.08)
    }
    if(n===14)tapeTable(r,7.79,-2.438,-.12)
    if(n===13)payphone(r,4.36,1.07,-Q)
  }else{
    const m=a.pick([fabric,cloth(0x6c7684),cloth(0x868374),cloth(0x927469)])
    const h=a.range(1.38,1.82)
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const x=i*6.58,z=j*6.37
      if(i===0&&j===0)continue
      if(a()<(n===0?.039:.148)){r.wall(x,z,.916,.94);continue}
      const yaw=n===11||n===2?(i%2?Q:0):Q*a.int(4)
      const t=local(x,z,yaw)
      partition(r,x,z,4.249,h,yaw,m)
      for(const s of [-1,1]){
        const [px,,pz]=t(0,0,s*1.007)
        partition(r,px,pz,1.979,h,yaw+Q,m)
        if(n===12){
          for(const q of [-1,1]){
            const [tx,,tz]=t(q*.978,0,s*.596)
            prop(r,'desk',tx,tz,yaw)
            for(let k=-1;k<=1;k++)r.model('phone',...t(q*.978+k*.415,.772,s*.676),yaw+k*.11)
          }
        }else if(n===10||n===2){
          const [cx,,cz]=t(s*1.169,0,s*.681)
          prop(r,n===2?'file':'plant',cx,cz,yaw)
        }else{
          const [dx,,dz]=t(s*1.009,0,s*.547)
          workstation(r,dx,dz,yaw+(s===1?0:Math.PI))
          if(n===11){
            const [fx,,fz]=t(-s*1.009,0,s*.517)
            prop(r,'file',fx,fz,yaw+(s===1?0:Math.PI))
          }
        }
      }
    }
    if(n===0||n===12||n===8)tapeTable(r,0,-.49)
    else if(n===2)payphone(r,0,0)
    else if(n===10)landing(r,0,-.64)
    else {chairStack(r,0,0,21);droppedPanel(r,0,.13)}
  }
  if(![1,5,9].includes(n))fluorescents(r,4.8,n===7?0xb3d2e7:0xe0f1f8,n===7?9:16,.32,.19)
  else for(const s of [-1,1])for(let i=-2;i<=2;i++)r.lamp(7.43*s,i*4.31,12,0xf5eaca)
  vent(r,1.2,-1.5)
  if(n%3===0)droppedPanel(r,-2.4,2.7)
  sockets(r)
  return r
}
function conduitCopy(r:Room){
  for(let i=-2;i<=2;i++){
    const x=i*4.189
    r.model('carton',x,.004,.252,.067)
    r.shade(x,.25,.493,.419,.68)
    r.block(x,.25,.53,.462,0,.4,.067)
    r.scatter(x,.23,1.292,117,1)
    r.model('carton',x,.394,.252,-.06)
  }
}
export function chandelier(r:Room,x:number,z:number,y:number,size=1){
  r.tube([x,y+.13,z],[x,r.h,z],.018,brass)
  r.tube([x,y-.14,z],[x,y+.4,z],.09,gilt,12,.048)
  for(let j=0;j<9;j++){
    const a=TAU*j/9,t=local(x,z,a)
    r.tube(t(0,y,0),t(0,y-.16,.402*size),.019,gilt,8)
    r.tube(t(0,y-.16,.402*size),t(0,y+.051,.612*size),.019,brass,8)
    r.tube(t(0,y+.025,.612*size),t(0,y+.11,.612*size),.093,gilt,10,.047)
    r.tube(t(0,y+.11,.612*size),t(0,y+.294,.612*size),.082,light(0xffc876,7.6,0),9,.037)
    r.tube(t(0,y-.16,.402*size),t(0,y-.343,.402*size),.027,steelPipe,6,.002)
  }
  r.area([x,y-.227,z],[size*1.372,0,0],[0,0,size*1.372],0xffc17c,15.77,false)
  r.area([x,y+.32,z],[size*.95,0,0],[0,0,-.95*size],0xffc077,9.7,false)
}
function hotelWall(r:Room,x:number,z:number,w:number,a=0){
  r.wall(x,z,w,.267,r.spec.wall,a)
  const t=local(x,z,a)
  for(const [y,h,m] of [[.551,.914,mahogany],[1.061,.126,walnut],[1.145,.026,brass],[r.h-.251,.35,walnut],[r.h-.445,.039,gilt]] as [number,number,Finish][]){
    r.box(x,y,z,w+.026,h,.295,m,a)
  }
  for(let j=-1;j<=1;j++)r.box(...t(j*w*.354,.53,0),.057,.906,.343,walnut,a)
}
export function hotelDoor(r:Room,x:number,z:number,a:number,number:number,wrong=false){
  const t=local(x,z,a)
  r.box(...t(0,1.22,0),1.257,2.44,.083,walnut,a)
  r.box(...t(0,1.17,.058),1.068,2.34,.082,mahogany,a)
  for(const s of [-1,1]){
    r.box(...t(.591*s,1.248,.057),.115,2.494,.131,walnut,a)
    r.box(...t(.518*s,1.226,.115),.025,2.447,.017,brass,a)
    for(const y of [.631,1.726]){
      r.box(...t(s*.226,y,.113),.357,.749,.023,walnut,a)
      r.box(...t(s*.226,y,.133),.32,.718,.024,mahogany,a)
    }
  }
  r.box(...t(0,2.41,.066),1.267,.164,.125,walnut,a)
  r.box(...t(0,1.72,.173),.411,.217,.057,gilt,a)
  r.sign(String(number),...t(0,1.72,.205),.366,.164,a,.06)
  r.box(...t(.382,1.091,.139),.074,.218,.067,brass,a)
  r.tube(t(.384,1.103,.153),t(.384,1.103,.244),.043,gilt,10,.052)
  if(wrong){
    r.box(...t(0,.021,.101),1.011,.04,.068,light(0xfdd78d,3.04,0),a)
    r.area(t(0,.074,.197),rot([1,0,0],a),[0,.112,0],0xffd692,8,false)
  }
}
export function sconce(r:Room,x:number,z:number,a:number){
  const t=local(x,z,a)
  r.box(...t(0,1.932,0),.152,.416,.065,gilt,a)
  r.tube(t(0,1.839,0),t(0,1.839,.219),.025,gilt)
  r.tube(t(0,1.871,.203),t(0,2.205,.203),.153,light(0xffbd68,4.738,0),12,.091)
  r.area(t(0,1.951,.259),rot([.426,0,0],a),[0,.423,0],0xffb462,9.1,false)
}
export function hotel(id:string){
  const n=hotelIDs.indexOf(id),r=new Room(id,{...profiles.hotel}),a=r.r
  if([0,2,9].includes(n))r.spec.h=7.8
  if([2,6,9,10].includes(n))r.spec.floor=material(0x975837,'woodfloor',2.47,.361,.27,0,0,.12)
  r.slab();r.rim(3,2.768)
  if([0,2,9].includes(n)){
    for(const side of [-1,1]){
      const x=side*6.812
      colonnade(r,x,0,4.3,4,.841,1.126,2.041,1.346,Q,marble,3.56)
      r.mass(x+side*1.611,3.733,0,4.411,.346,17.976,mahogany,0,63,true)
      rail(r,[x-side*.5,3.92,-8.911],[x-side*.5,3.92,8.911],.917,19,gilt)
      for(let i=-2;i<=2;i++){
        r.wall(x,4.3*i,.617,.634,marble,0,r.h-3.896,3.896)
        r.box(x,4.217,4.3*i,.789,.673,.812,gilt)
        const z=i*4.15
        hotelWall(r,10.94*side,z,3.35,Q)
        hotelDoor(r,10.74*side,z,-Q*side,307+Math.abs(i),i===1)
      }
      for(let i=-1;i<=1;i++)chandelier(r,side*3.05,i*6.45,5.03,1.22)
      prop(r,'plant',side*5.73,-6.48,0,0,16,1.9)
    }
    if(n===2||n===0){
      stepsWithRails(r,-3.87,5.421,2.743,23,3.906,8.086,marble,0)
      r.mass(-4.385,3.721,-4.746,4.1,.37,4.172,marble,0,63,true)
      prop(r,'piano',2.45,1.319,-.871)
      prop(r,'stool',1.41,2.008,-.871)
      if(n===0)tapeTable(r,-.721,-4.576)
      else landing(r,0,-8.29)
    }else{
      for(let i=0;i<24;i++){
        const a=i*TAU/24
        prop(r,'chair',Math.sin(a)*4.092,Math.cos(a)*4.092,a+Math.PI,0,i%6)
      }
      chandelier(r,0,0,1.34,1.64)
    }
  }else if([1,4,7,10,13].includes(n)){
    for(const s of [-1,1]){
      for(const j of [-1,0,1]){
        const z=j*6.812
        hotelWall(r,s*6.091,z,4.227,Q)
        sconce(r,s*5.913,z,-s*Q)
        if(j!==0||n!==7)prop(r,j===0?'piano':'sofa',s*4.994,z,-s*Q)
        else prop(r,'gurney',s*4.838,z,-s*Q)
        prop(r,'lamp',s*4.822,z+1.68)
        prop(r,'plant',s*8.114,z,.191)
      }
    }
    r.mass(0,.543,-2.817,5.8,1.086,.941,mahogany)
    r.box(0,1.145,-2.817,6.005,.127,1.03,marble,0,true,true)
    r.box(0,.916,-2.817,5.84,.053,.961,gilt)
    for(let i=-4;i<=4;i++){
      const x=i*.608
      r.box(x,.502,-2.339,.471,.601,.053,walnut)
      r.box(x,.505,-2.305,.417,.541,.043,mahogany)
      if(n===4||i===2)r.model('phone',x,1.212,-2.671,i*.059)
    }
    r.sign('RECEPTION',0,.549,-2.266,1.971,.303,0,.19)
    hotelWall(r,0,-5.97,6.53)
    for(let j=-2;j<=2;j++){
      if(n===4){
        for(let k=0;k<3;k++)r.model('clock',1.106*j,1.47+k*.826,-5.695,0)
      }else r.model('clock',1.106*j,2.341,-5.695,0)
    }
    chandelier(r,0,.29,3.016,1.14)
    chandelier(r,0,7.568,3.246)
    if(n===13||n===10)tapeTable(r,0,5.194,.092)
    else if(n===1)payphone(r,3.561,-4.322)
    else landing(r,0,6.871,Math.PI)
    if(n===7)for(let j=-1;j<=1;j++)prop(r,'cart',j*1.96,3.427,-.36)
  }else{
    const bedrooms=n===3||n===5||n===11||n===12
    for(const s of [-1,1]){
      const x=s*(bedrooms?2.876:2.121)
      for(let j=-2;j<=2;j++){
        const z=j*4.268
        hotelWall(r,x,z,3.031,Q)
        hotelDoor(r,x-.19*s,z-.379,-s*Q,n===12?418:438+j*2+s,n===12||j===1)
        sconce(r,x-.196*s,z+.858,-s*Q)
        if(bedrooms){
          prop(r,'bed',x+s*1.525,z,s*Q)
          if(n===5)r.model('clock',x+s*.307,1.684,z,s*Q)
          if(j%2)prop(r,'cabinet',x+s*4.868,z,-s*Q)
        }else{
          prop(r,n===8?'washer':'bookcase',x+s*.73,z,s*Q)
          if(n===8)prop(r,'cart',x+s*3.439,z+.451,0)
        }
      }
      for(const j of [-1,0,1])chandelier(r,s*7.69,j*7.33,3.091,.68)
    }
    for(let i=-2;i<=2;i++)chandelier(r,0,i*4.249,3.244,.771)
    if(n===6||n===3||n===11)tapeTable(r,-.94,-4.764,.18)
    else if(n===15)chairStack(r,0,0,31,r.h)
    else prop(r,n===8?'cart':'stool',0,1.605,-.34)
  }
  return r
}
