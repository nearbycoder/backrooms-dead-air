import {type Room,type Spot} from '../room'
import {local} from '../architecture'
import {steel,paint,light,dark,brass} from '../surfaces'
import {width,height} from './destinations'
export function frame(r:Room,p:Spot,standalone=false){
  const {x,y,z,a}=p,t=local(x,z,a)
  const metal=steel(0x5f635a,.49),enamel=paint(0xbfbca3)
  if(standalone){
    r.mass(...t(0,y+height/2,-.279),width+.274,height+.227,.277,metal,a)
    r.box(...t(0,y+height*.5,-.454),width-.19,height-.209,.131,enamel,a)
  }
  r.box(...t(0,y+height*.5,-.117),width+.06,height,.104,dark,a)
  for(const s of [-1,1]){
    const side=s*(width*.5+.081)
    r.box(...t(side,y+height/2,-.094),.161,height+.124,.499,metal,a,false,true)
    r.box(...t(side,y+height/2,.158),.117,height+.076,.036,enamel,a)
    r.box(...t(s*(width*.5+.007),y+height/2,.056),.041,height+.019,.122,brass,a)
    for(const h of [.221,1.21,2.06])r.box(...t(side,y+h,.177),.03,.031,.016,dark,a)
    const [cx,,cz]=t(side,y,0)
    r.block(cx,cz,.159,.355,y,y+height,a)
  }
  r.box(...t(0,y+height+.064,-.072),width+.344,.153,.527,metal,a,false,true)
  r.box(...t(0,y+height+.051,.173),width+.34,.112,.037,enamel,a)
  r.box(...t(0,y+height+.067,.204),.316,.047,.037,light(0xff7138,2.912,0),a)
  r.box(...t(0,y+.009,.04),width,.017,.491,metal,a)
  for(let j=0;j<4;j++)r.box(...t(0,y+.019,.058*j+.027),width,.016,.009,brass,a)
}
