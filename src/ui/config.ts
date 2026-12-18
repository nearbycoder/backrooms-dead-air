export const defaults={
  quality:-1, audio:true,volume:.68,sensitivity:1,fov:69,bob:.73,film:.67,brightness:1,
  bounce:true,subtitle:true,flashes:true,showStats:false,hdr:false,touch:false,invert:false,
}
export type Preferences=typeof defaults
export function readSettings():Preferences{
  const prefs={...defaults}
  try{
    const raw=JSON.parse(localStorage.getItem('deadair.settings')||'{}')
    for(const [k,v] of Object.entries(defaults))if(typeof raw[k]===typeof v)Object.assign(prefs,{[k]:raw[k]})
  }catch{ /* private browsing */ }
  return prefs
}
export function saveSettings(p:Preferences){
  try{localStorage.setItem('deadair.settings',JSON.stringify(p))}catch{ /* session only */ }
}
export const $=<E extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as E
export function stamp(seconds:number,frames=false){
  const n=(x:number)=>String(Math.floor(x)).padStart(2,'0')
  return n(seconds/3600)+':'+n(seconds/60%60)+':'+n(seconds%60)+(frames?':'+n(seconds*24%24):'')
}
export const touchDevice=()=>matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>1
