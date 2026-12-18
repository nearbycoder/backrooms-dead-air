import {identify} from '../world/distribution'
import {annexIndex, districtOf,districts,perDistrict,wings} from '../world/annex/library'
import {annex} from '../world/annex'
import {records} from '../game/records'
import {icon} from './icons'

// A survey covers the 2,048 measured floor plans. A second visit elsewhere
// under another rotation, doorway configuration or prop seed counts once.
export function survey(seed:number,seen:ReadonlySet<string>){
  const unique=new Set<number>()
  for(const k of seen){
    if(typeof k!=='string'||!k.includes(','))continue
    const [x,z]=k.split(',').map(Number)
    if(!Number.isInteger(x)||!Number.isInteger(z))continue
    const id=annexIndex(identify(seed,x,z).name)
    if(id>=0)unique.add(id)
  }
  return [...unique].reverse()
}
export function planIndex(count:number){
  return '<details class="entry" id="survey"><summary>Floor plans<small>'+count+' / '+wings.length.toLocaleString('en-US')+'</small></summary>'+
    '<p class="fine">Only distinct floor plans in the outer wings count. Each sketch shows one section as it was built. Doors can change.</p>'+
    (count?'<div class="survey-controls"><select aria-label="Filter by district"></select>'+
    '<button aria-label="Previous plan">'+icon('left')+'</button><button aria-label="Next plan">'+icon('right')+'</button></div>'+
    '<figure class="blueprint"><figcaption aria-live="polite"><span id="plan-number"></span><strong></strong></figcaption>'+
    '<svg role="img" viewBox="-12 -12 24 24" aria-label="Discovered floor plan"></svg>'+
    '<div><span id="plan-wing"></span><span id="plan-current"></span></div></figure>':
    '<p class="fine">Head beyond the starting corridors to find the first one.</p>')+'</details>'
}
export function bindSurvey(entries:number[]){
  const panel=document.getElementById('survey')
  if(!panel||!entries.length)return
  const select=panel.querySelector('select')!
  const [previous,next]=panel.querySelectorAll('button')
  const svg=panel.querySelector('figure svg')!
  const group=districts.map(d=>entries.filter(i=>districtOf(i)===d))
  select.add(new Option('All districts','-1'))
  districts.forEach((z,i)=>{
    const option=new Option(records[z].district,String(i))
    option.disabled=!group[i].length
    select.add(option)
  })
  let visible=entries
  let index=0
  const draw=()=>{
    const id=visible[index],room=annex(id)
    panel.querySelector('strong')!.textContent=room.spec.name
    panel.querySelector('#plan-number')!.textContent='No. '+String(id+1).padStart(4,'0')
    panel.querySelector('#plan-wing')!.textContent=select.value==='-1'?records[districtOf(id)].district:visible.length+' of '+perDistrict+' found'
    panel.querySelector('#plan-current')!.textContent=(index+1)+' / '+visible.length
    previous.disabled=next.disabled=visible.length<2
    // The local obstacles are independent of rotation and link walls. Ground
    // paths are left blank. Stair treads are drawn with a lighter pen.
    let walls='',stairs=''
    for(const b of room.solids){
      if(b.bottom>1.92||b.top<.06)continue
      let path=''
      for(const du of [-1,1])for(const dv of [-du,du]){
        const u=du*b.sx,v=dv*b.sz
        const x=b.x+u*b.c+v*b.s,z=b.z+v*b.c-u*b.s
        path+=(path?'L':'M')+x.toFixed(2)+' '+z.toFixed(2)
      }
      if(b.step||b.top<1.52)stairs+=path+'Z'
      else walls+=path+'Z'
    }
    svg.innerHTML='<path d="'+stairs+'" opacity=".46" stroke="#222b2a" stroke-width=".043"/><path d="'+walls+'"/>'
    svg.setAttribute('aria-label','Floor plan for '+room.spec.name)
  }
  select.onchange=()=>{visible=group[Number(select.value)]??entries;index=0;draw()}
  previous.onclick=()=>{index=(index-1+visible.length)%visible.length;draw()}
  next.onclick=()=>{index=(index+1)%visible.length;draw()}
  panel.addEventListener('toggle',()=>{if(panel.hasAttribute('open')&&!svg.childNodes.length)draw()})
}
