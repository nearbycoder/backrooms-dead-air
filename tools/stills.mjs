// Run with the Vite dev server. Render each exposure at a fixed position and
// time. Only the cover artwork is external to the game camera.
import fs from 'node:fs'
import sharp from 'sharp'
import {browser,local,monitor} from '../tests/browser.mjs'
const gallery={
  pool:['dry-hall',2.122,7.63,.923,-.167],
  pipes:['heart-4',1.62,11,.48,.32],
  hotel:['court-4',4.5,10,.603,.344],
  store:['store',.72,6.25,.226,-.018]
}
const photos={
  'last-fill':[-5.641,14.41,.194,.057],
  'hollow-point':[-3.648,5.686,.206,.389],
  'last-train':[3.276,12.833,-.721,.056],
  'farrow':[-2.431,5.047,.026,.177],
  'relay':[-1.228,-4.778,1.272,.247],
  'innings':[7.413,30.12,.176,-.113,3.874],
  'camp':[2.431,7.997,.937,-.192],
  'bell-square':[1.081,-5.072,Math.PI-.021,.093],
}
const selected=process.argv.slice(2)
const chosen=name=>!selected.length||selected.includes(name)
const root='public/media'
fs.mkdirSync(root+'/photos',{recursive:true})
const b=await browser()
try{
  const p=await b.newPage({viewport:{width:2560,height:1440}})
  const errors=monitor(p)
  await p.goto(local+'tests/lab.html?level=5')
  await p.waitForFunction(()=>window.labReady)
  async function capture(camera){
    const result=await p.evaluate(async args=>{
      await window.view(...args)
      const {g,fx,decor}=window
      fx.film=.386;fx.time=2.753
      for(const d of decor)d.update(fx.time,false,false)
      for(let i=0;i<4;i++)g.render(fx)
      return g.gl.domElement.toDataURL('image/png').split(',')[1]
    },camera)
    if(errors.length)throw Error('Render failed '+camera[0])
    return Buffer.from(result,'base64')
  }
  for(const [name,camera] of Object.entries(gallery)){
    if(!chosen(name))continue
    const src=await capture(camera)
    const info=await sharp(src).webp({quality:88,effort:5}).toFile(root+'/'+name+'.webp')
    if(info.width!==2560||info.height!==1440)throw Error('Gallery resolution mismatch')
    await sharp(src).resize(288,162).webp({quality:86}).toFile(root+'/mini-'+name+'.webp')
    console.log(name,info.size)
  }
  await p.setViewportSize({width:1536,height:1152})
  for(const [id,camera] of Object.entries(photos)){
    if(!chosen(id))continue
    const src=await capture([id,...camera])
    const info=await sharp(src).resize(792,594).webp({quality:86,effort:5}).toFile(root+'/photos/'+id+'.webp')
    console.log(id,info.size)
  }
}finally{await b.close()}
