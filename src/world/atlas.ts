import {doorAt,entry,type Passage} from './outside/destinations'
import {bathsAt,bathZone,landmarkAt,sites} from './sites'
import {thresholdWalls} from './gates'
import {generate,byZone} from './catalog'
import {SIZE,HALF,Room,place,type Zone,type Spot,type Obstacle} from './room'
import {hash,random,turn,Q,type P} from './math'
export const zones:Zone[]=['yellow','garage','pipes','office','hotel','pool','arcade','night']
export const cell=(v:number)=>Math.floor((v+HALF)/SIZE)
export const key=(x:number,z:number)=>x+','+z
export const where=(x:number,z:number)=>key(cell(x),cell(z))
export const storeKey='store'
export function zoneAt(seed:number,x:number,z:number):Zone{
  const bath=bathsAt(x,z)
  if(bath)return bathZone(bath)
  const big=landmarkAt(seed,x,z)
  if(big)return sites[big.id].zone
  return neighborhood(seed,x,z)
}
function neighborhood(seed:number,x:number,z:number):Zone{
  const first=Math.max(Math.abs(x),Math.abs(z))
  if(first<=1)return 'yellow'
  if(first<=4){
    const side=(Math.round(Math.atan2(x,-z)*4/Math.PI)+8)%8
    const ring:Zone[]=['garage','office','pool','hotel','night','arcade','pipes','yellow']
    const band=ring[(side+hash(seed,713)%7)%8]
    return first===2&&hash(seed,x,z)%4===0?'yellow':band
  }
  // A jittered Voronoi field creates recognizable neighborhoods. The scatter
  // along its edges lets a stray lobby or pump room interrupt a district.
  let best=Infinity
  let chosen:Zone='yellow'
  const px=x/4.7,pz=z/4.7
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
    const i=Math.floor(px)+a,j=Math.floor(pz)+b
    const r=random(hash(seed,i,j,43))
    const dx=i+r.range(.08,.92)-px,dz=j+r.range(.08,.92)-pz
    const d=dx*dx+dz*dz
    if(d<best){best=d;chosen=r.pick([...zones,'yellow','yellow'])}
  }
  const bleed=hash(seed,x,z,170)
  return bleed%14===0?zones[(bleed>>8)&7]:chosen
}
export function identify(seed:number,x:number,z:number){
  const id=hash(seed,x,z,17),big=landmarkAt(seed,x,z)
  const bath=bathsAt(x,z)
  if(bath)return {name:bath,turn:0,seed:id}
  if(big)return {name:big.name,seed:id,turn:0}
  const zone=neighborhood(seed,x,z)
  const list=byZone[zone]||byZone.yellow!
  const name=x===0&&z===0?'threshold':list[hash(seed,x,z,34)%list.length]
  return {name,turn:x===0&&z===0?0:id%4,seed:id}
}
export interface Section {
  key:string,x:number,z:number,turn:number,seed:number,room:Room,links?:Room,solids:Obstacle[],door?:Passage,
  tapes:Spot[],reels:Spot[],phones:Spot[],lifts:Spot[],radios:Spot[],perches:Spot[],leaks:Spot[],floats:Spot[],
}
export function globalSpot(x:number,z:number,a:number,p:Spot){
  const [px,pz]=turn(p.x,p.z,a)
  return place(px+x*SIZE,pz+z*SIZE,p.y,p.a+a)
}
export function makeSection(room:Room,x:number,z:number,n:number,seed:number,worldSeed?:number):Section{
  const a=n*Q,transform=(p:Spot)=>globalSpot(x,z,a,p)
  const links=worldSeed===undefined?undefined:thresholdWalls(worldSeed,x,z,n,room)
  const solids=room.solids.concat(links?.solids??[]).map(b=>{
    const [px,pz]=turn(b.x,b.z,a),angle=b.a+a
    return {...b,x:px+x*SIZE,z:pz+z*SIZE,a:angle,c:Math.cos(angle),s:Math.sin(angle)}
  })
  const door=room.spec.exterior?entry(room.id):worldSeed!==undefined?doorAt(worldSeed,x,z):undefined
  return {key:room.spec.exterior?room.id:room.id==='store'?storeKey:key(x,z),door,room,links,x,z,turn:n,seed,solids,
    tapes:room.tapes.map(transform),reels:room.reels.map(transform),phones:room.phones.map(transform),lifts:room.lifts.map(transform),
    radios:room.radios.map(transform),perches:room.perches.map(transform),leaks:room.leaks.map(transform),floats:room.floats.map(transform)}
}
export class Atlas {
  private shop?:Section
  get store(){return this.shop??=makeSection(generate('store'),0,0,0,156)}
  rooms=new Map<string,Room>()
  sections=new Map<string,Section>()
  constructor(public seed:number){}
  template(id:string){
    let r=this.rooms.get(id)
    if(!r){r=generate(id);this.rooms.set(id,r)}
    return r
  }
  at(x:number,z:number){
    const k=key(x,z)
    let sec=this.sections.get(k)
    if(!sec){
      const {name,turn,seed}=identify(this.seed,x,z)
      sec=makeSection(this.template(name),x,z,turn,seed,this.seed)
      this.sections.set(k,sec)
    }
    return sec
  }
  prune(x:number,z:number){
    if(this.rooms.size>40){
      const keep=new Set([...this.sections.values()].filter(s=>Math.abs(s.x-x)<=5&&Math.abs(s.z-z)<=5).map(s=>s.room.id))
      for(const id of this.rooms.keys())if(!keep.has(id))this.rooms.delete(id)
    }
    if(this.sections.size>96)for(const [k,r] of this.sections)if(Math.abs(r.x-x)>4||Math.abs(r.z-z)>4)this.sections.delete(k)
  }
}
