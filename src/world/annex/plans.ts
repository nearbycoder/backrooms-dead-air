// All plans are in metres. Exterior passage lanes are reserved by the common
// rim. These builders own the inner twenty metres and produce physical routes.
import {Build} from './fabric'
import {arch,local,rail,stepsWithRails} from '../architecture'
import {Q,TAU,turn,type P,type V} from '../math'
import {aperture,place} from '../room'
import {steelPipe,stone,paint,plaster,steel,brass,concrete,light} from '../surfaces'
const {sin,cos,PI}=Math
type Plan=(b:Build)=>void

// Connect adjacent grid cells with a biased spanning tree. Extra passages
// beyond the tree and changes of cell width break up straight maze corridors.
const offices:Plan=b=>{
  const a=b.rng,n=a.pick([3,4,5]),m=a.pick([3,4,5])
  const xs=Array.from({length:n+1},(_,i)=>-9.25+i*18.5/n+(i&&i<n?a.range(-.72,.72):0))
  const zs=Array.from({length:m+1},(_,j)=>-9.25+j*18.5/m+(j&&j<m?a.range(-.72,.72):0))
  const sets=Array.from({length:n*m},(_,i)=>i)
  const leader=(i:number):number=>sets[i]===i?i:sets[i]=leader(sets[i])
  const edges:{u:number,v:number,x:number,z:number,w:number,t:number,k:number}[]=[]
  const bias=a.range(.62,1.48)
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
    const u=i+j*n
    if(i+1<n)edges.push({u,v:u+1,x:xs[i+1],z:(zs[j]+zs[j+1])/2,w:zs[j+1]-zs[j],t:Q,k:a()*bias})
    if(j+1<m)edges.push({u,v:u+n,x:(xs[i]+xs[i+1])/2,z:zs[j+1],w:xs[i+1]-xs[i],t:0,k:a()})
  }
  for(const {u,v,x,z,w,t} of edges.sort((e,f)=>e.k-f.k)){
    if(leader(u)!==leader(v)){
      sets[leader(u)]=leader(v)
      if(w>3.1&&a()<.31)b.gate(x,z,w,t,a.range(1.39,2.16),a.range(-.53,.53),.282)
      continue
    }
    if(a()<.18)continue
    b.span(x,z,w+.09,t,Math.min(.53,b.thickness))
  }
  for(let i=0;i<4;i++){
    const t=local(0,0,i*Q),w=a.range(5.8,13.4),[x,,z]=t(a.sign()*(9.24-w/2),0,-9.25)
    if(a()<.63)b.gate(x,z,w,i*Q,a.range(1.81,3.46),a.range(-2,2))
    else b.span(x,z,w,i*Q)
  }
}

// Shrinking chambers nested on unrelated centres with a turn between doors.
const matryoshka:Plan=b=>{
  const a=b.rng,levels=a.pick([2,3])
  let side=a.int(4)
  for(let i=0;i<levels;i++){
    const w=18.46-i*5.853-a.range(.14,1.81),d=18.4-i*5.747-a.range(.28,1.79)
    const x=a.range(-.72,.72),z=a.range(-.72,.72),u=(side+1+a.int(3))%4
    for(let j=0;j<4;j++){
      const span=j%2?d:w,length=j%2?w:d,t=local(x,z,j*Q),[px,,pz]=t(0,0,-length*.5)
      if(j===side||j===u)b.gate(px,pz,span,j*Q,a.range(1.64,Math.min(3.74,span-.7)),a.range(-.34,.34)*span,.367,j===u)
      else if(a()<.31)b.span(px,pz,span*.57,j*Q,.367)
      else b.span(px,pz,span,j*Q,.367)
    }
    side=(u+2)%4
  }
}

// Pairs of canted fins switch the route from one aisle to the next.
const butterfly:Plan=b=>{
  const a=b.rng,n=a.pick([3,4,5]),pitch=15/(n-1),phase=a.sign()
  for(let i=0;i<n;i++){
    const z=-7.52+i*pitch
    for(const sign of [-1,1]){
      const flip=phase*(i%2?-1:1),x=sign*a.range(4.37,5.97)
      if(a()<.14){b.pier(x,z,a.range(1.16,2.35),2.36,Q*.37);continue}
      const w=a.range(5.53,8.28),ang=flip*sign*a.range(.22,.58)
      if(a()<.28)b.gate(x,z,w,ang,a.range(1.61,2.59),w*a.range(-.29,.29),.47)
      else b.span(x,z,w,ang,a.range(.31,1.046))
    }
    if(a()<.54)b.pier(a.range(-.55,.55),z+phase*.75,a.range(.54,1.463),a.range(.82,1.674),Q*.5)
  }
}

// Alternating teeth define a slalom. A few teeth conceal a direct shortcut.
const comb:Plan=b=>{
  const a=b.rng,n=a.pick([4,5,6]),length=16.7/(n-1)
  const skip=a.int(n)
  for(let i=0;i<n;i++){
    const s=i%2?-1:1,z=i*length-8.35+a.range(-.412,.412)
    const w=a.range(8.1,16.1),x=s*(9.424-w*.5)
    if(i===skip||a()<.32)b.gate(x,z,w,0,a.range(1.32,2.73),s*a.range(-3.348,2.713))
    else b.span(x,z,w,0)
    if(a()<.68)b.span(s*(9.424-w),z+a.sign()*length*.231,length*.54,Q,.488)
    if(w<11.8)b.pier(-s*6.96,z,a.range(.7,1.711),a.range(.76,2.195),0,b.height,a()<.41)
  }
}

// Long central concourse divided by inset shopfronts, with rooms behind.
const concourse:Plan=b=>{
  const a=b.rng,divide=a.range(-1.073,1.073)
  for(const s of [-1,1]){
    const aisle=a.range(2.26,4.25),x=s*aisle+divide,n=a.pick([3,4,5])
    const edges=Array.from({length:n+1},(_,i)=>-9.113+18.226*i/n+(i&&i<n?a.range(-.489,.489):0))
    for(let i=0;i<n;i++){
      const z=(edges[i]+edges[i+1])/2,w=edges[i+1]-edges[i],dx=a.range(-.426,.672)
      if(a()<.87)b.gate(x+s*dx,z,w,Q,Math.min(w-.61,a.range(1.524,3.01)),a.range(-.42,.42),.315,a()<.46)
      if(i===0||a()<.81){
        const d=a.range(2.76,9.5-Math.abs(x))
        b.span(x+s*d*.5,edges[i],d,0,.37)
      }
    }
    b.span(x+s*1.74,9.113,3.521,0,.355)
  }
  for(let i=0;i<4;i++)if(a()<.7)b.pier(divide+a.range(-.7,.7),i*4.63-6.881,a.range(.72,1.353),a.range(1.14,2.633))
}

// Partially disassembled rotunda. Doors never need to line up.
const rotunda:Plan=b=>{
  const a=b.rng,n=a.pick([7,8,9,10]),radius=a.range(6.07,8.34),phase=a.range(-.54,.54)
  const x=a.range(-1.22,1.22),z=a.range(-1.13,1.13),chord=2*radius*sin(PI/n)
  for(let j=0;j<n;j++){
    const yaw=j*TAU/n+phase
    const t=local(x,z,yaw),[u,,v]=t(0,0,-radius*cos(PI/n))
    if(j%(n>>1)===0||a()<.24)b.gate(u,v,chord,yaw,a.range(1.52,2.76),a.range(-.43,.43),.358,true)
    else if(a()<.84)b.span(u,v,chord+.175,yaw)
    if(a()<.53){
      const [cx,,cz]=t(0,0,-radius*.434)
      b.pier(cx,cz,a.range(.716,1.401),a.range(.724,1.637),yaw,b.height,a()<.68)
    }
    if(a()<.34){
      const [cx,,cz]=t(0,0,-radius-1.15)
      b.span(cx,cz,a.range(1.27,3.47),yaw+Q,.536)
    }
  }
  if(a()<.66)b.pier(x,z,a.range(1.12,2.39),a.range(1.37,2.1),phase,a.range(.913,2.176))
}

// Square spiral with an uneven winding pitch and one or more breaks.
const spiral:Plan=b=>{
  const a=b.rng,spacing=a.range(2.497,3.88),spin=a.sign()
  const x0=-a.range(6.012,9.681),z0=-a.range(5.232,9.52)
  const p:P=[x0*spin,z0]
  const lengths=[a.range(6.09,9.736)-x0,a.range(6.12,9.54)-z0]
  for(let i=0;i<14;i++){
    const direction=i*Q,w=lengths[i%2]
    if(w<2.081)break
    const x=p[0]+spin*w*cos(direction),z=p[1]+w*sin(direction)
    if(w>4.3&&a()<.57)b.gate((x+p[0])*.5,(z+p[1])*.5,w,i%2?Q:0,a.range(1.46,2.723),a.range(-.36,.36)*w)
    else b.between(...p,x,z)
    p[0]=x;p[1]=z
    if(i>0)lengths[i%2]-=spacing+a.range(-.586,.611)
  }
  for(let i=0;i<3;i++)if(a()<.72)b.pier(spin*-.5*(9.8-x0),a.range(-8.44,8.53),a.range(.54,1.03),a.range(.728,2.215))
}

// A variable matrix of freestanding rooms with missing corners and links.
const boxes:Plan=b=>{
  const a=b.rng,n=a.pick([2,3]),m=a.pick([2,3]),sx=19.32/n,sz=19.32/m
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    const x=(i-(n-1)*.5)*sx,z=(j-(m-1)*.5)*sz,w=sx-a.range(1.486,2.728),d=sz-a.range(1.56,2.731)
    const gate=a.int(4)
    if(a()<.26){b.pier(x,z,w*.7,d*.6,a.range(-.43,.43));continue}
    for(let k=0;k<4;k++){
      const yaw=k*Q,span=k%2?d:w,thick=k%2?w:d
      const [cx,,cz]=local(x,z,yaw)(0,0,-thick*.5)
      if(k===gate||a()<.267)b.gate(cx,cz,span,yaw,Math.min(span-.46,a.range(1.33,2.183)),span*a.range(-.22,.22),.246,a()<.231)
      else if(a()<.874)b.span(cx,cz,span,yaw,.247)
    }
  }
}

// Offset arcade paths with intervals of open sky between overhead bridges.
const viaduct:Plan=b=>{
  const a=b.rng
  const rows=a.pick([2,3,4]),pitch=13.481/(rows-1),full=b.height>3.33
  for(let j=0;j<rows;j++){
    const x=pitch*j-6.732+a.range(-.61,.61),count=a.pick([3,4,5])
    const w=a.range(.443,1.354),d=a.range(.589,1.426)
    const zs=Array.from({length:count+1},(_,i)=>-8.941+17.882*i/count+a.range(-.55,.55))
    for(let i=0;i<=count;i++){
      const z=zs[i]
      b.pier(x,z,d,w,Q)
      if(i>=count)continue
      const span=zs[i+1]-z,c=z+span*.5
      if(a()<.203)b.span(x,c,span,Q,w*.89)
      else if(full)arch(b.r,x,c,(span-d)*.5,2.13,Math.min(1.57,b.height-2.26,(span-d)*.64),w,Q,b.pillar,b.height,8)
      else b.r.wall(x,c,span,w,b.pillar,Q,b.height-2.17,2.17,null)
    }
  }
}

// Four-sided windmill runs with a changing central void.
const windmill:Plan=b=>{
  const a=b.rng,size=a.range(1.52,4.41),phase=a.range(-.27,.27)
  for(let i=0;i<4;i++){
    const yaw=phase+i*Q,t=local(0,0,yaw)
    const near=-a.range(6.31,9.13),far=a.range(.73,size+.416)
    const [x,,z]=t((near+far)*.5,0,-size)
    if(a()<.59)b.gate(x,z,far-near,yaw,a.range(1.36,2.73),a.range(-1.52,1.52))
    else b.span(x,z,far-near,yaw)
    const [u,,v]=t(a.range(-2.23,2.13),0,-size-a.range(2.234,4.19))
    b.span(u,v,a.range(2.419,7.341),yaw+a.range(-.331,.331),a.range(.428,1.376))
    if(a()<.64){
      const [px,,pz]=t(near,0,-size-1.435)
      b.pier(px,pz,a.range(.723,1.426),a.range(1.26,2.195),yaw)
    }
  }
}

// A fan of bays flaring out from one corner. Terminate alternating leaves at
// a second, curved row of short walls to interrupt sight lines.
const fan:Plan=b=>{
  const a=b.rng,n=a.pick([5,6,7,8]),x=a.range(-2.5,2.5),z=a.range(5.372,8.93)
  const breadth=a.range(1.62,2.32)
  for(let i=0;i<n;i++){
    const yaw=(i/(n-1)-.5)*breadth,t=local(x,z,yaw)
    const r0=a.range(2.485,6.812)
    const r1=Math.min((z+9.2)/cos(yaw),(9.2-Math.sign(yaw)*-x)/Math.max(.05,Math.abs(sin(yaw))))-a.range(.02,1.762)
    const [px,,pz]=t(0,0,-(r0+r1)/2)
    if(r1-r0>3.76&&a()<.57)b.gate(px,pz,r1-r0,yaw+Q,a.range(1.31,2.143),a.range(-.273,.273)*(r1-r0),.329)
    else b.span(px,pz,Math.max(1.353,r1-r0),yaw+Q,.431)
    const [u,,v]=t(a.sign()*.78,0,-r1)
    b.span(u,v,a.range(1.627,3.784),yaw,.503)
  }
  b.pier(x,z,a.range(1.498,3.45),a.range(1.19,2.39),0,b.height,a()<.5)
}

// A dense structural grid interrupted by diagonally fused pairs.
const forest:Plan=b=>{
  const a=b.rng,n=a.pick([4,5,6]),m=a.pick([4,5,6])
  const axis=a.range(.072,.464),round=a()<.37,aligned=a()<.58
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
    if(a()<.244)continue
    const x=-8.358+16.716*i/(n-1)+a.range(-.372,.372),z=-8.36+16.72*j/(m-1)+a.range(-.375,.375)
    const w=a.range(.62,2.16),d=a.range(.648,1.984)
    const yaw=aligned?axis:axis+a.range(-.719,.719)
    b.pier(x,z,w,d,yaw,b.height,round&&i%2===0)
    if(j<m-1&&i<n-1&&a()<.165)b.between(x,z,x+16.716/(n-1),z+16.72/(m-1),a.range(.27,.69))
  }
}

// Divergent four-way intersections with an inner bypass.
const spurs:Plan=b=>{
  const a=b.rng,x=a.range(-2.42,2.42),z=a.range(-2.4,2.55),ang=a.range(-.287,.278)
  for(let i=0;i<4;i++){
    const yaw=ang+i*Q,t=local(x,z,yaw)
    const span=a.range(3.361,5.91)
    for(const sign of [-1,1]){
      const start=a.range(1.79,4.71)
      const [endpointX,,endpointZ]=t(sign*span*.5,0,-9.51)
      const end=9.38-Math.max(0,Math.abs(endpointX)-9.43,Math.abs(endpointZ)-9.43)
      const [px,,pz]=t(sign*span*.5,0,-(start+end)/2)
      if(end-start>3.67&&a()<.568)b.gate(px,pz,end-start,yaw+Q,1.641,a.range(-.678,.678),.437)
      else b.span(px,pz,Math.max(1.2,end-start),yaw+Q,.445)
    }
    const [lx,,lz]=t(5.86,0,-5.91)
    b.pier(lx,lz,a.range(1.16,3.224),a.range(1.26,4.056),yaw+a.range(-.44,.44))
  }
  if(a()<.651)b.pier(x,z,a.range(1.06,2.1),1.297,ang+PI/4)
}

// Chevron plan. Thin portions are half walls, the rest reach the ceiling.
const fault:Plan=b=>{
  const a=b.rng,rows=a.pick([3,4]),n=a.pick([4,5,6])
  for(let j=0;j<rows;j++){
    let x=-9.337,z0=j*14/(rows-1)-7,z=z0+a.range(-1.718,1.718)
    const entrance=a.int(n)
    for(let i=0;i<n;i++){
      const end=-9.337+18.674*(i+1)/n+a.range(-.36,.36),ez=z0+a.range(-2.156,2.156)
      const w=Math.hypot(end-x,ez-z)
      if(entrance===i&&w>2.59)b.gate((x+end)/2,(z+ez)/2,w,Math.atan2(z-ez,end-x),1.58,0,.387)
      else if(i!==entrance&&a()<.854)b.between(x,z,end,ez,a.range(.341,.941),a()<.23?a.range(.98,1.473):b.height)
      x=end;z=ez
    }
  }
}

// Staggered registers flank sunken-looking transverse beams.
const terraces:Plan=b=>{
  const a=b.rng,n=a.pick([3,4,5]),m=a.pick([3,4])
  const h=a.range(.866,1.585)
  for(let i=0;i<n;i++){
    const z=i*15.72/(n-1)-7.86
    const axis=a.sign()*a.range(0,.211)
    for(let j=0;j<m;j++){
      const w=a.range(1.764,18.73/m)
      const x=18.1*(j+.5)/m-9.05+a.range(-.371,.372)
      const yaw=j===0&&i%2?Q+axis:axis
      if(a()<.179)continue
      const d=a.range(.69,1.674)
      b.span(x,z,w,yaw,d,a()<.48?h:b.height)
      if(i!==n-1&&a()<.439)b.pier(x,z+2.08,.693,d*.8)
    }
    const height=b.height-.39
    b.r.mass(0,height,z,19.21,.747,.68,b.pillar,0,47)
  }
}

// Walled gallery crossed by two angled strips on different alignments.
const diagonal:Plan=b=>{
  const a=b.rng,yaw=a.range(.486,1.093),t=local(0,0,yaw)
  const count=a.pick([3,4,5])
  for(let i=0;i<count;i++){
    const offset=-7.18+i*14.36/(count-1)+a.range(-.59,.59)
    const radius=(10.483-Math.abs(offset)*.697)*1.164
    const width=2*radius
    const [x,,z]=t(0,0,offset)
    b.gate(x,z,width,yaw,a.range(1.86,3.661),width*a.range(-.33,.33),a.range(.331,.768),a()<.35)
    if(i===count-1)continue
    const [cx,,cz]=t(a.range(-.6,.6)*radius,0,offset+7.18/(count-1))
    b.span(cx,cz,a.range(1.56,14.36/(count-1)+.16),yaw+Q,.483)
  }
  for(const x of [-7.6,7.6])for(const z of [-7.6,7.6])if(a()<.61)b.pier(x,z,a.range(.83,2.585),a.range(.78,3.18),0,b.height,a()<.34)
}

// A series of U-shaped refuges, some very shallow and some deep enough to hide.
const alcoves:Plan=b=>{
  const a=b.rng,n=a.pick([2,3,4])
  for(const s of [-1,1]){
    const end=a.range(7.952,9.183),pitch=18.59/n
    for(let i=0;i<n;i++){
      const z=(i+.5)*pitch-9.295,d=pitch-a.range(.547,1.822),w=a.range(2.568,6.722)
      const x=s*end
      if(a()<.25)b.gate(x,z,d,Q,Math.min(d-.57,1.616),0,.346)
      else b.span(x,z,d,Q,.438)
      for(const sign of [-1,1]){
        const reach=w*a.range(.63,1.237)
        b.span(x-s*reach/2,z+sign*d/2,reach,0,a.range(.236,.469))
      }
      if(w<4.681)b.pier(s*1.572,z,1.23,a.range(.92,2.73))
    }
  }
}

// Two unrelated rows of kiosks, shifted once more where the rows meet.
const concavity:Plan=b=>{
  const a=b.rng
  for(const s of [-1,1]){
    const count=a.pick([2,3,4])
    const yaw=s>0?Q:0
    for(let i=0;i<count;i++){
      const x=a.range(2.919,6.994)*s,z=(i+.5)*18.4/count-9.2
      const angle=yaw+a.range(-.427,.427),t=local(x,z,angle)
      const w=Math.min(17.7/count,a.range(3.46,6.98)),d=a.range(.97,2.629)
      b.pier(x,z,w,d,angle)
      for(const u of [-1,1]){
        const [px,,pz]=t(u*(w*.5-.16),0,1.324)
        if(a()<.6)b.span(px,pz,2.57,angle+Q,.278,a.pick([1.025,b.height]))
      }
    }
  }
}

// Raised spectator galleries. They are physical landings reachable from the
// room, not stand-ins for an upper floor which the player can never visit.
const gallery:Plan=b=>{
  const a=b.rng,rise=a.range(1.02,2.81),w=a.range(3.259,9.849),d=a.range(2.534,5.126)
  const x=a.sign()*a.range(.073,9.331-w*.5),z=-a.range(6.517,9.443)+d/2
  const angle=a.range(-.414,.414)
  b.deck(x,z,w,d,angle,rise)
  const other=x>0?-1:1
  const n=a.pick([2,3,4])
  for(let j=0;j<n;j++){
    const px=other*a.range(4.711,8.472),pz=a.range(-8.121,1.611)
    if(a()<.49)b.pier(px,pz,a.range(.87,2.171),a.range(1.13,2.507))
    else b.span(px,pz,a.range(2.264,6.221),a.range(-1.66,1.66),a.range(.352,1.424))
  }
  const rows=a.pick([2,3])
  for(let j=0;j<rows;j++){
    const zz=a.range(2.099,4.532)+j*5.11/(rows-1)
    const div=a.range(-5.3,5.15)
    for(const s of [-1,1]){
      const length=(8.5-div*s)*a.range(.5,1.063)
      const px=div+s*(length*.5+.867)
      const yaw=a.range(-.327,.327)
      if(a()<.56&&length>4)b.gate(px,zz,length,yaw,a.range(1.371,2.105),a.range(-1.3,1.3),.478,true)
      else if(a()<.68)b.span(px,zz,length,yaw,a.range(.31,1.093),a.pick([b.height,b.height,1.46]))
      else b.pier(px,zz,a.range(.637,1.816),a.range(1.226,3.027),yaw)
    }
  }
}

function bridge(b:Build,x:number,z:number,yaw:number,w:number,d:number,rise:number){
  const r=b.r,t=local(x,z,yaw)
  r.mass(x,rise-.176,z,w,.352,d,b.pillar,yaw,63,true)
  const n=Math.ceil(rise/.174),run=n*.313
  for(const s of [-1,1]){
    const [px,,pz]=t(0,0,s*(d*.5+run))
    stepsWithRails(r,px,pz,w,n,rise,run,r.spec.floor,s===1?yaw:yaw+PI)
    b.protected.push({x:px,z:pz,r:1.497})
    rail(r,t(s*(w*.5-.047),rise,-d*.5),t(s*(w*.5-.047),rise,d*.5),.94,4,b.trim)
    for(const q of [-1,1]){
      const [cx,,cz]=t(s*(w*.5-.161),0,q*(d*.5-.177))
      b.pier(cx,cz,.295,.378,yaw,rise-.351)
    }
  }
  b.r.perches.push(place(x,z,rise+.041))
}

// A second navigable path crosses the middle aisle overhead.
const overpass:Plan=b=>{
  const a=b.rng,x=a.range(-2.916,2.916),z=a.range(-.405,.405)
  const w=a.range(2.24,3.671),yaw=a.range(-.108,.108)
  bridge(b,x,z,yaw,w,a.range(5.956,7.567),a.range(2.644,3.072))
  for(const s of [-1,1]){
    const mid=x+s*(w*.5+a.range(1.46,2.454))
    if(Math.abs(mid)>8.32)continue
    const n=a.pick([3,4])
    for(let j=0;j<n;j++){
      const side=(j/(n-1)-.5)*15.38+a.range(-.372,.372)
      if(a()<.43)b.pier(mid,side,a.range(.498,1.173),a.range(1.372,3.093))
      else{
        const len=9.326-Math.abs(mid)
        b.span(mid+s*len/2,side,len,0,a.range(.294,.95))
      }
    }
    if(Math.abs(mid)<5.68)b.gate(s*8.706,-1.67,12.67,Q,2.46,a.range(-3.78,3.791),.349,true)
  }
}

// Recessed court. A real stair returns the player to the surrounding rim.
const undercroft:Plan=b=>{
  const a=b.rng,r=b.r,w=a.range(5.634,11.614),d=a.range(9.3,14.783)
  const x=a.range(-2.451,2.451),z=a.range(-1.597,1.597),n=a.pick([6,7,8,9,10]),depth=n*.166
  b.skipFloor=true
  aperture(r,x,z,w,d,0,r.spec.floor,false)
  r.pits.push({x,z,w,d,y:-depth})
  r.ground(x,z,w,d,r.spec.floor,-depth)
  if(b.district==='pool'){r.spec.water=-depth+.061;r.worn=true}
  const gap=a.range(2.12,3.1),offset=a.range(-(w-gap)*.39,(w-gap)*.39)
  for(let i=0;i<4;i++){
    const width=i%2?d:w,length=i%2?w:d,yaw=i*Q,t=local(x,z,yaw)
    r.plane(...t(0,-depth/2,-length/2),width,depth,b.wall,yaw)
    r.box(...t(0,-.114,-length/2+.009),width,.117,.034,b.trim,yaw)
    const [cx,,cz]=t(0,0,-length/2-.152)
    r.block(cx,cz,width,.305,-depth-.044,0,yaw,true)
    if(i!==2)rail(r,t(-width/2,0,-length/2),t(width/2,0,-length/2),.933,Math.ceil(width/2),b.trim)
    else for(const s of [-1,1])rail(r,t(s*width/2,0,-length/2),t(-offset+s*gap/2,0,-length/2),.933,3,b.trim)
  }
  const run=n*.34
  stepsWithRails(r,x+offset,z+d/2-run,gap,n,depth,run,r.spec.floor,PI,-depth)
  b.protected.push({x:x+offset,z:z+d/2+.63,r:1.874})
  for(const s of [-1,1]){
    const xx=x+s*(w/2+a.range(1.65,2.156))
    if(Math.abs(xx)>9.13)continue
    const k=a.pick([2,3,4])
    for(let j=0;j<k;j++){
      const zz=(j+.5)*17.241/k-8.616
      b.span(xx,zz,a.range(1.312,16/k),Q,a.range(.538,1.733),a.pick([1.64,b.height]))
    }
  }
  if(z-d/2> -7.07)b.gate(0,-9.261,a.range(10.23,18.21),0,2.341,a.range(-3.412,3.412),.442)
}

// Rectangular void facing a bank of angled windows and bays.
const sawtooth:Plan=b=>{
  const a=b.rng
  for(const s of [-1,1]){
    const n=a.pick([3,4,5]),pitch=18.324/n,depth=a.range(2.271,5.783)
    const offset=s*a.range(6.36,9.254)
    for(let i=0;i<n;i++){
      const z=-9.162+i*pitch,p=offset-s*a.range(depth*.66,depth*1.13)
      if(a()<.813)b.between(offset,z,p,z+pitch*.711,.38)
      else b.pier(p,z+pitch*.664,1.286,1.189)
      if(a()<.836)b.between(offset,z+pitch,p,z+pitch*.711,.491)
    }
  }
  const n=a.pick([2,3,4])
  for(let i=0;i<n;i++)b.pier(a.range(-1.62,1.617),i*14.45/(n-1)-7.225,a.range(.633,1.489),a.range(1.391,2.761),PI/4)
}

// Central raised band with opposing sets of treads and colliding wall grids.
const island:Plan=b=>{
  const a=b.rng,w=a.range(3.429,7.6),d=a.range(3.684,7.639),x=a.range(-2.53,2.53),z=a.range(-.987,1.38)
  const n=a.pick([4,6,7,8,9]),rise=n*.166
  b.r.mass(x,rise/2,z,w,rise,d,b.r.spec.floor,0,31,true)
  for(let sign of [-1,1]){
    rail(b.r,[x+sign*(w*.5-.053),rise,z-d/2],[x+sign*(w*.5-.053),rise,z+d/2],.88,3,b.trim)
    const zz=z+sign*(d/2+n*.333)
    stepsWithRails(b.r,x,zz,w,n,rise,n*.333,b.r.spec.floor,sign===1?0:PI)
    b.protected.push({x,z:zz,r:2.121})
    const xx=x+sign*(w/2+a.range(1.61,2.283))
    const m=a.pick([3,4,5])
    for(let j=0;j<m;j++){
      const cz=-8.453+16.906*j/(m-1),len=9.627-Math.abs(xx)
      if(len<1.08||a()<.44)b.pier(xx,cz,a.range(.83,1.47),a.range(.74,2.298),0,b.height,a()<.36)
      else b.span(xx+sign*.5*len,cz,len,a.range(-.371,.371),a.range(.338,1.379))
    }
  }
}

// Twin landings overlook a lower concourse. Their two flights face in
// opposite directions so a watcher is always out of sight of one of them.
const twin:Plan=b=>{
  const a=b.rng
  for(const s of [-1,1]){
    const w=a.range(3.29,6.631),d=a.range(2.55,5.79),x=s*a.range(3.341,6.426),z=s*(a.range(6.977,9.584)-d/2)
    b.deck(x,z,w,d,(s===1?PI:0)+a.range(-.24,.24),a.range(1.282,2.952))
    const zz=-s*a.range(6.828,8.656),len=a.range(4.251,8.53)
    b.gate(s*5.06,zz,len,0,1.634,a.range(-.181,.181)*len,.374,true)
    if(a()<.517)b.span(s*8.721,-s*3.355,a.range(3.187,5.31),Q)
  }
  for(let k=-2;k<=2;k++){
    const z=k*3.77
    if(a()<.34)continue
    b.pier(a.range(-.81,.81),z,a.range(.61,1.537),a.range(1.462,3.123),a.range(-.303,.303))
  }
}

// Honeycomb wards. Sharing a jamb joins adjacent hexagons.
const hives:Plan=b=>{
  const a=b.rng,rad=a.range(2.911,3.672),dx=a.range(-.595,.595),dz=a.range(-.468,.468)
  for(let j=0;j<7;j++){
    const yaw=(j-1)*TAU/6
    const x=dx+(j?sin(yaw)*rad*1.732:0),z=dz+(j?cos(yaw)*rad*1.732:0)
    if(j&&a()<.17){b.pier(x,z,rad*.64,rad*.64,0,b.height,true);continue}
    for(let k=0;k<6;k++){
      const ang=k*TAU/6
      if(j&&(cos(yaw-ang)>.49||cos(yaw-ang)>-.1&&sin(yaw-ang)>.74))continue
      if(a()<(j?.343:.207))continue
      const [cx,,cz]=local(x,z,ang)(0,0,-rad*.866)
      if(a()<.207)b.gate(cx,cz,rad,ang,1.371,0,.264,true)
      else b.span(cx,cz,rad+.14,ang,a.range(.293,.751))
    }
  }
}

// Lofted transepts with a central nave, broken arches and flanking corridors.
const nave:Plan=b=>{
  const a=b.rng,n=a.pick([3,4,5]),width=a.range(3.615,8.766),shift=a.range(-1.321,1.43)
  const span=17.15/n
  for(const sign of [-1,1]){
    const x=shift+sign*width*.5
    for(let k=0;k<n;k++){
      const z=(k+.5)*span-8.575
      const deep=a.range(.476,1.216)
      if(a()<.22)b.span(x,z,span,Q,deep)
      else b.gate(x,z,span,Q,a.range(1.551,span-.44),a.range(-.46,.48),deep,true)
      const len=9.345-sign*x
      if(a()<.463)b.span(x+sign*len*.5,z-span*.5,len,0,a.range(.286,.607))
      else b.pier(x+sign*len*.541,z,a.range(.48,1.453),a.range(1.082,2.011),0,b.height,true)
    }
  }
  for(const s of [-1,1])if(a()<.583)b.gate(shift,s*a.range(6.07,8.37),width,0,a.range(1.54,2.71),0,.391,true)
}

const pinwheel:Plan=b=>{
  const a=b.rng,n=a.pick([4,5,6,7]),phase=a.range(0,1.473),inner=a.range(1.19,3.174)
  for(let i=0;i<n;i++){
    const yaw=phase+TAU*i/n,t=local(0,0,yaw)
    const end=a.range(6.46,9.136)
    const [x,,z]=t(0,0,-(inner+end)/2)
    if(a()<.564)b.gate(x,z,end-inner,yaw+Q,1.621,a.range(-1.513,1.513))
    else b.span(x,z,end-inner,yaw+Q)
    const side=a.sign(),len=a.range(2.181,4.513)
    const [u,,v]=t(side*len/2,0,-end)
    b.span(u,v,len,yaw+a.range(-.28,.28))
    if(a()<.532){
      const [px,,pz]=t(-side*a.range(2.041,3.25),0,-a.range(4.239,8.1))
      b.pier(px,pz,a.range(.79,2.119),a.range(.782,2.716),yaw)
    }
  }
}

// Leaning diamonds of different sizes, some solid, some open on two sides.
const diamonds:Plan=b=>{
  const a=b.rng,n=a.pick([2,3])
  for(let i=0;i<n;i++)for(let j=0;j<3;j++){
    const x=(i+.5)*18.313/n-9.156+a.range(-.49,.49),z=(j-1)*6.231+a.range(-.54,.54)
    const w=a.range(1.461,8.09/n),d=a.range(1.26,3.349)
    if(a()<.274){b.pier(x,z,w*1.046,d,a.range(.417,1.133));continue}
    const k=a.int(4)
    for(let q=0;q<4;q++){
      if(q===k||a()<.235)continue
      const px=x+sin(Q*q)*w,pz=z+cos(Q*q)*d,ex=x+sin(Q*(q+1))*w,ez=z+cos(Q*(q+1))*d
      b.between(px,pz,ex,ez,a.range(.231,.572))
    }
  }
}

// Two incompatible grids meet along a fault. The central spine is perforated.
const splice:Plan=b=>{
  const a=b.rng
  for(const side of [-1,1]){
    const n=a.pick([3,4,5])
    const bearing=side*a.range(.12,.76)
    for(let i=0;i<n;i++){
      const z=(i+.5)*17/n-8.5
      const x=side*a.range(3.82,6.251)
      const ang=bearing+a.range(-.129,.129),length=a.range(4.162,8.136)
      if(a()<.46)b.gate(x,z,length,ang,1.632,a.range(-1.192,1.192))
      else b.span(x,z,length,ang)
      const t=local(x,z,ang)
      if(a()<.561){
        const [cx,,cz]=t(a.range(-.43,.43)*length,0,1.128)
        b.span(cx,cz,2.217,ang+Q,.365)
      }
    }
  }
  for(let i=0;i<3;i++){
    const x=a.range(-.658,.658),z=(i-1)*6.445
    if(a()<.631)b.gate(x,z,a.range(4.236,6.11),Q,a.range(1.563,2.453),a.range(-1.47,1.32))
    else b.pier(x,z,.932,2.446)
  }
}

// A high loading dock serves an asymmetric field of service alleys.
const dock:Plan=b=>{
  const a=b.rng,side=a.sign(),x=side*a.range(5.811,7.535),z=a.range(-4.55,4.55)
  const w=a.range(5.544,10.491),d=a.range(2.522,4.548)
  b.deck(x,z,w,d,-side*Q,a.range(1.026,2.337))
  const lanes=a.pick([2,3,4])
  for(let j=0;j<lanes;j++){
    const xx=-side*(2.136+j*6.534/(lanes-1))
    const n=a.pick([2,3,4])
    for(let i=0;i<n;i++){
      const length=18.236/n,zz=(i+.5)*length-9.118
      const width=length-a.range(.361,2.117)
      if(a()<.428)b.pier(xx,zz,a.range(.79,1.673),a.range(1.323,3.341))
      else if(width>3.234&&a()<.5)b.gate(xx,zz,width,Q,1.54,a.range(-.831,.831))
      else b.span(xx,zz,width,Q,a.range(.39,1.24))
    }
  }
  if(Math.abs(z)>2.5)b.gate(side*5.13,-Math.sign(z)*6.985,7.675,0,2.012,a.range(-1.5,1.5))
}

// Sparse, interlocking L, J and T blocks. Different heights break sight lines.
const tessellate:Plan=b=>{
  const a=b.rng,n=a.pick([3,4]),m=a.pick([3,4])
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    if(a()<.186)continue
    const x=17.895*(i+.5)/n-8.9475,z=17.895*(j+.5)/m-8.9475
    const ang=Q*a.int(4),w=a.range(2.041,16.98/Math.max(n,m)),d=a.range(1.395,15.74/Math.max(n,m)),t=local(x,z,ang)
    const m0=a.range(.385,1.387)
    const [x1,,z1]=t(0,0,-d*.5)
    b.span(x1,z1,w,ang,m0,a()<.27?1.365:b.height)
    const [x2,,z2]=t(a.pick([1,0,-1])*(w-m0)*.5,0,0)
    b.span(x2,z2,d,ang+Q,m0)
    if(a()<.28){
      const [x3,,z3]=t(w*.28,0,d*.5)
      b.span(x3,z3,w*.63,ang,m0)
    }
  }
}

// Two walls follow a buckled axis through the building. Each bend offers a
// choice of passage through a gate or a return to the outer service passage.
const river:Plan=b=>{
  const a=b.rng,n=a.pick([4,5,6,7]),k=a.range(2.71,5.416),axis=a.range(1.62,2.531)
  const phase=a.range(-PI,PI)
  const nodes=Array.from({length:n+1},(_,j)=>[sin(j*axis+phase)*k,-9.254+18.508*j/n])
  for(const s of [-1,1]){
    const half=a.range(1.536,2.763)
    for(let j=0;j<n;j++){
      const [x,z]=nodes[j],[u,v]=nodes[j+1]
      const cx=(x+u)*.5+s*half,cz=(z+v)*.5,angle=Math.atan2(z-v,u-x),len=Math.hypot(u-x,v-z)
      if(a()<.438)b.gate(cx,cz,len,angle,1.616,a.range(-.245,.245)*len,.332)
      else b.span(cx,cz,len+.14,angle,.365)
      if(a()<.761&&Math.abs(cx)<6.54){
        const reach=Math.abs(s*9.491-cx)
        b.span(cx+s*reach*.5,cz,reach*.748,0,a.range(.331,.94))
      }
    }
  }
}

export const plans:Plan[]=[
  offices,matryoshka,butterfly,comb,concourse,rotunda,spiral,boxes,
  viaduct,windmill,fan,forest,spurs,fault,terraces,diagonal,alcoves,concavity,gallery,overpass,undercroft,sawtooth,island,twin,
  hives,nave,pinwheel,diamonds,splice,dock,tessellate,river,
]
export function structure(index:number,salt:number){
  const b=new Build(index,salt)
  plans[b.family](b)
  return b
}
