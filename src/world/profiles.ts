import type {Profile,Zone} from './room'
import {material,carpet,fiber,paper,concrete,ivory,stone,wet,trim,paint,steel,recolor,timber,plaster,STYLE,marble} from './surfaces'
export const profiles:Record<Zone,Profile>={
  store:{zone:'store',name:'After Hours Video',h:3.54,wall:recolor(plaster,0xadc3bd),top:recolor(fiber,0xd6d6d0),
    floor:material(0x415e6b,'carpet',3.4,.89,.65,STYLE.music),base:paint(0x243841),tint:0xc6ada0,
    fog:.009,sun:[-.92,.238,.39],daylight:[7.4,4.19,1.89],sky:[.72,.87,1.16], reverb:.14},
  yellow:{zone:'yellow',name:'The Threshold',h:2.92,wall:paper,top:fiber,floor:carpet,base:trim,tint:0xbea45e,fog:.043,reverb:.25},
  garage:{zone:'garage',name:'Habitable Zone',h:4.05,wall:concrete,top:recolor(concrete,0x676969),floor:wet(stone,.54),base:null,tint:0x819496,fog:.062,sky:[.09,.11,.13],reverb:.57},
  pipes:{zone:'pipes',name:'Pipe Dreams',h:3.6,wall:material(0x94897a,'peel',2.8,.81,.64),top:recolor(concrete,0x60564a),floor:wet(recolor(stone,0x635951),.67),base:steel(0x3b3733),tint:0x9f5835,fog:.073,sky:[.033,.02,.017],reverb:.51},
  office:{zone:'office',name:'The Empty Office',h:3.17,wall:recolor(plaster,0xc6c9be),top:recolor(fiber,0xe1e0d6),floor:recolor(carpet,0x667780),base:paint(0x50545a),tint:0x8ea9ac,fog:.036,sky:[.19,.24,.29],reverb:.23},
  hotel:{zone:'hotel',name:'The Grand Meridian',h:4.4,wall:material(0xb39368,'paper',2.34,.69,.37,STYLE.damask),top:recolor(plaster,0xd2b99a),floor:material(0x843638,'carpet',2.35,.82,.63,STYLE.damask),base:timber(0x502813),tint:0xc18048,fog:.042,sky:[.076,.045,.027],reverb:.39},
  pool:{zone:'pool',name:'The Poolrooms',h:5.7,wall:ivory,top:recolor(plaster,0xdee7e7),floor:wet(recolor(ivory,0x85bdbc),.94),base:null,tint:0xa2d5d7,fog:.047,sky:[.88,1.11,1.28],sun:[-.55,.78,.34],daylight:[4.8,4.42,3.6],water:.22,reverb:.77},
  arcade:{zone:'arcade',name:'West Court',h:5.8,wall:recolor(plaster,0xd1ad98),top:recolor(plaster,0xb2b1aa),floor:wet(marble,.41),base:recolor(marble,0x4f736b),tint:0xc69a91,fog:.043,sky:[.42,.45,.55],reverb:.63},
  night:{zone:'night',name:'Quiet Hours',h:8.4,wall:material(0x434b55,'brick',3.33,.86,.67),top:recolor(concrete,0x11121e),floor:wet(material(0x464448,'road',2.9,.78,.61),.53),base:null,tint:0x4b5d87,fog:.067,sky:[.085,.11,.18],reverb:.46}
}
