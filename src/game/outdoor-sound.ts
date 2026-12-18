import type {Sound} from './audio'
import {clamp} from '../world/math'

type Mix=(name:string,gain:number,pan?:number)=>void
export function outdoorBed(v:Mix,id:string,amount:number,pan:number,time:number){
  const city=id==='relay',rail=id==='last-train',sea=id==='hollow-point',camp=id==='camp'
  const field=id==='farrow'||id==='innings'
  const tide=Math.sin(time*.729)+Math.sin(time*.379+.37)*.619
  const current=.76+.25*Math.cos(time*.631)+.1*Math.cos(time*.147)
  v('base',city?.013:.001)
  v('hum',rail?.008+amount*.012:city?.018*amount:.001,pan)
  v('whine',city?.006*amount:0,pan)
  v('ground',camp?.009:rail?.024+amount*.018:.019)
  v('air',current*(sea?.077:rail?.062:field?.044:.031),.373*Math.sin(.29*time))
  v('water',sea?.103+.048*tide:id==='bell-square'?.014+.153*amount:0,sea?.33:pan)
  v('pumps',rail?.083*amount:city?.045:sea?.093+.035*tide:0,pan*.761)
  v('tubes',camp?.007+.106*amount:field?.009:.004,camp?pan:-.31)
  v('electric',city?(.047+.016*Math.sin(time*2.174))*amount:0,pan)
  v('danger',0);v('pulse',0)
}
// Inharmonic partials give a slow beating tail without a recorded sample.
function bell(s:Sound,hz:number,pan:number,volume:number,delay=0){
  for(const [k,f] of [1,1.508,2.016,2.698,3.151,4.273].entries()){
    const f0=hz*f
    s.one('sine',f0,f0*.997,volume/(1+k*.73),3.261-.271*k,pan,delay,.86,.007+k*.003)
  }
  s.one('noise',2324,292,.33*volume,.253,pan,delay+.024)
}
export function outdoorEvent(s:Sound,id:string,amount:number,pan:number){
  const v=.031+.073*amount
  switch(id){
    case 'camp':
      for(let i=0;i<3;i++)s.one('sine',543,396,.04,i===1?.19:.641,-.687,i*.491,1,.09)
      s.onCaption?.('An owl calls beyond the trees.')
      break
    case 'last-train':
      bell(s,927,pan,v)
      bell(s,659,pan,v,.648)
      s.one('noise',1611,565,.14,2.64,pan,1.72,2,.248)
      s.onCaption?.('Two chimes. Air escapes from the train.')
      break
    case 'hollow-point':
      for(const hz of [127,128.16,189.35,253])s.one('sine',hz,hz*.996,v*.614,4.21,pan,0,1,1.08)
      s.one('noise',170,116,.184,3.531,pan,.14,2,1.21)
      s.onCaption?.('A foghorn carries across the water.')
      break
    case 'farrow':
      for(let i=0;i<4;i++){
        s.one('sine',2142+i*127,3481-i*114,.023,.272,.42,i*.159,1,.082)
        s.one('sine',3181,2347+i*170,.014,.183,.42,i*.159+.084,1,.041)
      }
      s.onCaption?.('Birds call from the corn.')
      break
    case 'innings':
      s.one('noise',1819,184,.244,.293,pan)
      s.one('triangle',648,314,.108,.279,pan)
      s.one('noise',399,873,.053,1.751,-pan,.279,.64,.262)
      s.onCaption?.('The crack of a bat. Empty stands.')
      break
    case 'relay':
      for(let i=0;i<8;i++){
        s.one('sine',i===3||i>5?976:732,732,.033,.084,pan,.183*i)
        s.one('noise',1147,478,.062,.196,pan,.172*i,.431)
      }
      s.onCaption?.('The tower repeats a short signal.')
      break
    case 'bell-square':
      bell(s,318,pan,.081)
      bell(s,317.33,pan,.053,1.718)
      s.onCaption?.('The clock strikes twice.')
      break
    default:
      s.one('noise',271,101,.189,3.861,pan,0,1.27,1.513,-pan)
      s.one('triangle',112,64,.067,3.632,pan,0,1,1.391,-pan)
      s.onCaption?.('An engine passes on the empty highway.')
  }
}
export function outdoorDetails(s:Sound,id:string,amount:number,pan:number,time:number){
  if(id==='camp'&&amount>.006){
    const loud=clamp(amount*1.64)
    s.one('noise',2100+1711*Math.random(),517,.099*loud,.051+.093*Math.random(),pan)
    if(Math.random()<.36)s.one('noise',496,91,.151*loud,.218,pan,.044,.871)
    return time+.073+Math.random()*.396
  }
  if(id==='farrow'){
    s.one('triangle',491,248,.044*amount,.639,pan,0,1,.231)
    s.one('noise',872,142,.116*amount,.712,pan,.114,2,.17)
    return time+4.953
  }
  if(id==='camp'){
    for(let i=0;i<4;i++)s.one('sine',4132,4037,.005,.109,-pan,.09*i,1,.016)
    return time+1.7+Math.random()*1.781
  }
  return time+1.037
}
