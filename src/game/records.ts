import {sites,siteIDs,landmarkCenter,bathIDs,bathZone} from '../world/sites'
import {doorAt} from '../world/outside/destinations'
import {globalSpot,identify,cell,key,zones} from '../world/atlas'
import {place,type Spot,type Zone} from '../world/room'
import {byZone} from '../world/catalog'
import {wings,districtOf} from '../world/annex/library'
import points from '../world/points.json'
import {type Body} from './physics'
import {hash,random} from '../world/math'
export interface Recording {district:string,title:string,fragment:string,tip:string}
export const records:Record<string,Recording>={
  yellow:{district:'The Threshold',title:'Closing time',fragment:'I locked up at eleven. The return slot rattled at eleven again. It was my hand pushing the tape through.',tip:'A silent television means you already have its tape.'},
  garage:{district:'Habitable Zone',title:'Space 31',fragment:'Dad’s car was in the last bay, the engine still warm. He sold that car before I was born.',tip:'Break the line of sight twice. They search the last corner you turned.'},
  pipes:{district:'Pipe Dreams',title:'Knock twice',fragment:'I tapped my shift number on the hot pipe. Three days later, a voice on the cold one said my name.',tip:'Footsteps travel a long way on bare concrete. Crouch to move quietly.'},
  office:{district:'The Empty Office',title:'Hold music',fragment:'Every extension rang at once. All the voices were mine, asking to speak to the manager.',tip:'An elevator will bring you back if you use it again.'},
  hotel:{district:'The Grand Meridian',title:'Do not disturb',fragment:'Room 418 has a window into our shop. Someone stood at the counter wearing my name tag.',tip:'If you hear a ticking overhead, lower your light and walk away.'},
  pool:{district:'The Poolrooms',title:'Adult swim',fragment:'I floated on my back until the sound stopped. The numbers at the bottom counted down from thirty.',tip:'You can move through shallow water. A brass handrail usually leads to steps.'},
  arcade:{district:'West Court',title:'Last showing',fragment:'A seat folded up behind me as the credits started. My name was the only one on the screen.',tip:'A short flash of light startles the low, fast one. Get away while it recoils.'},
  night:{district:'Quiet Hours',title:'Porch light',fragment:'My mother opened the front door and told me to hurry. Her shoes were on the ceiling.',tip:'When all eight tapes are yours, find a blue payphone and answer it.'},
}
const directory:Record<string,number[][]>=points
const zoneOf=Object.fromEntries(Object.entries(byZone).flatMap(([zone,ids])=>ids.map(id=>[id,zone]))) as Record<string,Zone>
zoneOf.threshold='yellow'
wings.forEach((id,i)=>zoneOf[id]=districtOf(i))
for(const id of bathIDs)zoneOf[id]=bathZone(id)
siteIDs.forEach((v,i)=>zoneOf[v]=sites[Math.floor(i/9)].zone)
export type Target={kind:'tape'|'phone'|'lift'|'reel'|'postcard'|'portal',section:string,zone:Zone,point:Spot}
export function targetAt(seed:number,x:number,z:number,kind:Target['kind']):Target|undefined{
  const {name,turn}=identify(seed,x,z)
  const i=kind==='tape'?0:kind==='phone'?1:kind==='lift'?2:3
  const p=directory[name]?.[i]
  if(!p?.length)return
  return {kind,section:key(x,z),zone:zoneOf[name],point:globalSpot(x,z,turn*Math.PI*.5,place(p[0],p[1],p[2],p[3]))}
}
// Expand in rings. Stop once even the nearest possible point in the next
// ring is farther than the closest signal already found.
export function findSignal(seed:number,body:Body,have:ReadonlySet<string>){
  const x=cell(body.x),z=cell(body.z),finished=have.size>=zones.length
  let best:Target|undefined
  let dist=Infinity
  for(let radius=0;radius<65;radius++){
    for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++){
      if(Math.abs(i)!==radius&&Math.abs(j)!==radius)continue
      const point=targetAt(seed,x+i,z+j,finished?'phone':'tape')
      if(!point||!finished&&have.has(point.zone))continue
      const d=Math.hypot(body.x-point.point.x,body.z-point.point.z)
      if(d<dist){best=point;dist=d}
    }
    if(dist<radius*24)break
  }
  return best
}
export function findDoor(seed:number,body:Body,photos:ReadonlySet<string>){
  const x=cell(body.x),z=cell(body.z)
  let best:Target|undefined,dist=Infinity
  for(let radius=0;radius<67;radius++){
    for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++){
      if(Math.abs(i)!==radius&&Math.abs(j)!==radius)continue
      const gate=doorAt(seed,x+i,z+j)
      if(!gate||photos.has(gate.id))continue
      const d=Math.hypot(body.x-gate.x,body.z-gate.z)
      if(d<dist){best={kind:'portal',section:key(x+i,z+j),point:gate,zone:'store'};dist=d}
    }
    if(dist<radius*24)break
  }
  return best
}
export function findReel(seed:number,body:Body,have:ReadonlySet<string>){
  if(have.size>=sites.length)return
  const u=Math.floor(cell(body.x)/10),v=Math.floor(cell(body.z)/10)
  let best:Target|undefined,dist=Infinity
  for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){
    const site=landmarkCenter(seed,u+i,v+j)
    if(have.has(sites[site.id].zone))continue
    const d=Math.hypot(body.x-site.u*24,body.z-site.v*24)
    if(d<dist){best=targetAt(seed,site.u,site.v,'reel');dist=d}
  }
  return best
}
export function direction(yaw:number,dx:number,dz:number){
  const right=dx*Math.cos(yaw)-dz*Math.sin(yaw)
  const ahead=-dx*Math.sin(yaw)-dz*Math.cos(yaw)
  const angle=Math.atan2(right,ahead)
  return {arrow:['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(angle*4/Math.PI)+8)%8],pan:right/Math.max(.01,Math.hypot(dx,dz)),angle}
}
export function pairLift(seed:number,section:string,pairs:Map<string,string>){
  const paired=pairs.get(section)
  if(paired){
    const [x,z]=paired.split(',').map(Number)
    return targetAt(seed,x,z,'lift')
  }
  const [x,z]=section.split(',').map(Number)
  const rng=random(hash(seed,x,z,732))
  for(let i=0;i<1536;i++){
    const u=x+rng.sign()*(47+rng.int(349)),v=z+rng.sign()*(76+rng.int(313))
    if(pairs.has(key(u,v)))continue
    const point=targetAt(seed,u,v,'lift')
    if(point&&point.point.y<1.99){
      pairs.set(section,point.section)
      pairs.set(point.section,section)
      return point
    }
  }
}
export function beside(p:Spot,distance=1.36):Body{
  return {x:p.x+Math.sin(p.a)*distance,z:p.z+Math.cos(p.a)*distance,y:Math.max(0,p.y-1.35)}
}
