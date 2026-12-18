import {packFor} from '../src/engine/models'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import fs from 'node:fs'
import {catalog,generate} from '../src/world/catalog'
import {decode,finishes} from '../src/engine/models'
import {populate} from '../src/engine/props'
import {Floorplans,floorprint} from '../tools/floorprints'
import {wings,planAt,districts,perDistrict} from '../src/world/annex/library'
import {structure} from '../src/world/annex/plans'
import salts from '../src/world/annex/variants.json'
import signs from '../src/world/signage.json'
import points from '../src/world/points.json'
import library from '../public/geometry/library.json'
import {bathsAt,landmarkAt} from '../src/world/sites'
import {passages} from '../src/world/gates'

test('every mesh decodes, has a distinct shape and uses valid indices and materials',()=>{
  const shapes=new Set<string>()
  let total=0
  for(const [kind,info] of Object.entries(library)){
    const variants=[]
    let size=0
    while(variants.length<info.count){
      const page=packFor(kind,variants.length)
      const data=fs.readFileSync('public/geometry/'+page.file)
      size+=data.byteLength
      const chunk=gunzipSync(data)
      const pack=decode(new DataView(chunk.buffer,chunk.byteOffset,chunk.byteLength),page.size)
      for(const [i,m] of pack.entries()){
        assert.equal(packFor(kind,variants.length).index,i)
        variants.push(m)
      }
    }
    assert.equal(size,info.bytes)
    assert.equal(variants.length,info.count,kind)
    let faces=0
    for(const {data,n,v,i,ic} of variants){
      assert.ok(ic>0&&ic%3===0&&n>2,kind)
      const bytes=Buffer.from(data.buffer,data.byteOffset,data.byteLength)
      const coords=Buffer.alloc(n*6)
      for(let j=0;j<n;j++){
        const off=v+j*9
        assert.ok(data.getUint8(off+8)<finishes.length,kind)
        bytes.copy(coords,j*6,off,off+6)
      }
      for(let j=0;j<ic;j++)if(data.getUint16(i+j*2,true)>=n)throw Error(kind+' has an invalid triangle')
      const sha=createHash('sha256').update(coords).update(bytes.subarray(i,i+ic*2)).digest('hex')
      assert.ok(!shapes.has(sha),'duplicate geometry in '+kind)
      shapes.add(sha);total++;faces+=ic/3
    }
    assert.equal(faces,info.triangles,kind)
  }
  assert.equal(shapes.size,total)
  assert.ok(total>=2560)
})

test('room props, signs and interaction coordinates all ship in the catalog',()=>{
  const labels=new Set(signs),numbers=signs.filter(s=>/^\d+$/.test(s))
  const used=new Set<string>()
  assert.ok(numbers.length<=144&&labels.size-numbers.length<=135)
  for(const id of catalog){
    const r=generate(id)
    for(const f of r.rects)if(f.sign&&!f.sign.startsWith('box:'))assert.ok(labels.has(f.sign),id+' missing '+f.sign)
    const indexed=(points as Record<string,number[][]>)[id]
    const actual=[r.tapes,r.phones,r.lifts,r.reels].map(items=>{
      const p=items[0]
      return p?[p.x,p.z,p.y,p.a].map(n=>Number(n.toFixed(5))):[]
    })
    assert.deepEqual(indexed,actual,id)
    for(const m of populate(r.models,116)){
      assert.ok(Object.hasOwn(library,m.kind),id+' missing '+m.kind)
      assert.ok(Number.isInteger(m.variant)&&m.variant>=0&&m.variant<64,id+' invalid mesh '+m.kind)
      used.add(m.kind)
    }
  }
  assert.ok(used.size>=40)
})

test('2,048 plans pass clearance masks and coarse structural comparisons across all eight symmetries',()=>{
  assert.equal(salts.length,wings.length)
  const seen=new Floorplans()
  for(const [index,salt] of salts.entries()){
    const b=structure(index,salt)
    const f=floorprint(b.r)
    assert.equal(f.id,wings[index])
    assert.equal(seen.compare(f),undefined,f.id)
    seen.accept(f)
  }
  assert.ok(seen.coarse.size>=2000)
})
test('no nearby repeats of the procedural plans within a district',()=>{
  for(const zone of districts)for(const seed of [2,75,67891,4123187723]){
    const set=new Set()
    for(let i=-5;i<11;i++)for(let j=-17;j< -1;j++)set.add(planAt(seed,i,j,zone))
    assert.equal(set.size,perDistrict,zone)
  }
})

test('the old baths have a continuous passage into the new baths and a joined yard',()=>{
  for(let seed=0;seed<500;seed++){
    for(let j=1;j<=8;j++){
      const room=bathsAt(0,-j)
      if(j>1){assert.ok(room);assert.ok(!landmarkAt(seed,0,-j))}
      assert.ok(passages(seed,0,1-j,0,-j)&2)
    }
    assert.equal(passages(seed,0,-3,-1,-3),7)
  }
})
