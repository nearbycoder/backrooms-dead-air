import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import sharp from 'sharp'
import {layout,PROBE_X,PROBE_Y,type Room} from '../../src/world/room'
import {linear,mul,type V} from '../../src/world/math'
import {builders,buildDestination} from '../../src/world/outside/catalog'
import {catalog,generate} from '../../src/world/catalog'
const dir='.work/bake'
fs.mkdirSync(dir,{recursive:true})
fs.mkdirSync('public/light',{recursive:true})
const flags=['-std=c++20','-O3','-ffast-math','-march=native','-fopenmp']
execFileSync(process.env.CXX||'c++',[...flags,'tools/bake/tracer.cpp','-o',dir+'/trace-'+process.pid],{stdio:'inherit'})
const spp=Number(process.env.SPP??768),bounces=Number(process.env.BOUNCES??5)
const selected=process.argv.slice(2)
const queue=selected.length?selected:[...catalog,...Object.keys(builders)]
const source=fs.readFileSync('tools/bake/tracer.cpp')
const manifest='public/light/index.json'
const times:Record<string,{samples:number,bounces:number,sha:string}>=fs.existsSync('public/light/index.json')?JSON.parse(fs.readFileSync('public/light/index.json','utf8')):{}
const format=(v:V)=>v.map(x=>+x.toFixed(6)).join(' ')
function exportScene(r:Room){
  const {width,height,rects}=layout(r)
  const atlas=new Map(rects.map(d=>[d.f,d]))
  const opaque=r.rects.filter(f=>f.trace||f.map)
  // Joined rooms share geometry during transport, but only write to their
  // own charts. A vehicle in the yard can block sun inside the old pool.
  const lights=[...r.lamps]
  for(const side of r.context){
    const other=generate(side.id)
    const translated=(p:V):V=>[p[0]+24*side.x,p[1],p[2]+24*side.z]
    for(const q of other.rects)if(q.trace)opaque.push({...q,p:translated(q.p)})
    for(const lamp of other.lamps)lights.push({...lamp,p:translated(lamp.p)})
  }
  const {sky,sun,daylight,glass}=r.spec
  // A 72 m exterior uses the same 16x6x16 probe grid as an interior.
  // Uniformly scaling all positions and area emitters preserves solid angles.
  const scale=r.spec.exterior?1/3:1
  const coord=(p:V)=>format(mul(p,scale))
  const data=[
    [width,height,PROBE_X,PROBE_Y,r.h*scale,format(sky??[.085,.078,.055]),format(sun??[0,1,0]),format(daylight??[0,0,0]),...(glass??[0,0,0,0]),opaque.length,lights.length].join(' '),
    ...opaque.map(f=>{
      const uv=atlas.get(f)
      return [coord(f.p),coord(f.u),coord(f.v),format(linear(f.m.color)),+f.trace,uv?.x??0,uv?.y??0,uv?.w??0,uv?.h??0].join(' ')
    }),
    ...lights.map(l=>[coord(l.p),coord(l.u),coord(l.v),format(mul(linear(l.color),l.power))].join(' '))
  ].join('\n')+'\n'
  return {data,width,height}
}
for(const id of queue){
  const r=Object.hasOwn(builders,id)?buildDestination(id):generate(id)
  const {data,width,height}=exportScene(r)
  const sha=createHash('sha256').update(data).update(source).digest('hex').slice(0,12)
  const old=times[id]
  const base=dir+'/'+id, out='public/light/'+id+'.webp'
  if(old?.sha===sha&&old.samples>=spp&&old.bounces>=bounces&&fs.existsSync(out)&&!process.env.FORCE)continue
  fs.writeFileSync(base+'.room',data)
  process.stdout.write(id+' ')
  execFileSync(dir+'/trace-'+process.pid,[base+'.room',base+'.rgba',String(spp),String(bounces)],{
    env:{...process.env,OMP_NUM_THREADS:process.env.OMP_NUM_THREADS??'20'},stdio:'inherit'
  })
  const buffer=fs.readFileSync(base+'.rgba')
  // The fourth channel is static sun visibility. Never premultiply RGB by it.
  const img=sharp(buffer,{raw:{width,height:height*2,channels:4}}).webp({lossless:true,effort:4,exact:true})
  const tmp=base+'.webp'
  await img.toFile(tmp)
  fs.renameSync(tmp,out)
  if(fs.existsSync(manifest))Object.assign(times,JSON.parse(fs.readFileSync(manifest,'utf8')))
  times[id]={samples:spp,bounces,sha}
  fs.writeFileSync(dir+'/index-'+process.pid+'.json',JSON.stringify(times,null,2)+'\n')
  fs.renameSync(dir+'/index-'+process.pid+'.json',manifest)
}
