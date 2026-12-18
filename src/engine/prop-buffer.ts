import {DataUtils} from 'three'
import {Batch} from './geometry'
import {loadModels} from './models'
import type {Model} from '../world/room'
export type PropBuffer=Awaited<ReturnType<typeof assemble>>
// Preserve positions at full precision. Other attributes are quantized before
// crossing the worker boundary, cutting upload bandwidth and resident memory.
export async function assemble(items:Model[],base?:string){
  const list=await Promise.all(items.map(async m=>(await loadModels(m.kind,base))[m.variant%64]))
  const n=list.reduce((n,mesh)=>n+mesh.n,0)
  const batch=new Batch(Math.max(1,n))
  items.forEach((m,i)=>batch.model(m,list[i]))
  const position=new Float32Array(n*3),normal=new Int8Array(n*3),uv=new Uint16Array(n*2),lux=new Int8Array(n*2)
  const tint=new Uint16Array(n*3),surface=new Uint16Array(n*4),response=new Uint16Array(n*4)
  const half=DataUtils.toHalfFloat
  const src=batch.data
  for(let i=0;i<n;i++){
    const j=i*21
    for(let k=0;k<3;k++){
      position[3*i+k]=src[j+k]
      normal[3*i+k]=Math.round(src[j+3+k]*127)
      tint[3*i+k]=Math.round(src[j+10+k]*65535)
    }
    uv[2*i]=half(src[j+6]);uv[2*i+1]=half(src[j+7]);lux[2*i]=-1
    for(let k=0;k<4;k++){
      surface[4*i+k]=half(src[j+13+k]);response[4*i+k]=half(src[j+17+k])
    }
  }
  const index=n>65535?batch.ids.slice(0,batch.at):new Uint16Array(batch.ids.subarray(0,batch.at))
  return {index,position,normal,uv,lux,tint,surface,response}
}
