import {assemble} from './prop-buffer'
self.onmessage=async({data:{id,items,base}})=>{
  try{
    const buffer=await assemble(items,base)
    self.postMessage({id,buffer},{transfer:Object.values(buffer).map(v=>v.buffer)})
  }catch(err){self.postMessage({id,error:String(err)})}
}
