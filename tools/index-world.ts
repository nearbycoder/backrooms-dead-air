import {builders,buildDestination} from '../src/world/outside/catalog'
import {catalog,generate} from '../src/world/catalog'
import {writeFileSync} from 'node:fs'
const directory:Record<string,number[][]>={}
const signs=new Set<string>()
for(const id of catalog){
  const r=generate(id)
  for(const face of r.rects)if(face.sign&&!face.sign.startsWith("box:"))signs.add(face.sign)
  directory[id]=[r.tapes,r.phones,r.lifts,r.reels].map(points=>{
    const s=points[0]
    return s?[s.x,s.z,s.y,s.a].map(n=>Number(n.toFixed(5))):[]
  })
}
for(const id of Object.keys(builders))for(const face of buildDestination(id).rects)if(face.sign&&!face.sign.startsWith('box:'))signs.add(face.sign)
writeFileSync('src/world/points.json',JSON.stringify(directory,null,1)+'\n')
writeFileSync('src/world/signage.json',JSON.stringify([...signs].sort(),null,1)+'\n')
