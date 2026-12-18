import {Room,place,aperture,type Zone} from './room'
import {profiles} from './profiles'
import {Q,TAU,rot,add,type V} from './math'
import {dark,concrete,brass,plaster,steelPipe,recolor,paint,material,wet,light,steel,tarnish,wood,trim,stone,ivory,marble,STYLE,black,cloth,leather} from './surfaces'
import {colonnade,rail,local,fixture,skylight,arch,stepsWithRails,beam,windowBank} from './architecture'
import {droppedPanel,prop,payphone,tapeTable,sockets,vent,drain} from './details'
import {drained,pool,poolLadder} from './pools'
import {pipe,valve} from './industrial'

const mint=recolor(ivory,0x75aaa1),ceramic=recolor(ivory,0xd3d9bf)
const teal=paint(0x134249),blue=paint(0x20557c),sunset=paint(0xdd3623),sand=paint(0xeec579)
const brick=material(0x905441,'brick',2.29,.836,.61,STYLE.brick)
const steelBlue=steel(0x2f5b60,.51),old=material(0xac9a71,'peel',2.45,.854,.61)

import {bathIDs,bathZone} from './sites'
function yard(r:Room){
  const a=r.r
  r.spec.h=4.825;r.spec.wall=brick
  r.spec.sun=[-.81,.439,.32];r.spec.daylight=[4.8,4.42,3.6]
  r.spec.sky=[.45,.517,.686];r.spec.tint=0xacc6ce;r.spec.fog=.0158
  r.spec.reverb=.17
  r.context.push({id:'dry-hall',x:1,z:0})
  r.ground(0,0,24,24,wet(recolor(stone,0x9a917d),.329))
  r.rim(3,2.682,brick,-1,7)
  r.ground(0,0,26,26,light(0xfff8ef,5.42,STYLE.sky),17.6,true,false,false)
  for(const side of [0,1,2]){
    const yaw=side*Q,t=local(0,0,yaw)
    r.plane(...t(0,11.176,-11.932),24,13.05,light(0xfef3ec,3.026,STYLE.sky),yaw,false,false)
    r.box(...t(0,4.864,-11.818),24,.176,.491,stone,yaw,true,true)
    for(let i=-2;i<=2;i++){
      const h=a.range(.349,3.714)
      if(i%2&&side!==1){
        r.box(...t(i*4.513,4.921+h*.5,-11.227),4.127,h,.621,brick,yaw,true,true)
        r.box(...t(i*4.513,4.991+h,-11.217),4.18,.176,.717,concrete,yaw)
        for(let j=-1;j<2;j++){
          r.box(...t(i*4.513+j*1.131,5.671,-10.891),.779,1.243,.061,teal,yaw)
          r.box(...t(i*4.513+j*1.131,5.671,-10.853),.038,1.243,.026,steelPipe,yaw)
        }
      }
      for(const sign of [-1,1]){
        const u=sign*(i*1.31+4.586)
        r.rust(...t(u,3.2,-11.742),.44,2.968,yaw)
      }
    }
  }
  for(let i=-3;i<=3;i++){
    const x=-7.418,z=i*3.12
    r.tube([x,.016,z],[x,2.141,z],.043,tarnish)
    if(i<3&&i!==-1){
      r.block(x,z+1.559,.124,3.123,0,2.18)
      for(let k=0;k<12;k++){
        const u=z+.264*k
        r.tube([x,.093,u],[x,2.054,u],.015,steelPipe,5)
        if(k%3===0)r.tube([x,.117,u],[x,2.083,Math.min(z+3.119,u+.973)],.013,tarnish,4)
      }
      for(const h of [.148,1.827,2.107])r.tube([x,h,z],[x,h,z+3.121],.029,tarnish)
    }
  }
  for(const [x,z]of [[-9.633,-5.217],[-8.887,4.242],[-2.718,9.304],[6.46,8.913],[8.249,-7.173],[-1.953,-9.875]]){
    r.model('tree',x,0,z,a()*TAU,a.int(64),[1.25,1.72,1.31])
    r.shade(x,z,1.819,1.841)
    r.block(x,z,.403,.396)
    r.scatter(x,z,2.38,357)
  }
  r.wall(-1.56,-4.383,7.156,.576,brick,0,3.27)
  r.tag('KEEP/GOING',-1.92,1.53,-4.083,4.24,1.954,0,0xeee3d1)
  r.tag('eye',1.129,1.938,-4.082,1.516,.773)
  r.box(-1.557,3.348,-4.382,7.316,.164,.712,concrete)
  r.lamp(1.053,-3.733,8.74,0xffad42,2.837)
  prop(r,'car',-.93,4.61,.321)
  for(const [x,z,n] of [[4.015,-5.049,4],[7.217,5.578,6],[-4.42,6.346,3]])for(let i=0;i<n;i++){
    prop(r,'pallet',x,z,.073*i,i*.163)
  }
  for(let i=0;i<4;i++)prop(r,'barrel',i*.734-2.213,-3.483,a()*TAU)
  for(const sign of [-1,1]){
    const z=sign*7.729
    r.tube([4.947,0,z],[4.947,7.417,z],.112,wood)
    r.box(4.947,7.19,z,2.153,.138,.179,wood)
    r.block(4.947,z,.217,.217)
    for(const dx of [-.769,-.311,.372,.862]){
      r.tube([4.947+dx,7.19,z],[4.947+dx,7.391,z],.069,teal)
    }
  }
  for(const dx of [-.769,-.311,.372,.862])r.wire([4.947+dx,7.351,-7.729],[4.947+dx,7.351,7.729],a.range(1.234,2.987),.023)
  const junk=[[-2.21,-3.236],[2.638,-4.831],[8.629,-5.641],[-3.654,5.016]]
  for(const [x,z] of junk){
    for(let i=0;i<57;i++){
      const h=a.range(.025,.178)
      r.box(x+a.range(-1.47,1.47),h/2,z+a.range(-.73,.71),a.range(.052,.328),h,a.range(.05,.233),i%3?brick:stone,a()*TAU)
    }
    r.scatter(x,z,2.54,423,1)
  }
  r.scatter(10.613,2.61,2.02,771)
}
function entrance(r:Room){
  r.slab();r.rim()
  for(const s of [-1,1]){
    r.wall(s*5.35,-1.524,6.467,.586,s<0?old:r.spec.wall)
    r.wall(s*6.472,5.762,.565,6.161)
    for(let i=-2;i<=2;i++){
      r.lamp(4.831*s,i*4.215,i%2?15:25,0xffefbc)
      if(i%2===0)r.lamp(9.684*s,i*4.214,9,0xffdea8)
    }
    r.box(s*5.351,1.108,-1.212,6.478,.181,.074,teal)
    r.box(s*5.351,.967,-1.212,6.478,.085,.074,sunset)
  }
  r.box(0,2.592,-1.546,4.321,.692,.538,teal,0,true,true)
  r.sign('MORROW  ·  BATHS',0,2.594,-1.256,4.218,.567,0,.527)
  r.sign('POOL   02    ↑',3.483,1.577,-1.178,1.737,.396,0,.215)
  r.tag('TURN BACK',-4.543,1.846,-1.166,2.47,1.127,0,0x141410)
  r.lamp(0,4.55,29);r.lamp(0,-5.43,23,0xaddaef)
  r.lamp(0,-10.213,34,0xd1f9ff)
  for(let x=-2;x<=2;x++)r.box(x*2.113,.003,-7.173,2.11,.007,9.492,wet(mint,.32))
  for(const s of [-1,1]){
    prop(r,'bench',s*4.16,-5.217,Q)
    prop(r,'bin',s*5.02,-3.212)
    for(let j=-1;j<=1;j++)prop(r,'locker',s*5.351,-8.316+j*.596,-s*Q)
  }
  droppedPanel(r,-2.93,1.23)
  r.scatter(3.16,-2.88,2.476,164,1)
}
export function baths(id:string){
  const zone=bathZone(id),title=['Morrow Baths','The Old Pool','The Works Yard','Filtration','Changing Rooms','The Showers','Pool 02','The Lantern Bath'][bathIDs.indexOf(id)]
  const r=new Room(id,{...profiles[zone],name:title})
  switch(id){
    case 'morrow':entrance(r);break
    case 'dry-hall':drained(r,true);break
    case 'works-yard':yard(r);break
    case 'filtration':tanks(r);break
    case 'lockers-east':change(r);break
    case 'washroom':showers(r);break
    case 'deep-end':deepEnd(r);break
    case 'lantern-bath':{const bath=pool('rose');bath.id=id;bath.spec.name=title;lanterns(bath);return bath}
  }
  return r
}

function tanks(r:Room){
  r.spec.h=6.216
  r.spec.wall=old
  r.worn=true
  r.slab();r.rim()
  for(const s of [-1,1]){
    for(let j=-1;j<=1;j++){
      const x=5.25*s,z=j*5.913
      const hue=s<0?steelBlue:tarnish
      r.tube([x,0,z],[x,3.964,z],1.716,hue,24)
      r.tube([x,3.962,z],[x,4.386,z],1.716,steelPipe,24,.851)
      r.tube([x,4.379,z],[x,4.415,z],.869,dark,20,.718)
      r.block(x,z,3.462,3.464,0,4.38)
      r.shade(x,z,2.941,2.961,.724)
      r.box(x,2.116,z,2.354,3.776,2.411,concrete,0,false,true)
      for(const h of [.137,.527,2.31,3.673]){
        r.tube([x,h,z],[x,h+.13,z],1.784,steelPipe,24)
        for(let i=0;i<14;i++){
          const a=i*TAU/14
          r.box(x+1.787*sin(a),h+.081,z+1.787*cos(a),.052,.051,.061,brass,a)
        }
      }
      const t=local(x,z,-s*Q)
      pipe(r,t(0,4.394,0),t(0,5.166,0),.319,steelPipe,1)
      pipe(r,t(0,5.166,0),t(0,5.166,2.378),.314,steelPipe,2)
      pipe(r,t(0,.297,2.378),t(0,5.163,2.378),.249,s<0?teal:paint(0x94351d),5)
      valve(r,...t(0,1.342,2.736),.356,-s*Q)
      const [wx,,wz]=t(0,0,2.391)
      r.block(wx,wz,.576,.556)
      r.sign('V 0'+(j+2),...t(.806,2.075,1.818),.817,.318,-s*Q)
      r.lamp(x-s*3.292,z,28,0xffd691,4.813,Q)
      r.lamp(x+s*3.839,z,24,0xa4ded9,4.632)
      r.leaks.push(place(x-s*2.812,z+.445,2.317))
      r.scatter(x-.464*s,z-1.872,1.52,218)
    }
    for(const dx of [-.66,-.38,.096,.61]){
      const x=8.761*s+dx
      pipe(r,[x,3.171,-11.569],[x,3.171,11.569],dx<0?.142:.198,dx<0?steelPipe:tarnish,8)
    }
  }
  r.wall(0,4.615,2.22,.353,old,0,2.824)
  r.tag('THIS/WAY',0,1.54,4.809,1.946,1.268,0,0x5e2116)
  r.sign('POOL   02   ←',0,2.52,4.813,1.963,.374,0,.364)
  r.wall(0,-4.311,1.761,.381,brick,0,2.472)
  r.rust(0,1.11,-4.096,1.477,2.22)
  r.sign('TO SHOWERS   ↑',0,3.037,-11.694,2.944,.65,0,.318)
  r.lamp(0,-11.113,36,0x97eeef,3.362)
  prop(r,'dolly',-1.217,7.516,.861)
  prop(r,'carton',2.176,8.57,.313)
  tapeTable(r,-.04,.418,.175)
  r.scatter(.055,6.348,2.416,482,1)
}
const {sin,cos}=Math
function change(r:Room){
  r.spec.sun=undefined;r.spec.daylight=undefined;r.spec.water=undefined;r.spec.sky=[.135,.18,.216]
  r.spec.h=3.078;r.spec.wall=mint;r.spec.floor=wet(ceramic,.59)
  r.slab();r.rim(3,2.317)
  for(const s of [-1,1]){
    const x=s*4.693
    for(let j=-2;j<=2;j++){
      const z=j*4.306
      r.wall(x,z,5.79,.229,mint)
      for(let k=-3;k<=3;k++){
        const xx=x+k*.589
        prop(r,'locker',xx,z+.421,0,0,13+k)
        if((j*3+k+s)%9===0)r.sign('POOL 02',xx,1.237,z+.725,.423,.124)
      }
      prop(r,'bench',x,z+1.771,Math.PI)
      r.lamp(x-s*2.144,z+1.956,14,0xd9faff)
      r.lamp(x+s*4.78,z+1.35,12,0xbbdbd1)
      if(j%2===0){
        r.model('mug',x+.548,.445,z+1.721)
        r.box(x,.497,z+1.777,.414,.177,.537,cloth(0xad3932))
      }
    }
  }
  for(let j=-2;j<=2;j++)r.lamp(0,j*4.49,11,0xf9ecd3,r.h-.076,Q)
  r.sign('POOL   02    ↑',0,2.522,-11.721,2.371,.325,0,.384)
  r.ground(0,0,1.06,23.842,wet(mint,.61),.007,false,false)
  r.scatter(1.627,1.345,1.13,116,1)
}
function showers(r:Room){
  r.spec.h=4.32;r.spec.wall=ceramic;r.spec.sun=[-.41,.884,.23]
  r.spec.water=.048
  r.rim(3,2.523)
  r.ground(0,0,24,24,wet(mint,.586))
  skylight(r,0,-2.76,3.32,13.031,plaster,steelPipe,1.461)
  for(const s of [-1,1]){
    const x=s*5.852
    r.wall(x,0,.296,16.436,mint)
    for(let j=-3;j<=3;j++){
      const z=j*2.237
      const t=local(x,z,-s*Q)
      r.wall(x-s*1.34,z-1.107,2.476,.148,ceramic,0,2.232)
      r.tube(t(0,1.038,.247),t(0,2.374,.247),.029,steelPipe)
      r.tube(t(0,2.364,.247),t(0,2.411,.97),.031,steelPipe)
      r.tube(t(0,2.326,.96),t(0,2.403,.96),.124,steelPipe,12,.04)
      r.tube(t(0,1.104,.13),t(0,1.104,.334),.076,brass,14)
      if((j+s)%3!==0)r.leaks.push(place(x-s*.962,z,2.319))
      r.lamp(x-s*2.169,z,9.67,0xa1e7f2,3.783,Q,.862,.362)
      if(j%2===0)r.lamp(x+s*2.91,z,19,0xfff3cd,3.783)
    }
    r.wall(x-s*1.34,7.826,2.476,.148,ceramic,0,2.232)
    prop(r,'bench',x+2.971*s,2.49,-s*Q)
    for(let j=-2;j<=2;j++)r.box(s*1.793,.087,1.467*j,.174,.175,1.431,ceramic)
  }
  r.ground(0,0,3.481,7.32,material(0x88cbd8,'tile',1,.064,.067,STYLE.water),.048,false,true,false)
  r.sign('POOL   02    ↑',0,3.231,-11.707,3.523,.713,0,.41)
  r.floats.push(place(-.621,-2.216,.075))
  payphone(r,-2.736,8.946,.215)
}

// The spectator aisle is dry and sits 1.94 m below the main deck. The panes
// face into the same basin you can look down into from the upper walkway.
function deepEnd(r:Room){
  const depth=1.944
  const bone=recolor(ivory,0xe5e6d6),aqua=recolor(ivory,0x62aca6),lane=recolor(ivory,0x174c62)
  const pane=material(0x52b0b3,'tile',1.8,.082,.033,STYLE.glassPool)
  const frame=steel(0x586b67,.327),coral=paint(0xbc4034)
  const top=8.7
  r.spec.h=top;r.spec.water=.023;r.spec.depth=depth+.023;r.spec.wall=bone
  r.spec.sun=[-.43,.814,.296];r.spec.fog=.024
  r.rim(3,2.89)
  aperture(r,-.5,0,16,15,0,wet(bone,.68),false)
  skylight(r,-1.25,-.13,15.82,13.92,plaster,steelPipe,1.47)
  r.ground(-2.55,0,11.9,15,aqua,-depth)
  r.ground(5.45,0,4.1,15,wet(bone,.17),-depth)
  r.pits.push({x:-.5,z:0,w:16,d:15,y:-depth})
  for(const [x,z,w,ang]of [[-.5,-7.5,16,0],[-.5,7.5,16,Math.PI],[-8.5,0,15,Q],[7.5,0,15,-Q]]){
    const t=local(x,z,ang)
    r.plane(...t(0,-depth/2,0),w,depth,bone,ang)
    r.box(...t(0,-.289,.021),w,.151,.027,lane,ang)
    r.box(...t(0,.016,-.059),w,.038,.14,lane,ang)
    const [cx,,cz]=t(0,0,-.121)
    r.block(cx,cz,w,.242,-depth-.05,0,ang,true)
  }
  rail(r,[-8.56,0,-7.58],[7.59,0,-7.58],.96,12,frame)
  rail(r,[7.59,0,-7.58],[7.59,0,7.58],.96,11,frame)
  rail(r,[-8.56,0,-7.58],[-8.56,0,7.58],.96,11,frame)
  rail(r,[-8.56,0,7.58],[4.09,0,7.58],.96,10,frame)
  rail(r,[6.81,0,7.58],[7.59,0,7.58],.96,1,frame)
  rail(r,[3.4,0,-7.52],[3.4,0,7.52],.96,10,frame)
  stepsWithRails(r,5.45,4.026,2.78,12,depth,3.474,bone,Math.PI,-depth)
  for(const side of [-1,1]){
    const x=5.45+side*1.436
    r.mass(x,-depth/2,5.763,.164,depth,3.474,bone,0,31,true)
    r.block(x,5.763,.17,3.474,-depth,.52)
  }
  r.block(3.4,0,.174,15,-depth,.013)
  r.box(3.4,-depth+.139,0,.228,.278,15,bone,0,true,true)
  r.box(3.4,-.068,0,.234,.159,15,frame)
  for(let j=0;j<6;j++){
    const z=j*2.5-6.25
    r.plane(3.4,-.91,z,2.45,1.58,pane,Q,false,false)
    r.box(3.4,-.91,z-1.233,.206,1.77,.121,frame,0,true,true)
    if(j<4){
      for(const s of [-1,1])for(const y of [-.183,-1.59])
        r.tube([3.499,y,z-1.233+s*.028],[3.523,y,z-1.233+s*.028],.013,steelPipe,6)
      r.plane(7.488,-.58,z,1.58,.106,light(0xf9eddb,2.18),-Q,false,false)
      r.area([7.458,-.64,z],[0,0,1.64],[0,.174,0],0xf9e5bd,6.71,false)
    }
    r.box(-8.475,-1.27,z,.058,.326,.611,steelBlue)
    r.area([-8.438,-1.27,z],[0,0,-.514],[0,.258,0],0x65fff1,5.26)
  }
  for(let j=0;j<4;j++){
    const x=-7.0125+j*2.975
    r.box(x,-depth+.011,0,.206,.018,13,lane)
    for(const s of [-1,1]){
      r.box(x,-depth+.017,s*6.44,1.13,.017,.15,lane)
      r.box(x,-1.056,s*7.474,.206,1.63,.046,lane)
      r.box(x,-1.064,s*7.469,.94,.166,.037,lane)
    }
    if(j>0){
      const line=x-1.4875
      r.tube([line,.052,-7.5],[line,.052,7.5],.012,steelPipe,6)
      for(let i=0;i<58;i++){
        const z=i*.251-7.26
        r.tube([line,.052,z],[line,.052,z+.196],.059,Math.floor(i/3)%2?sand:coral,8)
      }
    }
  }
  r.ground(-2.55,0,11.888,14.999,material(0x6bc8bc,'tile',1,.06,.037,STYLE.water),.023,false,true,false)
  for(const s of [-1,1]){
    for(let i=-2;i<=2;i++){
      const x=s*9.761,z=i*4.431
      r.wall(x,z,.381,.786,bone)
      r.box(x,1.127,z,.407,.074,.807,teal)
      r.tube([x,top-.41,z],[x*.67,top-2.11,z],.13,frame,8)
      r.area([x-s*.22,3.052,z],[0,0,s*.383],[0,1.23,0],0xfdeabc,3.154)
      if(s===1)continue
      r.box(0,top-.22,z,19.65,.42,.2,frame,0,true,true)
      r.box(0,top-2.106,z,19.65,.172,.141,frame,0,true,true)
      for(let k=0;k<12;k++)r.tube([-9.66+1.61*k,top-.34-(k%2)*1.76,z],[-8.05+1.61*k,top-2.1+(k%2)*1.76,z],.051,frame,6)
    }
    const z=4.65*s
    r.tube([-9.76,3.85,z],[9.76,3.85,z],.012,frame)
    for(let j=-20;j<=20;j++){
      r.plane(j*.461,3.674,z,.357,.35,j%2?sand:teal,0,false,false)
      r.plane(j*.461,3.44,z,.163,.117,j%2?sand:teal,0,false,false)
    }
    poolLadder(r,-8.46,s*3.14,Q,0,1.49)
  }
  // High diving platform, impossible to use since someone took away the steps.
  r.mass(-4.041,1.87,-8.683,1.15,3.74,1.13,bone)
  r.mass(-4.041,3.733,-7.02,1.746,.294,4.723,bone)
  r.box(-4.041,3.91,-5.174,.821,.062,2.684,coral)
  for(const side of [-1,1]){
    const x=-4.041+.821*side
    rail(r,[x,3.88,-9.23],[x,3.88,-4.782],.99,4,teal)
    for(let j=0;j<5;j++)r.box(x-.821*side,.76+j*.38,-9.264,1.15,.188,.036,aqua)
  }
  r.perches.push(place(-4.036,-4.37,3.997))
  r.sign('02',.238,4.77,-11.643,3.111,2.621,0,.09)
  r.sign('VIEWING   ↓',5.45,2.824,6.6,2.262,.447)
  for(const x of [4.46,6.44])r.tube([x,3.044,6.6],[x,top,6.6],.011,frame)
  for(const [x,z] of [[-6.818,2.486],[-.947,1.528],[1.924,-5.083],[-4.151,-2.587],[1.816,3.358],[-1.032,-.354],[-6.86,4.617],[-3.923,2.088]])r.floats.push(place(x,z,.097,r.r()*TAU))
  prop(r,'bench',-8.443,9.613,.124)
  prop(r,'bench',8.74,-8.981,-Q*.56)
  r.model('mug',-8.638,.455,9.736)
}

function lanterns(r:Room){
  // Repeating discs carry the stained-glass pattern down to the water.
  for(let j=0;j<8;j++){
    const angle=(j+.5)*TAU/8,x=sin(angle)*6.527,z=cos(angle)*6.527
    const y=j%2?4.609:5.65
    r.tube([x,y+.33,z],[x,r.h,z],.015,brass)
    r.tube([x,y-.311,z],[x,y+.311,z],.223,light(0xffcd85,2.6),12,.17)
    for(const s of [-1,1])r.tube([x,y+s*.309-.043,z],[x,y+s*.309+.043,z],.24,brass,12,.186)
    r.area([x,y-.362,z],[.341,0,0],[0,0,.341],0xffcc83,9.43,false)
  }
  r.floats.length=0
  r.floats.push(place(-2.92,-2.56,.277,.67),place(-.47,-3.96,.26,-.61))
}
