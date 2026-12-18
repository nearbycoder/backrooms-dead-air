import {Room,aperture,place} from './room'
import {rot,add,mul,unit,sub,cross,Q,TAU,type V} from './math'
import {steel,steelPipe,tarnish,brass,stone,concrete,paint,material,STYLE,timber,dark,black,light,marble,ivory,plaster,type Finish} from './surfaces'
export function local(x:number,z:number,angle:number){
  return (u:number,y:number,v:number)=>add([x,0,z],rot([u,y,v],angle))
}
// Extrude an elliptical opening. Each soffit is a true sloping surface with its
// own light chart. The front and back spandrels share an interpolated lower edge.
export function arch(r:Room,x:number,z:number,radius:number,jamb:number,rise:number,depth:number,a=0,m=r.spec.wall,top=r.h,pieces=18){
  const t=local(x,z,a),k=rot([0,0,depth],a)
  for(let i=0;i<pieces;i++){
    const b0=i*Math.PI/pieces-Q,b1=(i+1)*Math.PI/pieces-Q
    const x0=radius*Math.sin(b0),x1=radius*Math.sin(b1),y0=jamb+rise*Math.cos(b0),y1=jamb+rise*Math.cos(b1)
    const y=(y0+y1)*.5,u=(x0+x1)*.5,h=top-y
    if(h<=.001)continue
    for(const s of [-1,1]){
      const q=r.rect(t(u,(y+top)*.5,depth*.5*s),rot([(x1-x0)*s,0,0],a),[0,h,0],m)
      q.slope=(y1-y0)*s
    }
    r.rect(t(u,y,0),rot([x1-x0,y1-y0,0],a),k,m)
  }
}
export function colonnade(r:Room,x:number,z:number,span:number,number:number,w:number,d:number,jamb:number,rise:number,a=0,m=r.spec.wall,top=r.h){
  const t=local(x,z,a)
  for(let i=0;i<=number;i++){
    const [px,,pz]=t((i-number/2)*span,0,0)
    r.wall(px,pz,w,d,m,a,top,0,null)
    if(i<number){
      const [cx,,cz]=t((i+.5-number/2)*span,0,0)
      arch(r,cx,cz,(span-w)*.5,jamb,rise,d,a,m,top,14)
    }
  }
}
export function rail(r:Room,from:V,to:V,h=.978,n=5,finish=steelPipe){
  const diff=sub(to,from)
  for(let j=0;j<=n;j++){
    const p=add(from,mul(diff,j/n))
    r.tube(p,add(p,[0,h,0]),.024,finish)
    r.tube(p,add(p,[0,.065,0]),.053,finish)
  }
  for(const t of [.51,1])r.tube(add(from,[0,h*t,0]),add(to,[0,h*t,0]),.024+(t===1?.01:0),finish)
  const dx=to[0]-from[0],dz=to[2]-from[2]
  r.block((from[0]+to[0])*.5,(from[2]+to[2])*.5,Math.hypot(dx,dz),.065,Math.min(from[1],to[1]),Math.max(from[1],to[1])+h,Math.atan2(-dz,dx))
}
export function skylight(r:Room,x:number,z:number,w:number,d:number,m=r.spec.top,frame=steelPipe,spacing=1.63,mosaic=false){
  aperture(r,x,z,w,d,r.h,m)
  const h=r.h+.25
  for(const s of [-1,1]){
    r.box(x,h,z+s*(d*.5+.125),w+.3,.53,.245,m,0,true,true)
    r.box(x+s*(w*.5+.125),h,z,.245,.53,d,m,0,true,true)
  }
  if(!mosaic){
    const nw=Math.max(1,Math.floor(w/spacing)),nd=Math.max(1,Math.floor(d/spacing))
    for(let i=0;i<=nw;i++)r.box(x-w/2+i*w/nw,r.h+.014,z,.076,.132,d+.22,frame,0,false,true)
    for(let i=0;i<=nd;i++)r.box(x,r.h+.026,z-d/2+i*d/nd,w+.17,.086,.076,frame,0,false,true)
  }else{
    r.spec.glass=[x,z,Math.min(w,d)*.5,r.h+.1]
  }
  const q=r.ground(x,z,w,d,light(0xe0f3ff,4.8,mosaic?STYLE.glass:STYLE.sky),r.h+.1,true,false,false)
  q.sky=true
}
export function windowBank(r:Room,x:number,z:number,w:number,h:number,y:number,a=0,n=4,broken=false){
  const t=local(x,z,a)
  const metal=steel(0x544f42,.52)
  r.area(t(0,y,.045),rot([w,0,0],a),[0,h,0],0xffe8bb,3.8,false)
  r.plane(...t(0,y,0),w,h,light(0xe1ecfe,4.7,STYLE.sky),a,false,false).sky=true
  for(const s of [-1,1])r.box(...t(0,y+s*h/2,.081),w+.16,.119,.253,stone,a,false,true)
  for(let j=0;j<=n;j++)r.box(...t(-w*.5+w*j/n,y,.082),j===0||j===n?.124:.059,h,.12,metal,a,false,true)
  for(let i=-1;i<=1;i++)r.box(...t(0,y+i*h*.29,.091),w,.053,.063,metal,a,false,true)
  if(broken)for(let i=0;i<n;i++){
    if(r.r()>.5)continue
    const px=(i+.5-n/2)*w/n
    r.wire(t(px-.34,y+h*.48,.15),t(px+.39,y-.31,.26),.27,.009)
    r.scatter(t(px,.01,.75)[0],t(px,.01,.75)[2],1.04,92)
  }
}
export function fixture(r:Room,x:number,z:number,y:number,color:number,power:number,a=0){
  const t=local(x,z,a)
  for(const s of [-1,1])r.tube(t(.491*s,y,0),t(.491*s,r.h,0),.009,dark,6)
  r.box(...t(0,y+.045,0),1.36,.092,.228,steel(0x544f41),a,false,true)
  for(const s of [-1,1])r.tube(t(-.624,y-.025,.047*s),t(.624,y-.025,.047*s),.025,light(color,power*.51,0),8)
  r.area(t(0,y-.06,0),rot([1.26,0,0],a),rot([0,0,.195],a),color,power,false)
}
export function stepsWithRails(r:Room,x:number,z:number,w:number,n:number,rise:number,run:number,m:Finish,a=0,y=0,rails=true){
  const t=local(x,z,a)
  r.stairs.push({x,z,y,a,rise,length:run})
  const dy=rise/n,d=run/n
  for(let i=0;i<n;i++){
    const [px,,pz]=t(0,0,-d*(i+.5))
    r.mass(px,y+(i+1)*dy/2,pz,w,(i+1)*dy,d,m,a,29,true)
    r.box(...t(0,y+(i+1)*dy+.004,-d*i-.027),w,.014,.048,steelPipe,a)
  }
  if(rails)for(const s of [-1,1])rail(r,t(s*(w*.5-.04),y+.093,0),t(s*(w*.5-.04),y+rise,-run),.82,Math.ceil(n/4))
}
export function beam(r:Room,a:V,b:V,h:number,w:number,m:Finish){
  const delta=sub(b,a)
  const axis=unit(delta)
  const v=mul(unit(cross(axis,[0,1,0])),w)
  const n=mul(unit(cross(v,axis)),h)
  const mid=mul(add(a,b),.5)
  for(const s of [-1,1]){
    r.rect(add(mid,mul(n,s*.5)),mul(v,s),delta,m)
    r.rect(add(mid,mul(v,s*.5)),mul(delta,s),n,m)
  }
}
