import {type Room} from './room'
import {add,mul,rot,random,TAU,type V} from './math'
import {material,stone} from './surfaces'

const glazed=[0x98b0a7,0xb7c7b9,0xc9c9b7,0x437d8a,0xb1c8bd,0x818a80].map(c=>material(c,'tile',.28,.31,.22))
export const clusters=200,flakesPerCluster=12000
export type RubblePatch={x:number,y:number,z:number,r:number}

function onFloor(x:number,z:number,floor:number,r:number){
  if(Math.abs(x)+r>11.58||Math.abs(z)+r>11.58)return false
  if(floor<0)return Math.abs(x)+r<5.43&&Math.abs(z)+r<7.43
  return Math.abs(x)-r>5.59||Math.abs(z)-r>7.59
}

// Largest pieces are geometry at bake time. The broken edge is exposed
// aggregate, while the top is wet enamel. No collider for ankle-high grit.
export function tileFalls(room:Room){
  const rng=random(room.seed^23981)
  for(const site of room.debris){
    if(site.kind)continue
    const y=site.y<0?-1.617:.003
    for(let i=0;i<15;i++){
      const a=TAU*rng(),radius=site.r*rng()**1.5*.83
      const x=site.x+Math.sin(a)*radius,z=site.z+Math.cos(a)*radius
      if(!onFloor(x,z,y,.157))continue
      const angle=rng()*TAU,tilt=rng.range(-.24,.28),w=rng.range(.037,.206)
      const depth=w*rng.range(.37,1.221),h=rng.range(.008,.024)
      const u=rot([w*Math.cos(tilt),w*Math.sin(tilt),0],angle)
      const v=rot([0,0,-depth],angle)
      const n=rot([-h*Math.sin(tilt),h*Math.cos(tilt),0],angle)
      const base:V=[x,y+Math.abs(u[1])*.5,z]
      const cut=rng.range(.17,.954)
      const top=room.rect(add(base,n),u,v,rng.pick(glazed),true,true,.74)
      top.taper=cut
      // Four edges meet the tapered corners of the same glazed face.
      const mid=add(base,mul(n,.5))
      room.rect(add(mid,mul(v,-.5)),u,n,stone,false,true)
      room.rect(add(mid,mul(v,.5)),mul(u,cut-1),n,stone,false,true)
      for(const sign of [-1,1]){
        const edge=add(v,mul(u,-cut*sign/2))
        room.rect(add(mid,mul(u,sign*(.5-cut*.25))),mul(edge,sign),n,stone,false,true)
      }
      room.shade(x,z,w*.72,depth*.71,.53,y+.001,angle)
    }
  }
}

// A cluster has a deterministic distribution of grit sizes. Its fine tail
// can be skipped without moving the larger visible pieces when LOD changes.
export function rubblePatches(room:Room){
  const patches:RubblePatch[]=[]
  if(room.id!=='dry-hall'&&room.id!=='basin')return patches
  const sites=room.debris.filter(d=>!d.kind)
  const rng=random(room.seed^27434)
  for(let i=0;i<clusters*10&&patches.length<clusters;i++){
    const site=rng.pick(sites)
    const angle=rng()*TAU,d=site.r*rng()**.836
    const x=site.x+Math.sin(angle)*d,z=site.z+Math.cos(angle)*d
    const r=rng.range(.173,.594)
    const y=site.y<0?-1.619:.001
    if(onFloor(x,z,y,r+.017))patches.push({x,y,z,r})
  }
  return patches
}
