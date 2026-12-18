import * as T from 'three'
import type {Model} from '../world/room'
import type {PropBuffer} from './prop-buffer'
import {hash} from '../world/math'

// The same blueprint can furnish two places very differently. The seed only
// changes mesh variations, leaving collision envelopes and baked occluders intact.
export function populate(models:Model[],seed:number){
  return models.map((model,i)=>({...model,variant:(model.variant+hash(seed,i,74))%64}))
}

function geometry(p:PropBuffer){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(p.position,3))
  g.setAttribute('normal',new T.BufferAttribute(p.normal,3,true))
  g.setAttribute('uv',new T.Float16BufferAttribute(p.uv,2))
  g.setAttribute('lux',new T.BufferAttribute(p.lux,2))
  g.setAttribute('tint',new T.BufferAttribute(p.tint,3,true))
  g.setAttribute('surface',new T.Float16BufferAttribute(p.surface,4))
  g.setAttribute('response',new T.Float16BufferAttribute(p.response,4))
  g.setIndex(new T.BufferAttribute(p.index,1))
  g.boundingSphere=new T.Sphere(new T.Vector3(0,2,0),19.42)
  return g
}

type Ticket={resolve:(b:T.BufferGeometry)=>void,reject:(err:Error)=>void}
let worker:Worker|undefined,serial=0
const tickets=new Map<number,Ticket>()
export async function furniture(models:Model[],seed?:number){
  if(!models.length)return new T.BufferGeometry()
  const items=seed===undefined?models:populate(models,seed)
  if(!window.Worker){
    const {assemble}=await import('./prop-buffer')
    return geometry(await assemble(items))
  }
  if(!worker){
    worker=new Worker(new URL('./props.worker.ts',import.meta.url),{type:'module'})
    worker.onmessage=({data:{id,buffer,error}})=>{
      const ticket=tickets.get(id)
      if(!ticket)return
      tickets.delete(id)
      if(error)ticket.reject(new Error(error))
      else ticket.resolve(geometry(buffer))
    }
    worker.onerror=e=>{
      for(const t of tickets.values())t.reject(new Error(e.message))
      tickets.clear()
      worker?.terminate();worker=undefined
    }
  }
  return new Promise<T.BufferGeometry>((resolve,reject)=>{
    const id=serial++
    tickets.set(id,{resolve,reject})
    worker!.postMessage({id,items,base:new URL(import.meta.env.BASE_URL,document.baseURI).href})
  })
}
