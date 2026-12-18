import {asset} from './transfer'
import pages from './mesh-pages.json'
import small from './compact-kinds.json'
import {cloth,material,steel,leather,paint,timber,light,tarnish,STYLE,type Finish} from '../world/surfaces'
import {type V} from '../world/math'
export const finishes:Finish[]=[
  paint(0x17242a),paint(0x1c1a1b),paint(0x111112),paint(0xd7d2b8),paint(0xe5e0d7),paint(0x888783),
  steel(0xe3e3dd,.17),steel(0x888a8a,.37),steel(0xd29a4f,.26),timber(0x9a5e31),timber(0x4b2918),timber(0xb1794c),timber(0xc5945d),
  paint(0x9a3026),paint(0x216b68),paint(0x28364e),paint(0xd29728),paint(0x636539),cloth(0xb08b58),leather(0x5b3328),
  cloth(0x7f6b64),paint(0x375e79),paint(0x234b2f),paint(0x728355),paint(0x384526),paint(0x34251a),paint(0x974d32),
  material(0xad865b,'fiber',1,.9,.4),cloth(0xe4decb),paint(0xe6debc),steel(0x426073,.13),light(0x99cedb,1.18,STYLE.screen),
  light(0x85f7b8,1.83,0),light(0xffdfac,2.48,0),light(0xff4420,2.85,0),tarnish,paint(0x687956),paint(0x4d504a),
  cloth(0xc9be9e),paint(0x78aeb8),paint(0xd55620),paint(0xd4b986),paint(0x247454),paint(0x4b4c4a),light(0xe2fbff,3,0),
  ...[0x506438,0x40552f,0x718149,0x354629].map(c=>material(c,'peel',.68,.974,.532,STYLE.leaf)),
  material(0x727478,'grit',2.416,.83,.651),material(0x244033,'peel',.71,.94,.494,STYLE.leaf),
  material(0xdbe3e6,'grit',3.556,.88,.267,STYLE.snow),material(0xc4a55c,'grit',.338,.81,.45,STYLE.blade),
  material(0x798238,'peel',.581,.82,.451,STYLE.blade),material(0x425d2a,'grit',.451,.91,.264,STYLE.blade),
  material(0x264336,'wall',1.74,.854,.42),material(0x284e3a,'grit',1.32,.855,.32),
  material(0x617184,'grit',9.8,.83,.76,STYLE.crag),material(0xb56f41,'grit',7.32,.87,.57,STYLE.sandstone),
  material(0xcba856,'fiber',.581,.91,.727),
  ...[0x2e4933,0x314c42,0x254232].flatMap((color,i)=>Array.from({length:4},()=>material(color,'peel',.767,.934,.566,i===1?STYLE.spruce:STYLE.pine))),
]
export type PackedMesh={n:number,ic:number,v:number,i:number,data:DataView}
export function decode(data:DataView,expected=64):PackedMesh[]{
  if(data.getUint32(0)!==0x44413031)throw new Error('Invalid prop file')
  let offset=4
  const variants:PackedMesh[]=[]
  while(offset<data.byteLength){
    const n=data.getUint16(offset,true),ic=data.getUint16(offset+2,true)
    const v=offset+4,i=v+n*9
    variants.push({n,ic,v,i,data})
    offset=i+ic*2
  }
  if(offset!==data.byteLength||variants.length!==expected)throw new Error('Damaged prop library')
  return variants
}
export const root=import.meta.env?.BASE_URL||'./'
type Page={ready:Promise<PackedMesh[]>,bytes:number}
const loaded=new Map<string,Page>()
let resident=0
function trim(compact:boolean){
  const limit=(compact?11:25)*1024*1024
  if(resident<=limit)return
  for(const [id,page] of loaded){
    // Newly requested packets may still be in flight. Meshes already being
    // assembled keep a strong reference until the worker has copied them.
    if(!page.bytes)continue
    loaded.delete(id)
    resident-=page.bytes
    if(resident<=limit)return
  }
}
const compactKinds=new Set(small)
export function packFor(kind:string,variant:number,compact=false){
  const size=(pages as Record<string,number>)[kind]??64
  const name=size===64?kind:kind+'.'+Math.floor(variant/size)
  return {file:(compact&&compactKinds.has(kind)?'compact/':'')+name+'.mesh.gz',size,index:variant%size}
}
export async function loadModel(kind:string,variant:number,base=root,compact=false){
  const {file,size,index}=packFor(kind,variant,compact)
  const url=base+'geometry/'+file
  let page=loaded.get(url)
  if(!page){
    const ready=asset(url).then(async body=>{
      let bytes=await body.arrayBuffer()
      if(new Uint8Array(bytes)[0]===31){
        const stream=body.stream().pipeThrough(new DecompressionStream('gzip'))
        bytes=await new Response(stream).arrayBuffer()
      }
      const objects=decode(new DataView(bytes),size)
      page!.bytes=bytes.byteLength
      resident+=bytes.byteLength
      trim(compact)
      return objects
    }).catch(err=>{loaded.delete(url);throw err})
    page={ready,bytes:0}
  }else loaded.delete(url)
  loaded.set(url,page)
  return (await page.ready)[index]
}
export function decodeNormal(data:DataView,offset:number):V{
  let x=data.getInt8(offset)/127,y=data.getInt8(offset+1)/127
  const z=1-Math.abs(x)-Math.abs(y)
  if(z<0){
    const xx=x
    x=(1-Math.abs(y))*Math.sign(x||1)
    y=(1-Math.abs(xx))*Math.sign(y||1)
  }
  const l=1/Math.sqrt(x*x+y*y+z*z)
  return [x*l,y*l,z*l]
}
